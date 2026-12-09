import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {
  isGeminiServerConfigured,
  transcribeAudioWithGemini,
  verifyAppSecretHeader,
} from './server/geminiTranscribe.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  const app = express();
  const httpServer = http.createServer(app);

  app.use(express.json({ limit: '15mb' }));

  // Allow Capacitor Android/iOS WebView origins (https://localhost, capacitor://localhost)
  // as well as same-origin web clients to call /api/* routes cleanly.
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-app-secret');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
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
        error: 'Unauthorized: Invalid x-app-secret header.',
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
