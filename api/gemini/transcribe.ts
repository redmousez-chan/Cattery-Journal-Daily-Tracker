import { createHash, timingSafeEqual } from 'node:crypto';

interface IncomingRequestLike {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
  on?: (event: string, listener: (chunk?: unknown) => void) => void;
}

interface ServerResponseLike {
  statusCode?: number;
  setHeader: (name: string, value: string) => void;
  status?: (code: number) => ServerResponseLike;
  json?: (payload: unknown) => void;
  end: (chunk?: string) => void;
}

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/aac',
  'audio/flac',
  'audio/x-m4a',
  'audio/m4a',
  'audio/3gpp',
]);

// ~6MB base64 (~4.5MB raw audio; at 32kbps this holds >15 minutes of voice)
const MAX_BASE64_LENGTH = 6 * 1024 * 1024;
const TRANSCRIPTION_MODEL = 'gemini-3.5-flash-lite';

function sendJson(res: ServerResponseLike, statusCode: number, payload: Record<string, unknown>): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (typeof res.status === 'function') {
    const withStatus = res.status(statusCode);
    if (typeof withStatus.json === 'function') {
      withStatus.json(payload);
      return;
    }
  }
  res.statusCode = statusCode;
  res.end(JSON.stringify(payload));
}

function getHeaderValue(
  headers: Record<string, string | string[] | undefined> | undefined,
  targetName: string
): string {
  if (!headers) return '';
  const lowerTarget = targetName.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === lowerTarget) {
      return (Array.isArray(value) ? value[0] || '' : value || '').trim();
    }
  }
  return '';
}

function verifyAppSecretHeader(
  headers: Record<string, string | string[] | undefined> | undefined
): boolean {
  const expectedSecret = (process.env.APP_API_SECRET || '').trim();
  if (!expectedSecret) {
    return true;
  }

  const providedSecret = getHeaderValue(headers, 'x-app-secret');
  if (!providedSecret) {
    return false;
  }

  const expectedDigest = createHash('sha256').update(expectedSecret, 'utf8').digest();
  const providedDigest = createHash('sha256').update(providedSecret, 'utf8').digest();
  return timingSafeEqual(expectedDigest, providedDigest);
}

function normalizeAudioMimeType(rawMimeType?: string): string {
  const base = (rawMimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (base === 'audio/x-m4a' || base === 'audio/m4a') return 'audio/mp4';
  if (ALLOWED_AUDIO_MIME_TYPES.has(base)) return base;
  return 'audio/webm';
}

function stripBase64DataPrefix(raw: string): string {
  const trimmed = raw.trim();
  const commaIdx = trimmed.indexOf(',');
  if (trimmed.startsWith('data:') && commaIdx !== -1) {
    return trimmed.slice(commaIdx + 1).replace(/\s+/g, '');
  }
  return trimmed.replace(/\s+/g, '');
}

async function readJsonBody(req: IncomingRequestLike): Promise<Record<string, unknown>> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      return req.body.trim() ? (JSON.parse(req.body) as Record<string, unknown>) : {};
    }
    if (Buffer.isBuffer(req.body)) {
      const str = req.body.toString('utf8').trim();
      return str ? (JSON.parse(str) as Record<string, unknown>) : {};
    }
    if (typeof req.body === 'object') {
      return req.body as Record<string, unknown>;
    }
  }

  if (typeof req.on !== 'function') {
    return {};
  }

  const rawText = await new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on?.('data', (chunk) => {
      if (Buffer.isBuffer(chunk)) {
        chunks.push(chunk);
      } else if (typeof chunk === 'string') {
        chunks.push(Buffer.from(chunk, 'utf8'));
      }
    });
    req.on?.('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on?.('error', (err) => reject(err));
  });

  if (!rawText.trim()) return {};
  return JSON.parse(rawText) as Record<string, unknown>;
}

function buildSystemInstruction(language: 'th' | 'en'): string {
  if (language === 'en') {
    return [
      'You are a high-precision speech-to-text transcription engine for Cattery Journal, a personal daily journal and tracker app.',
      'Listen carefully to the audio and transcribe exactly what the user spoke.',
      'Pay special attention to numbers, prices/currency (baht, dollars), times (e.g., 5pm, 17:00, 9:30), water glasses, book pages, steps, sleep hours, income/expenses, tasks, reminders, and life goals.',
      'Use Arabic digits for numbers (e.g., 80, 250, 5:30) so expenses, times, and habit quantities parse cleanly.',
      'Output ONLY the clean transcribed text. Do not add explanations, bullet points, quotation marks, markdown, or timestamps.',
      'If the audio contains only silence or unintelligible background noise with no speech, return an empty string.',
    ].join('\n');
  }

  return [
    'คุณคือระบบถอดความเสียงพูดเป็นข้อความความแม่นยำสูงสำหรับแอปสมุดบันทึกชีวิตประจำวัน (Cattery Journal)',
    'ให้ฟังไฟล์เสียงอย่างละเอียดและถอดความเป็นภาษาไทย (หรือไทยปนอังกฤษตามที่ผู้ใช้พูดจริง) ให้ตรงตามเสียงที่พูดมากที่สุด',
    'บริบทที่พบบ่อยในสมุดบันทึกนี้ ได้แก่:',
    '- รายรับ-รายจ่าย และราคาสินค้า/อาหาร/ของใช้ (เช่น ซื้อกาแฟ 80 บาท, ค่าข้าว 65 บาท, ทรายแมว 250 บาท, ได้รับเงิน 1500 บาท)',
    '- เวลาและการนัดหมาย (เช่น 5 โมงเย็น, 09:30, 8 โมงเช้า, ทุ่มครึ่ง, พรุ่งนี้บ่าย 2)',
    '- ตัวเลขติดตามพฤติกรรมและเป้าหมายประจำวัน (เช่น ดื่มน้ำ 8 แก้ว, อ่านหนังสือ 20 หน้า, เดิน 6000 ก้าว, นอน 7 ชั่วโมง, ออกกำลังกาย 30 นาที)',
    '- งานที่ต้องทำ ไอเดีย ความฝัน และบันทึกความรู้สึกประจำวัน',
    'ข้อบังคับสำคัญ:',
    '1. ตรวจสอบตัวเลขภาษาไทยจากเสียงจริงอย่างระมัดระวังเป็นพิเศษ โดยเฉพาะคู่ตัวเลขที่มักฟังเพี้ยน เช่น แปดสิบ (80) กับ ห้าสิบ (50), สิบ (10) กับ สี่สิบ (40), ยี่สิบ (20) กับ เจ็ดสิบ (70), ห้า (5) กับ เก้า (9), ร้อย กับ พัน',
    '2. เขียนตัวเลขจำนวนเงิน เวลา และปริมาณเป็นเลขอารบิก (เช่น 80 บาท, 2 แก้ว, 15 หน้า, 5 โมงเย็น หรือ 17:00) เพื่อให้ระบบแยกหมวดอัตโนมัติอ่านค่าได้แม่นยำ',
    '3. ส่งคืนเฉพาะข้อความที่ถอดเสียงได้เท่านั้น ห้ามใส่เครื่องหมายคำพูด ห้ามใส่คำอธิบายเพิ่มเติม ห้ามใส่หัวข้อหรือสัญลักษณ์ Markdown',
    '4. หากในไฟล์เสียงมีแต่ความเงียบหรือเสียงรบกวนที่ไม่มีคำพูด ให้ส่งคืนข้อความว่างเปล่า',
  ].join('\n');
}

function buildUserPrompt(language: 'th' | 'en', voiceMode?: string, draftTranscript?: string): string {
  const modeHint =
    voiceMode && voiceMode !== 'auto'
      ? language === 'en'
        ? `Selected note type: ${voiceMode}.`
        : `หมวดที่ผู้ใช้เลือกไว้: ${voiceMode}`
      : language === 'en'
      ? 'Selected mode: Auto-categorize daily journal entry (may contain multiple items like expenses, tasks, reminders, meals, water/reading goals, notes).'
      : 'โหมดบันทึก: แยกหมวดอัตโนมัติ (อาจพูดรวมหลายเรื่อง เช่น รายจ่าย รายรับ นัดหมาย งานที่ต้องทำ จำนวนแก้วน้ำ/หน้าหนังสือ หรือบันทึกประจำวัน)';

  const cleanDraft = (draftTranscript || '').trim().slice(0, 600);
  const draftHint = cleanDraft
    ? language === 'en'
      ? `Optional noisy live browser draft (for name/topic reference ONLY — NEVER copy numbers from this draft; ALWAYS trust the actual audio waveform): "${cleanDraft}"`
      : `ข้อความร่างชั่วคราวจากเบราว์เซอร์ (ใช้ดูบริบทชื่อเฉพาะเท่านั้น ห้ามคัดลอกตัวเลขจากร่างนี้ ให้ยึดเสียงพูดจริงในไฟล์เสียงเป็นหลัก 100%): "${cleanDraft}"`
    : '';

  if (language === 'en') {
    return [
      'Transcribe the attached voice recording accurately.',
      modeHint,
      draftHint,
      'Return only the clean transcript text.',
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    'ถอดความไฟล์เสียงบันทึกประจำวันต่อไปนี้ให้แม่นยำ โดยเฉพาะคำภาษาไทยและตัวเลขทุกตัว',
    modeHint,
    draftHint,
    'ตอบกลับเฉพาะข้อความที่ถอดเสียงได้เท่านั้น',
  ]
    .filter(Boolean)
    .join('\n');
}

function cleanModelTranscript(raw: string): string {
  return raw
    .trim()
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
    .replace(/^```[\w-]*\s*|\s*```$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export default async function handler(
  req: IncomingRequestLike,
  res: ServerResponseLike
): Promise<void> {
  try {
    const origin = getHeaderValue(req.headers, 'origin');
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-app-secret');

    if (req.method === 'OPTIONS') {
      if (typeof res.status === 'function') {
        res.status(204).end();
      } else {
        res.statusCode = 204;
        res.end();
      }
      return;
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, {
        ok: false,
        code: 'METHOD_NOT_ALLOWED',
        error: 'Method Not Allowed',
      });
      return;
    }

    if (!verifyAppSecretHeader(req.headers)) {
      sendJson(res, 401, {
        ok: false,
        code: 'UNAUTHORIZED',
        error: 'Unauthorized: Invalid x-app-secret header.',
      });
      return;
    }

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      sendJson(res, 503, {
        ok: false,
        code: 'API_KEY_UNCONFIGURED',
        error: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, {
        ok: false,
        code: 'INVALID_PAYLOAD',
        error: 'Invalid JSON request body.',
      });
      return;
    }

    const rawAudioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64 : '';
    const cleanBase64 = stripBase64DataPrefix(rawAudioBase64);
    if (!cleanBase64 || cleanBase64.length < 100) {
      sendJson(res, 400, {
        ok: false,
        code: 'INVALID_PAYLOAD',
        error: 'Recorded audio clip is empty or too short.',
      });
      return;
    }

    if (cleanBase64.length > MAX_BASE64_LENGTH) {
      sendJson(res, 413, {
        ok: false,
        code: 'AUDIO_TOO_LARGE',
        error: 'Recorded audio is too large for transcription.',
      });
      return;
    }

    const mimeType = normalizeAudioMimeType(
      typeof body.mimeType === 'string' ? body.mimeType : undefined
    );
    const language: 'th' | 'en' = body.language === 'en' ? 'en' : 'th';
    const voiceMode = typeof body.voiceMode === 'string' ? body.voiceMode : undefined;
    const draftTranscript =
      typeof body.draftTranscript === 'string' ? body.draftTranscript : undefined;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${TRANSCRIPTION_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const geminiResponse = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: buildSystemInstruction(language) }],
        },
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: cleanBase64,
                },
              },
              {
                text: buildUserPrompt(language, voiceMode, draftTranscript),
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
        },
      }),
    });

    const rawGeminiText = await geminiResponse.text();
    let geminiJson: {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
      error?: {
        code?: number;
        status?: string;
        message?: string;
      };
    } = {};

    try {
      geminiJson = rawGeminiText ? (JSON.parse(rawGeminiText) as typeof geminiJson) : {};
    } catch {
      geminiJson = {};
    }

    if (!geminiResponse.ok) {
      const upstreamMsg = geminiJson?.error?.message || `Gemini API error (${geminiResponse.status})`;
      const lower = upstreamMsg.toLowerCase();
      if (
        geminiResponse.status === 403 ||
        lower.includes('api_key_invalid') ||
        lower.includes('permission_denied')
      ) {
        sendJson(res, 403, {
          ok: false,
          code: 'API_KEY_INVALID',
          error: `Gemini API key error: ${upstreamMsg}`,
        });
        return;
      }
      if (geminiResponse.status === 429 || lower.includes('quota') || lower.includes('exhausted')) {
        sendJson(res, 429, {
          ok: false,
          code: 'QUOTA_EXCEEDED',
          error: `Gemini API quota exceeded: ${upstreamMsg}`,
        });
        return;
      }
      sendJson(res, 502, {
        ok: false,
        code: 'UPSTREAM_ERROR',
        error: upstreamMsg,
      });
      return;
    }

    const parts = geminiJson?.candidates?.[0]?.content?.parts || [];
    const combinedRaw = parts
      .map((p) => (typeof p?.text === 'string' ? p.text : ''))
      .join(' ');
    const text = cleanModelTranscript(combinedRaw);

    if (!text) {
      sendJson(res, 422, {
        ok: false,
        code: 'EMPTY_TRANSCRIPT',
        error: 'No speech detected in audio clip.',
      });
      return;
    }

    sendJson(res, 200, {
      ok: true,
      text,
      transcript: text,
      model: TRANSCRIPTION_MODEL,
    });
  } catch (err: unknown) {
    const safeErrMessage =
      err instanceof Error
        ? err.message.replace(/key=[^&\s]+/gi, 'key=[REDACTED]')
        : 'Unexpected server error while transcribing audio.';
    sendJson(res, 500, {
      ok: false,
      code: 'UPSTREAM_ERROR',
      error: safeErrMessage,
    });
  }
}
