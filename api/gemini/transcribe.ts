import {
  transcribeAudioWithGemini,
  verifyAppSecretHeader,
} from '../../server/geminiTranscribe.ts';

interface VercelRequestLike {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface VercelResponseLike {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => VercelResponseLike;
  json: (payload: unknown) => void;
  end: () => void;
}

export default async function handler(
  req: VercelRequestLike,
  res: VercelResponseLike
): Promise<void> {
  const originHeader = req.headers?.origin;
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-app-secret');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, message: 'Method Not Allowed' });
    return;
  }

  if (!verifyAppSecretHeader(req.headers)) {
    res.status(401).json({
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Unauthorized',
    });
    return;
  }

  try {
    const rawBody =
      typeof req.body === 'string'
        ? (JSON.parse(req.body) as Record<string, unknown>)
        : ((req.body || {}) as Record<string, unknown>);

    const result = await transcribeAudioWithGemini({
      audioBase64: typeof rawBody.audioBase64 === 'string' ? rawBody.audioBase64 : '',
      mimeType: typeof rawBody.mimeType === 'string' ? rawBody.mimeType : undefined,
      language: rawBody.language === 'en' ? 'en' : 'th',
      voiceMode: typeof rawBody.voiceMode === 'string' ? rawBody.voiceMode : undefined,
      draftTranscript:
        typeof rawBody.draftTranscript === 'string' ? rawBody.draftTranscript : undefined,
    });

    res.status(result.statusCode).json(result);
  } catch {
    res.status(500).json({
      ok: false,
      code: 'UPSTREAM_ERROR',
      message: 'Unexpected error while processing audio transcription.',
    });
  }
}
