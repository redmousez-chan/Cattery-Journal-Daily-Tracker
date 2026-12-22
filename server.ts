import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {
  isAllowedApiOrigin,
  isGeminiServerConfigured,
  transcribeAudioWithGemini,
  verifyAppSecretHeader,
  verifyFirebaseAuthHeader,
} from './server/geminiTranscribe.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  const app = express();
  const httpServer = http.createServer(app);

  app.use(express.json({ limit: '2mb' }));
  app.use(
    (
      err: { type?: string; status?: number } | null,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err && (err.type === 'entity.too.large' || err.status === 413)) {
        res.status(413).json({
          ok: false,
          code: 'PAYLOAD_TOO_LARGE',
          error: 'ไฟล์เสียงมีขนาดเกิน 1.5 MB กรุณาอัดเสียงให้สั้นลงแล้วลองใหม่อีกครั้งค่ะ',
        });
        return;
      }
      next(err);
    }
  );

  // Restrict /api/* CORS strictly to allowlisted origins (no wildcard)
  app.use('/api', (req, res, next) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
    const rawHost = req.headers['x-forwarded-host'] ?? req.headers.host;
    const requestHost = Array.isArray(rawHost) ? rawHost[0] : rawHost;
    const allowed = isAllowedApiOrigin(origin, requestHost);
    if (allowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-app-secret');
    }
    if (req.method === 'OPTIONS') {
      if (origin && !allowed) {
        res.status(403).json({ ok: false, code: 'ORIGIN_NOT_ALLOWED', error: 'Origin not allowed.' });
        return;
      }
      res.status(204).end();
      return;
    }
    if (origin && !allowed) {
      res.status(403).json({ ok: false, code: 'ORIGIN_NOT_ALLOWED', error: 'Origin not allowed.' });
      return;
    }
    next();
  });

  app.get('/api/gemini/health', (_req, res) => {
    res.json({
      ok: true,
      configured: isGeminiServerConfigured(),
    });
  });

  app.post('/api/gemini/transcribe', async (req, res) => {
    if (!verifyAppSecretHeader(req.headers)) {
      res.status(401).json({
        ok: false,
        code: 'UNAUTHORIZED',
        error: 'ไม่ได้รับอนุญาตให้ใช้งานบริการถอดความเสียง (401)',
        message: 'Unauthorized',
      });
      return;
    }

    const isAuthValid = await verifyFirebaseAuthHeader(req.headers);
    if (!isAuthValid) {
      res.status(401).json({
        ok: false,
        code: 'UNAUTHORIZED',
        error: 'โทเค็นยืนยันตัวตนไม่ถูกต้องหรือหมดอายุ (401) กรุณาเข้าสู่ระบบใหม่อีกครั้งค่ะ',
        message: 'Unauthorized',
      });
      return;
    }

    try {
      const body = (req.body || {}) as {
        audioBase64?: unknown;
        mimeType?: unknown;
        language?: unknown;
        voiceMode?: unknown;
        draftTranscript?: unknown;
      };

      const result = await transcribeAudioWithGemini({
        audioBase64: typeof body.audioBase64 === 'string' ? body.audioBase64 : '',
        mimeType: typeof body.mimeType === 'string' ? body.mimeType : undefined,
        language: body.language === 'en' ? 'en' : 'th',
        voiceMode: typeof body.voiceMode === 'string' ? body.voiceMode : undefined,
        draftTranscript: typeof body.draftTranscript === 'string' ? body.draftTranscript : undefined,
      });

      res.status(result.statusCode).json(result);
    } catch {
      res.status(500).json({
        ok: false,
        code: 'UPSTREAM_ERROR',
        error: 'Unexpected error while processing audio transcription.',
        message: 'Unexpected error while processing audio transcription.',
      });
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !disableHmr,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (fs.existsSync(indexHtmlPath)) {
        res.sendFile(indexHtmlPath);
      } else {
        res.status(404).send('App build not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
