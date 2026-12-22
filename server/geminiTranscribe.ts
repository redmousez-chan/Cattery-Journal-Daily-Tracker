import { createHash, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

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
const MAX_BASE64_LENGTH = Math.floor(1.5 * 1024 * 1024);

// Primary fast model (thinkingBudget: 0) with automatic fallback on 429/503/high-demand/unavailable
const MODEL_CANDIDATES: ReadonlyArray<{ model: string; disableThinkingBudget: boolean }> = [
  { model: 'gemini-2.5-flash', disableThinkingBudget: true },
  { model: 'gemini-2.5-flash-lite', disableThinkingBudget: true },
  { model: 'gemini-3.5-flash-lite', disableThinkingBudget: false },
  { model: 'gemini-3.5-transcribe', disableThinkingBudget: false },
];

function shouldFallbackToNextModel(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('429') ||
    lower.includes('503') ||
    lower.includes('500') ||
    lower.includes('404') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('temporarily unavailable') ||
    lower.includes('resource_exhausted') ||
    lower.includes('no longer available') ||
    lower.includes('not found') ||
    lower.includes('unsupported')
  );
}

const ALLOWED_CORS_ORIGINS = new Set([
  'https://cattery-journal-daily-tracker.vercel.app',
  'https://localhost',
  'http://localhost',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'capacitor://localhost',
]);

export function isAllowedApiOrigin(
  origin: string | undefined,
  requestHost?: string | undefined
): boolean {
  if (!origin) return false;
  if (ALLOWED_CORS_ORIGINS.has(origin)) return true;
  if (requestHost) {
    try {
      const normalizedHost = requestHost.split(',')[0].trim().toLowerCase();
      if (normalizedHost && new URL(origin).host.toLowerCase() === normalizedHost) {
        return true;
      }
    } catch {
      // ignore invalid origin URL
    }
  }
  const appUrl = (process.env.APP_URL || '').trim();
  if (appUrl && !/^MY_[A-Z0-9_]+$/i.test(appUrl)) {
    try {
      if (new URL(appUrl).origin === origin) return true;
    } catch {
      // ignore invalid APP_URL
    }
  }
  return false;
}

let sharedAiClient: GoogleGenAI | null = null;
let cachedApiKey = '';

function resolveGeminiApiKey(): string {
  const raw = (process.env.GEMINI_API_KEY || '').trim();
  if (!raw || raw === 'MY_GEMINI_API_KEY') return '';
  return raw;
}

export function isGeminiServerConfigured(): boolean {
  return Boolean(resolveGeminiApiKey());
}

/**
 * Verifies the `x-app-secret` header against `process.env.APP_API_SECRET`
 * using a constant-time digest comparison when `APP_API_SECRET` is configured.
 * Returns `true` if `APP_API_SECRET` is unset/empty so local dev continues smoothly.
 */
export function verifyAppSecretHeader(
  headers?: Record<string, string | string[] | undefined>
): boolean {
  const expectedSecret = (process.env.APP_API_SECRET || '').trim();
  if (!expectedSecret) {
    return true;
  }

  let rawProvided: string | string[] | undefined;
  if (headers) {
    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() === 'x-app-secret') {
        rawProvided = value;
        break;
      }
    }
  }

  const providedSecret = (
    Array.isArray(rawProvided) ? rawProvided[0] || '' : rawProvided || ''
  ).trim();

  if (!providedSecret) {
    return false;
  }

  const expectedDigest = createHash('sha256').update(expectedSecret, 'utf8').digest();
  const providedDigest = createHash('sha256').update(providedSecret, 'utf8').digest();
  return timingSafeEqual(expectedDigest, providedDigest);
}

let cachedAppletFirebaseApiKey: string | null = null;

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
  if (cachedAppletFirebaseApiKey !== null) {
    return cachedAppletFirebaseApiKey;
  }
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: unknown };
      const key = typeof parsed?.apiKey === 'string' ? parsed.apiKey.trim() : '';
      cachedAppletFirebaseApiKey = key;
      return key;
    }
  } catch {
    // ignore config read failure
  }
  cachedAppletFirebaseApiKey = '';
  return '';
}

export async function verifyFirebaseAuthHeader(
  headers?: Record<string, string | string[] | undefined>
): Promise<boolean> {
  let rawAuth: string | string[] | undefined;
  if (headers) {
    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() === 'authorization') {
        rawAuth = value;
        break;
      }
    }
  }
  const authHeader = (Array.isArray(rawAuth) ? rawAuth[0] || '' : rawAuth || '').trim();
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
      if (!lookupRes.ok) return false;
      const data = (await lookupRes.json()) as {
        users?: Array<{ localId?: string; disabled?: boolean }>;
      };
      const firstUser = data?.users?.[0];
      return Boolean(firstUser?.localId && !firstUser?.disabled);
    } catch {
      return false;
    }
  }

  try {
    const infoRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
    );
    if (!infoRes.ok) return false;
    const info = (await infoRes.json()) as { sub?: string; exp?: string };
    const expSec = Number(info?.exp || 0);
    return Boolean(info?.sub && (!expSec || expSec * 1000 > Date.now()));
  } catch {
    return false;
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = resolveGeminiApiKey();
  if (!apiKey) return null;
  if (!sharedAiClient || cachedApiKey !== apiKey) {
    sharedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedApiKey = apiKey;
  }
  return sharedAiClient;
}

export function normalizeAudioMimeType(rawMimeType?: string): string {
  const base = (rawMimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (base === 'audio/x-m4a' || base === 'audio/m4a') return 'audio/mp4';
  if (ALLOWED_AUDIO_MIME_TYPES.has(base)) return base;
  return 'audio/webm';
}

export function stripBase64DataPrefix(raw: string): string {
  const trimmed = raw.trim();
  const commaIdx = trimmed.indexOf(',');
  if (trimmed.startsWith('data:') && commaIdx !== -1) {
    return trimmed.slice(commaIdx + 1).replace(/\s+/g, '');
  }
  return trimmed.replace(/\s+/g, '');
}

export interface TranscribeAudioInput {
  audioBase64: string;
  mimeType?: string;
  language?: 'th' | 'en';
  voiceMode?: string;
  draftTranscript?: string;
}

export interface TranscribeAudioResult {
  ok: boolean;
  text?: string;
  transcript?: string;
  model?: string;
  statusCode: number;
  code?:
    | 'API_KEY_UNCONFIGURED'
    | 'INVALID_PAYLOAD'
    | 'AUDIO_TOO_LARGE'
    | 'EMPTY_TRANSCRIPT'
    | 'API_KEY_INVALID'
    | 'QUOTA_EXCEEDED'
    | 'UPSTREAM_ERROR';
  error?: string;
  message?: string;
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

export async function transcribeAudioWithGemini(
  input: TranscribeAudioInput
): Promise<TranscribeAudioResult> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      statusCode: 503,
      code: 'API_KEY_UNCONFIGURED',
      error: 'GEMINI_API_KEY is not configured on the server.',
      message: 'GEMINI_API_KEY is not configured on the server.',
    };
  }

  if (!input || typeof input.audioBase64 !== 'string' || !input.audioBase64.trim()) {
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_PAYLOAD',
      error: 'Missing audioBase64 payload.',
      message: 'Missing audioBase64 payload.',
    };
  }

  const base64Data = stripBase64DataPrefix(input.audioBase64);
  if (!base64Data || base64Data.length < 100) {
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_PAYLOAD',
      error: 'Recorded audio clip is empty or too short.',
      message: 'Recorded audio clip is empty or too short.',
    };
  }

  if (
    Buffer.byteLength(input.audioBase64, 'utf8') > MAX_BASE64_LENGTH ||
    Buffer.byteLength(base64Data, 'utf8') > MAX_BASE64_LENGTH
  ) {
    return {
      ok: false,
      statusCode: 413,
      code: 'AUDIO_TOO_LARGE',
      error: 'ไฟล์เสียงมีขนาดเกิน 1.5 MB กรุณาอัดเสียงให้สั้นลงแล้วลองใหม่อีกครั้งค่ะ',
      message: 'Recorded audio exceeds the 1.5 MB limit.',
    };
  }

  const mimeType = normalizeAudioMimeType(input.mimeType);
  const language: 'th' | 'en' = input.language === 'en' ? 'en' : 'th';
  const systemInstruction = buildSystemInstruction(language);
  const promptText = buildUserPrompt(language, input.voiceMode, input.draftTranscript);

  let lastErrorMessage = 'Failed to transcribe audio with Gemini API.';

  for (let i = 0; i < MODEL_CANDIDATES.length; i++) {
    const candidate = MODEL_CANDIDATES[i];
    try {
      const response = await ai.models.generateContent({
        model: candidate.model,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: promptText,
            },
          ],
        },
        config: {
          systemInstruction,
          temperature: 0.1,
          ...(candidate.disableThinkingBudget ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        },
      });

      const cleaned = cleanModelTranscript(response.text || '');
      if (!cleaned) {
        return {
          ok: false,
          statusCode: 422,
          code: 'EMPTY_TRANSCRIPT',
          error: 'ไม่พบเสียงพูดที่ชัดเจนในไฟล์เสียง',
          message: 'No speech detected in audio clip.',
        };
      }

      return {
        ok: true,
        statusCode: 200,
        text: cleaned,
        transcript: cleaned,
        model: candidate.model,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err || 'Unknown Gemini API error');
      const lower = message.toLowerCase();
      lastErrorMessage = message;

      if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
        return {
          ok: false,
          statusCode: 403,
          code: 'API_KEY_INVALID',
          error: 'Gemini API key is invalid or lacks permission.',
          message: 'Gemini API key is invalid or lacks permission.',
        };
      }

      const hasNextModel = i < MODEL_CANDIDATES.length - 1;
      if (hasNextModel && shouldFallbackToNextModel(message)) {
        continue;
      }

      if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
        return {
          ok: false,
          statusCode: 429,
          code: 'QUOTA_EXCEEDED',
          error: 'Gemini API quota temporarily exceeded.',
          message: 'Gemini API quota temporarily exceeded.',
        };
      }

      return {
        ok: false,
        statusCode: lower.includes('503') ? 503 : 502,
        code: 'UPSTREAM_ERROR',
        error: 'Failed to transcribe audio with Gemini API.',
        message: 'Failed to transcribe audio with Gemini API.',
      };
    }
  }

  return {
    ok: false,
    statusCode: 503,
    code: 'UPSTREAM_ERROR',
    error: lastErrorMessage,
    message: lastErrorMessage,
  };
}
