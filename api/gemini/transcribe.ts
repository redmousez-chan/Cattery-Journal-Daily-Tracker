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

const ALLOWED_ORIGINS = new Set([
  'https://cattery-journal-daily-tracker.vercel.app',
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
]);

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

// Strict 1.5 MB cap for audioBase64 payload (1,572,864 bytes)
const MAX_AUDIO_BASE64_BYTES = Math.floor(1.5 * 1024 * 1024);
// Hard cap on total raw HTTP body (~1.7 MB to leave room for JSON wrapper & draft hint)
const MAX_RAW_BODY_BYTES = MAX_AUDIO_BASE64_BYTES + 200 * 1024;

// Primary fast model (thinkingBudget: 0 -> ~1s response) with automatic fallback on 429/503/high-demand/unavailable
const MODEL_CANDIDATES: ReadonlyArray<{ model: string; disableThinkingBudget: boolean }> = [
  { model: 'gemini-2.5-flash', disableThinkingBudget: true },
  { model: 'gemini-2.5-flash-lite', disableThinkingBudget: true },
  { model: 'gemini-3.5-flash-lite', disableThinkingBudget: false },
  { model: 'gemini-3.5-transcribe', disableThinkingBudget: false },
];

function shouldFallbackToNextModel(statusCode: number, message: string): boolean {
  if (statusCode === 429 || statusCode === 503 || statusCode === 500 || statusCode === 404) {
    return true;
  }
  const lower = message.toLowerCase();
  return (
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('temporarily unavailable') ||
    lower.includes('resource_exhausted') ||
    lower.includes('no longer available') ||
    lower.includes('not found') ||
    lower.includes('unsupported')
  );
}

function sendJson(
  res: ServerResponseLike,
  statusCode: number,
  payload: Record<string, unknown>
): void {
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

function isAllowedOrigin(origin: string, requestHost?: string): boolean {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  if (requestHost) {
    try {
      const normalizedHost = requestHost.split(',')[0].trim().toLowerCase();
      if (normalizedHost && new URL(origin).host.toLowerCase() === normalizedHost) {
        return true;
      }
    } catch {
      // ignore invalid origin
    }
  }
  return false;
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

function resolveFirebaseWebApiKey(): string {
  const candidates = [
    process.env.FIREBASE_API_KEY,
    process.env.VITE_FIREBASE_API_KEY,
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  ];
  for (const raw of candidates) {
    const trimmed = (raw || '').trim();
    if (trimmed && !/^MY_[A-Z0-9_]+$/i.test(trimmed)) {
      return trimmed;
    }
  }
  return '';
}

async function verifyOptionalFirebaseAuthHeader(
  headers: Record<string, string | string[] | undefined> | undefined
): Promise<boolean> {
  const authHeader = getHeaderValue(headers, 'authorization');
  // Guest mode: no Authorization header attached — allow when x-app-secret already passed
  if (!authHeader) {
    return true;
  }

  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  const idToken = (match?.[1] || '').trim();
  if (!idToken || idToken.length < 20) {
    return false;
  }

  const firebaseApiKey = resolveFirebaseWebApiKey();

  // Primary verification: Firebase Auth REST API accounts:lookup
  if (firebaseApiKey) {
    try {
      const lookupRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        }
      );
      if (!lookupRes.ok) {
        return false;
      }
      const data = (await lookupRes.json()) as {
        users?: Array<{ localId?: string; disabled?: boolean }>;
      };
      const firstUser = data?.users?.[0];
      return Boolean(firstUser?.localId && !firstUser?.disabled);
    } catch {
      return false;
    }
  }

  // Fallback verification if Firebase Web API key env var is not present
  try {
    const infoRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
    );
    if (!infoRes.ok) {
      return false;
    }
    const info = (await infoRes.json()) as { sub?: string; exp?: string };
    const expSec = Number(info?.exp || 0);
    return Boolean(info?.sub && (!expSec || expSec * 1000 > Date.now()));
  } catch {
    return false;
  }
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

class PayloadTooLargeError extends Error {
  constructor() {
    super('PAYLOAD_TOO_LARGE');
  }
}

async function readJsonBody(req: IncomingRequestLike): Promise<Record<string, unknown>> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > MAX_RAW_BODY_BYTES) {
        throw new PayloadTooLargeError();
      }
      return req.body.trim() ? (JSON.parse(req.body) as Record<string, unknown>) : {};
    }
    if (Buffer.isBuffer(req.body)) {
      if (req.body.byteLength > MAX_RAW_BODY_BYTES) {
        throw new PayloadTooLargeError();
      }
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
    let totalBytes = 0;
    let exceeded = false;
    req.on?.('data', (chunk) => {
      if (exceeded) return;
      const buf = Buffer.isBuffer(chunk)
        ? chunk
        : typeof chunk === 'string'
        ? Buffer.from(chunk, 'utf8')
        : null;
      if (!buf) return;
      totalBytes += buf.byteLength;
      if (totalBytes > MAX_RAW_BODY_BYTES) {
        exceeded = true;
        reject(new PayloadTooLargeError());
        return;
      }
      chunks.push(buf);
    });
    req.on?.('end', () => {
      if (!exceeded) {
        resolve(Buffer.concat(chunks).toString('utf8'));
      }
    });
    req.on?.('error', (err) => {
      if (!exceeded) reject(err);
    });
  });

  if (!rawText.trim()) return {};
  return JSON.parse(rawText) as Record<string, unknown>;
}

function buildSystemInstruction(language: 'th' | 'en'): string {
  if (language === 'en') {
    return [
      'You are a high-precision speech-to-text transcription engine for Cattery Journal, a personal daily journal and tracker app.',
      'Listen carefully to the audio and transcribe exactly what the user spoke.',
      'Convert all numbers to Arabic digits (e.g., 80, 250, 650, 5:30) so expenses, times, water glasses, book pages, steps, sleep hours, and life goals parse cleanly.',
      'If the very first syllable of the first word was slightly clipped when the microphone opened, restore the complete, natural word based on context.',
      'Output ONLY the clean transcribed text. Do not add explanations, bullet points, quotation marks, markdown, or timestamps.',
      'If the audio contains only silence or unintelligible background noise with no speech, return an empty string.',
    ].join('\n');
  }

  return [
    'คุณคือระบบถอดความเสียงพูดเป็นข้อความความแม่นยำสูงสำหรับแอปสมุดบันทึกชีวิตประจำวัน (Cattery Journal)',
    'ถอดความเสียงภาษาไทยเป็นข้อความที่ถูกต้อง แปลงตัวเลขเป็นเลขอารบิกทั้งหมด (เช่น 80, 250, 650) และหากพยางค์แรกของคำภาษาไทยขาดหายจากจังหวะเปิดไมโครโฟน ให้เติมคำศัพท์ภาษาไทยที่สมบูรณ์ตามบริบทให้ถูกต้อง (เช่น เสียงขาดเป็น "ังสัน 650" ให้เติมเป็น "สังสรรค์ 650", "ื้อกาแฟ 80" ให้เติมเป็น "ซื้อกาแฟ 80")',
    'บริบทที่พบบ่อยในสมุดบันทึกนี้ ได้แก่:',
    '- รายรับ-รายจ่าย และราคาสินค้า/อาหาร/ของใช้ (เช่น ซื้อกาแฟ 80 บาท, ค่าข้าว 65 บาท, สังสรรค์ 650 บาท, ทรายแมว 250 บาท, ได้รับเงิน 1500 บาท)',
    '- เวลาและการนัดหมาย (เช่น 5 โมงเย็น, 09:30, 8 โมงเช้า, ทุ่มครึ่ง, พรุ่งนี้บ่าย 2)',
    '- ตัวเลขติดตามพฤติกรรมและเป้าหมายประจำวัน (เช่น ดื่มน้ำ 8 แก้ว, อ่านหนังสือ 20 หน้า, เดิน 6000 ก้าว, นอน 7 ชั่วโมง, ออกกำลังกาย 30 นาที)',
    '- งานที่ต้องทำ ไอเดีย ความฝัน และบันทึกความรู้สึกประจำวัน',
    'ข้อบังคับสำคัญ:',
    '1. ตรวจสอบตัวเลขภาษาไทยจากเสียงจริงอย่างระมัดระวังเป็นพิเศษ โดยเฉพาะคู่ตัวเลขที่มักฟังเพี้ยน เช่น แปดสิบ (80) กับ ห้าสิบ (50), สิบ (10) กับ สี่สิบ (40), ยี่สิบ (20) กับ เจ็ดสิบ (70), ห้า (5) กับ เก้า (9), ร้อย กับ พัน',
    '2. แปลงตัวเลขจำนวนเงิน เวลา และปริมาณเป็นเลขอารบิกทั้งหมด (เช่น 80, 250, 650, 2 แก้ว, 15 หน้า, 17:00)',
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
    const requestHost =
      getHeaderValue(req.headers, 'x-forwarded-host') || getHeaderValue(req.headers, 'host');
    const originAllowed = isAllowedOrigin(origin, requestHost);

    if (originAllowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-app-secret');
    }

    if (req.method === 'OPTIONS') {
      if (origin && !originAllowed) {
        sendJson(res, 403, {
          ok: false,
          code: 'ORIGIN_NOT_ALLOWED',
          error: 'Origin not allowed.',
        });
        return;
      }
      if (typeof res.status === 'function') {
        res.status(204).end();
      } else {
        res.statusCode = 204;
        res.end();
      }
      return;
    }

    if (origin && !originAllowed) {
      sendJson(res, 403, {
        ok: false,
        code: 'ORIGIN_NOT_ALLOWED',
        error: 'Origin not allowed.',
      });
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

    // 1. Verify shared app secret header (when APP_API_SECRET is configured)
    if (!verifyAppSecretHeader(req.headers)) {
      sendJson(res, 401, {
        ok: false,
        code: 'UNAUTHORIZED',
        error: 'ไม่ได้รับอนุญาตให้ใช้งานบริการถอดความเสียง (401)',
      });
      return;
    }

    // 2. If Authorization Bearer token is attached, verify Firebase ID token (Guest mode without Authorization is allowed)
    const isAuthValid = await verifyOptionalFirebaseAuthHeader(req.headers);
    if (!isAuthValid) {
      sendJson(res, 401, {
        ok: false,
        code: 'UNAUTHORIZED',
        error: 'โทเค็นยืนยันตัวตนไม่ถูกต้องหรือหมดอายุ (401) กรุณาเข้าสู่ระบบใหม่อีกครั้งค่ะ',
      });
      return;
    }

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      sendJson(res, 503, {
        ok: false,
        code: 'API_KEY_UNCONFIGURED',
        error: 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY บนเซิร์ฟเวอร์',
      });
      return;
    }

    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch (parseErr: unknown) {
      if (parseErr instanceof PayloadTooLargeError) {
        sendJson(res, 413, {
          ok: false,
          code: 'PAYLOAD_TOO_LARGE',
          error: 'ไฟล์เสียงมีขนาดเกิน 1.5 MB กรุณาอัดเสียงให้สั้นลงแล้วลองใหม่อีกครั้งค่ะ',
        });
        return;
      }
      sendJson(res, 400, {
        ok: false,
        code: 'INVALID_PAYLOAD',
        error: 'ข้อมูลคำขอไม่ถูกต้อง',
      });
      return;
    }

    const rawAudioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64 : '';
    const cleanBase64 = stripBase64DataPrefix(rawAudioBase64);

    // 3. Enforce strict 1.5 MB audioBase64 limit BEFORE calling Gemini API
    if (
      Buffer.byteLength(rawAudioBase64, 'utf8') > MAX_AUDIO_BASE64_BYTES ||
      Buffer.byteLength(cleanBase64, 'utf8') > MAX_AUDIO_BASE64_BYTES
    ) {
      sendJson(res, 413, {
        ok: false,
        code: 'PAYLOAD_TOO_LARGE',
        error: 'ไฟล์เสียงมีขนาดเกิน 1.5 MB กรุณาอัดเสียงให้สั้นลงแล้วลองใหม่อีกครั้งค่ะ',
      });
      return;
    }

    if (!cleanBase64 || cleanBase64.length < 100) {
      sendJson(res, 400, {
        ok: false,
        code: 'INVALID_PAYLOAD',
        error: 'ไม่พบข้อมูลเสียงหรือไฟล์เสียงสั้นเกินไป',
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

    const systemInstructionText = buildSystemInstruction(language);
    const userPromptText = buildUserPrompt(language, voiceMode, draftTranscript);

    let lastStatus = 502;
    let lastErrorMessage = 'Gemini API request failed.';

    for (let i = 0; i < MODEL_CANDIDATES.length; i++) {
      const candidate = MODEL_CANDIDATES[i];
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${candidate.model}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const generationConfig: Record<string, unknown> = {
        temperature: 0.1,
      };
      if (candidate.disableThinkingBudget) {
        generationConfig.thinkingConfig = { thinkingBudget: 0 };
      }

      const geminiResponse = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstructionText }],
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
                  text: userPromptText,
                },
              ],
            },
          ],
          generationConfig,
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
        const upstreamMsg =
          geminiJson?.error?.message || `Gemini API error (${geminiResponse.status})`;
        const lower = upstreamMsg.toLowerCase();
        lastStatus = geminiResponse.status;
        lastErrorMessage = upstreamMsg;
        console.error(
          `[api/gemini/transcribe] model=${candidate.model} upstream_status=${geminiResponse.status}`
        );

        // Hard auth error: no point trying fallback models with an invalid API key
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

        // Immediately switch to next fallback model on 429 / 503 / High Demand / unavailable model
        const hasNextModel = i < MODEL_CANDIDATES.length - 1;
        if (hasNextModel && shouldFallbackToNextModel(geminiResponse.status, upstreamMsg)) {
          continue;
        }

        if (geminiResponse.status === 429 || lower.includes('quota') || lower.includes('exhausted')) {
          sendJson(res, 429, {
            ok: false,
            code: 'QUOTA_EXCEEDED',
            error: `Gemini API quota exceeded: ${upstreamMsg}`,
          });
          return;
        }

        sendJson(res, geminiResponse.status === 503 ? 503 : 502, {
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
          error: 'ไม่พบเสียงพูดที่ชัดเจนในไฟล์เสียง',
        });
        return;
      }

      sendJson(res, 200, {
        ok: true,
        text,
        transcript: text,
        model: candidate.model,
      });
      return;
    }

    sendJson(res, lastStatus === 429 ? 429 : lastStatus === 503 ? 503 : 502, {
      ok: false,
      code: lastStatus === 429 ? 'QUOTA_EXCEEDED' : 'UPSTREAM_ERROR',
      error: lastErrorMessage,
    });
  } catch {
    console.error('[api/gemini/transcribe] error_code=INTERNAL_ERROR');
    sendJson(res, 500, {
      ok: false,
      code: 'UPSTREAM_ERROR',
      error: 'เกิดข้อผิดพลาดชั่วคราวขณะถอดความเสียง กรุณาลองใหม่อีกครั้งค่ะ',
    });
  }
}
