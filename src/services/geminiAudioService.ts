import { isCapacitorNativeRuntime } from './nativeSpeechService';
import type { AppLanguage } from '../types/journal';

export interface RecordedAudioClip {
  base64: string;
  mimeType: string;
  durationMs: number;
  sizeBytes: number;
}

export interface AudioRecorderSession {
  mimeType: string;
  stop: () => Promise<RecordedAudioClip | null>;
  cancel: () => void;
}

export interface StartAudioRecorderResult {
  session: AudioRecorderSession | null;
  errorKind?: 'unsupported' | 'permission_denied' | 'permanently_denied' | 'no_microphone' | 'failed';
}

export interface GeminiTranscribeResponse {
  ok: boolean;
  transcript?: string;
  model?: string;
  statusCode?: number;
  errorMessage?: string;
  fallbackReason?:
    | 'offline'
    | 'unconfigured'
    | 'unauthorized'
    | 'payload_too_large'
    | 'unreachable'
    | 'empty'
    | 'timeout'
    | 'upstream_error';
}

const PREFERRED_AUDIO_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
  'audio/ogg;codecs=opus',
];

export function isMediaRecorderSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

export function pickSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  if (typeof MediaRecorder.isTypeSupported !== 'function') return '';
  for (const candidate of PREFERRED_AUDIO_MIME_TYPES) {
    try {
      if (MediaRecorder.isTypeSupported(candidate)) {
        return candidate;
      }
    } catch {
      // ignore unsupported check errors
    }
  }
  return '';
}

function normalizeMimeForApi(rawMime: string): string {
  const base = (rawMime || 'audio/webm').split(';')[0].trim().toLowerCase();
  return base || 'audio/webm';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to encode audio blob'));
    reader.onloadend = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = dataUrl.indexOf(',');
      resolve(commaIndex >= 0 ? dataUrl.slice(commaIndex + 1) : dataUrl);
    };
    reader.readAsDataURL(blob);
  });
}

function stopMediaStream(stream: MediaStream | null): void {
  if (!stream) return;
  stream.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {
      // ignore track cleanup errors
    }
  });
}

/**
 * Starts a MediaRecorder session with clean voice capture settings
 * (echoCancellation, noiseSuppression, autoGainControl, mono channel)
 * so real audio can be transcribed accurately by Gemini Multimodal Audio.
 */
export async function startAudioRecorder(): Promise<StartAudioRecorderResult> {
  if (!isMediaRecorderSupported()) {
    return { session: null, errorKind: 'unsupported' };
  }

  let wasAlreadyDenied = false;
  try {
    if (navigator.permissions?.query) {
      const perm = await navigator.permissions.query({ name: 'microphone' as PermissionName });
      wasAlreadyDenied = perm.state === 'denied';
    }
  } catch {
    // Permissions API not supported for microphone on some browsers/WebViews
  }

  let stream: MediaStream | null = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });
  } catch (err: unknown) {
    const errName = err instanceof Error ? err.name : '';
    if (errName === 'OverconstrainedError' || errName === 'ConstraintNotSatisfiedError') {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (retryErr: unknown) {
        const retryName = retryErr instanceof Error ? retryErr.name : '';
        if (
          retryName === 'NotAllowedError' ||
          retryName === 'PermissionDeniedError' ||
          retryName === 'SecurityError'
        ) {
          return {
            session: null,
            errorKind: wasAlreadyDenied || isCapacitorNativeRuntime() ? 'permanently_denied' : 'permission_denied',
          };
        }
        return { session: null, errorKind: 'failed' };
      }
    } else if (
      errName === 'NotAllowedError' ||
      errName === 'PermissionDeniedError' ||
      errName === 'SecurityError'
    ) {
      return {
        session: null,
        errorKind: wasAlreadyDenied || isCapacitorNativeRuntime() ? 'permanently_denied' : 'permission_denied',
      };
    } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
      return { session: null, errorKind: 'no_microphone' };
    } else {
      return { session: null, errorKind: 'failed' };
    }
  }

  if (!stream) {
    return { session: null, errorKind: 'failed' };
  }

  const chosenMime = pickSupportedAudioMimeType();
  let recorder: MediaRecorder;
  try {
    recorder = chosenMime
      ? new MediaRecorder(stream, {
          mimeType: chosenMime,
          audioBitsPerSecond: 32000,
        })
      : new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
  } catch {
    try {
      recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);
    } catch {
      try {
        recorder = new MediaRecorder(stream);
      } catch {
        stopMediaStream(stream);
        return { session: null, errorKind: 'failed' };
      }
    }
  }

  const chunks: Blob[] = [];
  let startedAt = Date.now();
  let stopped = false;
  let cancelled = false;

  recorder.ondataavailable = (ev: BlobEvent) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  try {
    // Wait until MediaRecorder actually enters recording state + brief DSP warm-up
    // so the user's first syllable is never clipped when the red indicator lights up.
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        startedAt = Date.now();
        window.setTimeout(resolve, 120);
      };
      const safetyTimer = window.setTimeout(done, 600);

      recorder.onstart = () => {
        window.clearTimeout(safetyTimer);
        done();
      };
      recorder.onerror = () => {
        window.clearTimeout(safetyTimer);
        if (!settled) {
          settled = true;
          reject(new Error('MediaRecorder start failed'));
        }
      };

      // Collect slices every 250ms so even brief utterances on Android Chrome/WebView flush data reliably
      recorder.start(250);
    });
  } catch {
    stopMediaStream(stream);
    return { session: null, errorKind: 'failed' };
  }

  recorder.onstart = null;
  recorder.onerror = null;

  const activeMime = recorder.mimeType || chosenMime || 'audio/webm';

  const stop = (): Promise<RecordedAudioClip | null> => {
    if (stopped) return Promise.resolve(null);
    stopped = true;

    return new Promise((resolve) => {
      const finalize = async () => {
        stopMediaStream(stream);
        if (cancelled) {
          resolve(null);
          return;
        }
        const durationMs = Math.max(0, Date.now() - startedAt);
        const blobType = activeMime || chunks[0]?.type || 'audio/webm';
        const blob = new Blob(chunks, { type: blobType });
        if (blob.size < 400 || durationMs < 180) {
          resolve(null);
          return;
        }
        try {
          const base64 = await blobToBase64(blob);
          if (!base64 || base64.length < 100) {
            resolve(null);
            return;
          }
          resolve({
            base64,
            mimeType: normalizeMimeForApi(blobType),
            durationMs,
            sizeBytes: blob.size,
          });
        } catch {
          resolve(null);
        }
      };

      if (recorder.state === 'inactive') {
        void finalize();
        return;
      }

      const safetyTimer = window.setTimeout(() => {
        void finalize();
      }, 2500);

      recorder.onstop = () => {
        window.clearTimeout(safetyTimer);
        void finalize();
      };

      recorder.onerror = () => {
        window.clearTimeout(safetyTimer);
        stopMediaStream(stream);
        resolve(null);
      };

      try {
        recorder.requestData();
      } catch {
        // ignore requestData errors on browsers that don't support it
      }

      try {
        recorder.stop();
      } catch {
        window.clearTimeout(safetyTimer);
        void finalize();
      }
    });
  };

  const cancel = () => {
    cancelled = true;
    if (stopped) {
      stopMediaStream(stream);
      return;
    }
    stopped = true;
    try {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    } catch {
      // ignore stop errors on cancel
    }
    stopMediaStream(stream);
  };

  return {
    session: {
      mimeType: normalizeMimeForApi(activeMime),
      stop,
      cancel,
    },
  };
}

function resolveTranscribeEndpoint(): string | null {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env;
    const configuredBase = (env?.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
    if (configuredBase) {
      return `${configuredBase}/api/gemini/transcribe`;
    }
  } catch {
    // ignore env read errors
  }

  // On Capacitor native APK without a configured remote backend URL, localhost has no Node API server.
  // Skip waiting on a doomed localhost POST and fall back immediately to SpeechRecognition.
  if (isCapacitorNativeRuntime()) {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    if (!origin || /^capacitor:|^file:|^https?:\/\/localhost(?::\d+)?$/i.test(origin)) {
      return null;
    }
  }

  return '/api/gemini/transcribe';
}

/**
 * Sends recorded Base64 audio to the server-side Gemini 3.5 Flash Lite endpoint
 * for high-accuracy Thai + numeric transcription. Always returns a structured
 * fallback result instead of throwing so offline/unconfigured environments
 * smoothly keep the live SpeechRecognition draft.
 */
export async function transcribeAudioViaGemini(params: {
  audioBase64: string;
  mimeType: string;
  language: AppLanguage;
  voiceMode: string;
  draftTranscript?: string;
  appSecret?: string;
  authToken?: string;
}): Promise<GeminiTranscribeResponse> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, fallbackReason: 'offline' };
  }

  const endpoint = resolveTranscribeEndpoint();
  if (!endpoint) {
    return { ok: false, fallbackReason: 'unreachable' };
  }

  const resolvedAppSecret =
    params.appSecret !== undefined
      ? params.appSecret
      : import.meta.env.VITE_APP_API_SECRET || '';

  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-app-secret': resolvedAppSecret,
  };
  if (params.authToken && params.authToken.trim()) {
    requestHeaders.Authorization = `Bearer ${params.authToken.trim()}`;
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 22000);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: requestHeaders,
      body: JSON.stringify({
        audioBase64: params.audioBase64,
        mimeType: params.mimeType,
        language: params.language,
        voiceMode: params.voiceMode,
        draftTranscript: params.draftTranscript || '',
      }),
      signal: controller.signal,
    });

    window.clearTimeout(timeoutId);

    const isEn = params.language === 'en';
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      if (response.status === 413) {
        return {
          ok: false,
          statusCode: 413,
          fallbackReason: 'payload_too_large',
          errorMessage: isEn
            ? 'Audio clip exceeds the 1.5 MB limit. Please record a shorter clip and try again.'
            : 'ไฟล์เสียงมีขนาดเกิน 1.5 MB กรุณาอัดเสียงให้สั้นลงแล้วลองใหม่อีกครั้งค่ะ',
        };
      }
      if (response.status === 401) {
        console.error('[GeminiAudio] Unauthorized transcription request (HTTP 401)');
        return {
          ok: false,
          statusCode: 401,
          fallbackReason: 'unauthorized',
          errorMessage: import.meta.env.DEV
            ? isEn
              ? 'Unauthorized voice transcription request (401).'
              : 'ไม่ได้รับอนุญาตให้ใช้งานบริการถอดความเสียง (401)'
            : isEn
            ? 'Voice transcription service is temporarily unavailable. Please try again or type instead.'
            : 'บริการถอดเสียงยังไม่พร้อมใช้งานในขณะนี้ กรุณาลองใหม่หรือพิมพ์ข้อความแทนค่ะ',
        };
      }
      if (!response.ok) {
        console.error(`[GeminiAudio] Transcription server error (HTTP ${response.status})`);
      }
      return {
        ok: false,
        statusCode: response.status,
        fallbackReason: 'unreachable',
        errorMessage: !response.ok
          ? import.meta.env.DEV
            ? `Transcription server error (HTTP ${response.status})`
            : isEn
            ? 'Server temporarily unavailable. Could not transcribe audio right now—please retry or type instead.'
            : 'เซิร์ฟเวอร์ขัดข้องชั่วคราว ไม่สามารถถอดเสียงได้ในขณะนี้ กรุณาลองใหม่หรือพิมพ์ข้อความแทนค่ะ'
          : undefined,
      };
    }

    const payload = (await response.json()) as {
      ok?: boolean;
      text?: string;
      transcript?: string;
      model?: string;
      code?: string;
      error?: string;
      message?: string;
    };

    const apiError =
      typeof payload.error === 'string' && payload.error.trim()
        ? payload.error.trim()
        : undefined;

    if (response.status === 401) {
      console.error('[GeminiAudio] Unauthorized (401):', apiError);
      return {
        ok: false,
        statusCode: 401,
        fallbackReason: 'unauthorized',
        errorMessage: import.meta.env.DEV
          ? apiError ||
            (isEn
              ? 'Unauthorized voice transcription request (401).'
              : 'ไม่ได้รับอนุญาตให้ใช้งานบริการถอดความเสียง (401)')
          : isEn
          ? 'Voice transcription service is temporarily unavailable. Please try again or type instead.'
          : 'บริการถอดเสียงยังไม่พร้อมใช้งานในขณะนี้ กรุณาลองใหม่หรือพิมพ์ข้อความแทนค่ะ',
      };
    }

    if (response.status === 413 || payload.code === 'PAYLOAD_TOO_LARGE' || payload.code === 'AUDIO_TOO_LARGE') {
      return {
        ok: false,
        statusCode: 413,
        fallbackReason: 'payload_too_large',
        errorMessage: isEn
          ? 'Audio clip exceeds the 1.5 MB limit. Please record a shorter clip and try again.'
          : 'ไฟล์เสียงมีขนาดเกิน 1.5 MB กรุณาอัดเสียงให้สั้นลงแล้วลองใหม่อีกครั้งค่ะ',
      };
    }

    const resolvedText = (
      typeof payload.text === 'string'
        ? payload.text
        : typeof payload.transcript === 'string'
        ? payload.transcript
        : ''
    ).trim();

    if (response.ok && resolvedText && !apiError) {
      return {
        ok: true,
        statusCode: 200,
        transcript: resolvedText,
        model: payload.model,
      };
    }

    if (response.status === 503 || payload.code === 'API_KEY_UNCONFIGURED') {
      console.error('[GeminiAudio] Transcription service unconfigured/503:', apiError);
      return {
        ok: false,
        statusCode: response.status,
        fallbackReason: 'unconfigured',
        errorMessage: import.meta.env.DEV
          ? apiError
          : isEn
          ? 'Transcription server is temporarily unavailable. Please try again or type instead.'
          : 'เซิร์ฟเวอร์ขัดข้องชั่วคราว กรุณาลองใหม่หรือพิมพ์ข้อความแทนค่ะ',
      };
    }

    if (response.status === 422 || payload.code === 'EMPTY_TRANSCRIPT') {
      return {
        ok: false,
        statusCode: response.status,
        fallbackReason: 'empty',
        errorMessage: import.meta.env.DEV ? apiError : undefined,
      };
    }

    const rawUpstream =
      apiError || (typeof payload.message === 'string' ? payload.message.trim() : undefined);
    console.error('[GeminiAudio] Upstream error:', response.status, rawUpstream);
    return {
      ok: false,
      statusCode: response.status,
      fallbackReason: 'upstream_error',
      errorMessage: import.meta.env.DEV
        ? rawUpstream
        : isEn
        ? 'Server temporarily unavailable. Could not transcribe audio—please try again or type instead.'
        : 'เซิร์ฟเวอร์ขัดข้องชั่วคราว ไม่สามารถถอดเสียงได้ กรุณาลองใหม่หรือพิมพ์ข้อความแทนค่ะ',
    };
  } catch (err: unknown) {
    window.clearTimeout(timeoutId);
    if (err instanceof Error && err.name === 'AbortError') {
      return { ok: false, fallbackReason: 'timeout' };
    }
    return { ok: false, fallbackReason: 'unreachable' };
  }
}
