import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  createSarvamChatCompletion,
  getSarvamConfigStatus,
  SarvamClientError,
} from './server/services/sarvamClient.ts';
import {extractDocumentWithSarvam} from './server/services/sarvamDocumentClient.ts';
import {DICTATE_LANGUAGE_CODES, SARVAM_REST_LANGUAGE_CODES, dictateAudioWithSarvam, synthesizeSpeechWithSarvam, transcribeAudioWithSarvam} from './server/services/sarvamSpeechClient.ts';
import {translateTextWithMayura} from './server/services/sarvamTranslationClient.ts';
import {assessTaskWithPrism, prioritizeInternshipActionWithPrism} from './server/services/prismDecisionService.ts';
import {
  runDeliverableDraft,
  runInternshipCvAnalysis,
  runRescuePlan,
  runTaskAnalysis,
} from './server/services/taskIntelligenceService.ts';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const isProduction = process.env.NODE_ENV === 'production';

const TEST_RATE_LIMIT_WINDOW_MS = 60_000;
const TEST_RATE_LIMIT_MAX_REQUESTS = 5;
const testRateLimitBuckets = new Map<string, number[]>();

function isTestRateLimited(clientKey: string): boolean {
  const now = Date.now();
  const recent = (testRateLimitBuckets.get(clientKey) ?? []).filter(
    (timestamp) => now - timestamp < TEST_RATE_LIMIT_WINDOW_MS
  );
  if (recent.length >= TEST_RATE_LIMIT_MAX_REQUESTS) {
    testRateLimitBuckets.set(clientKey, recent);
    return true;
  }
  recent.push(now);
  testRateLimitBuckets.set(clientKey, recent);
  return false;
}

function resolvePort(rawPort: string | undefined): number {
  const parsed = Number.parseInt(rawPort ?? '', 10);
  if (Number.isInteger(parsed) && parsed > 0 && parsed <= 65535) {
    return parsed;
  }
  return 3000;
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({limit: '32kb'}));
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err instanceof SyntaxError && 'status' in err) {
        res.status(400).json({error: 'Invalid JSON request body.'});
        return;
      }
      if (
        typeof err === 'object' &&
        err !== null &&
        'type' in err &&
        (err as {type?: string}).type === 'entity.too.large'
      ) {
        res.status(413).json({error: 'Request payload too large.'});
        return;
      }
      next(err);
    }
  );

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'unstuck',
      environment: isProduction ? 'production' : 'development',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/sarvam/status', (_req, res) => {
    const status = getSarvamConfigStatus();
    res.json(status);
  });

  if (!isProduction) {
    app.post('/api/sarvam/test', async (req, res) => {
      const clientKey = req.ip || 'unknown';
      if (isTestRateLimited(clientKey)) {
        res.status(429).json({
          error: 'Rate limit exceeded for /api/sarvam/test. Please wait a minute.',
        });
        return;
      }

      try {
        const result = await createSarvamChatCompletion({
          messages: [
            {
              role: 'user',
              content: 'Reply with a single short sentence confirming you are online.',
            },
          ],
          maxTokens: 64,
          temperature: 0.1,
        });

        res.json({
          status: 'ok',
          model: result.model,
          response: result.content,
        });
      } catch (error: unknown) {
        if (error instanceof SarvamClientError) {
          res.status(error.statusCode).json({error: error.message});
          return;
        }
        res.status(500).json({error: 'Unexpected error while testing Sarvam integration.'});
      }
    });
  }

  const TASK_INTEL_WINDOW_MS = 60_000;
  const TASK_INTEL_MAX_REQUESTS = 20;
  const taskIntelBuckets = new Map<string, number[]>();

  function isTaskIntelRateLimited(clientKey: string): boolean {
    const now = Date.now();
    const recent = (taskIntelBuckets.get(clientKey) ?? []).filter(
      (timestamp) => now - timestamp < TASK_INTEL_WINDOW_MS
    );
    if (recent.length >= TASK_INTEL_MAX_REQUESTS) {
      taskIntelBuckets.set(clientKey, recent);
      return true;
    }
    recent.push(now);
    taskIntelBuckets.set(clientKey, recent);
    return false;
  }

  function handleTaskIntelRoute(
    handler: (body: unknown) => Promise<unknown>
  ): express.RequestHandler {
    return async (req, res) => {
      if (isTaskIntelRateLimited(req.ip || 'unknown')) {
        res.status(429).json({
          error: 'Rate limit exceeded. Please wait a minute before trying again.',
        });
        return;
      }
      try {
        const result = await handler(req.body);
        res.json(result);
      } catch (error: unknown) {
        if (error instanceof SarvamClientError) {
          res.status(error.statusCode).json({error: error.message});
          return;
        }
        res.status(500).json({error: 'Unexpected server error.'});
      }
    };
  }

  app.post('/api/task-intelligence/analyze', handleTaskIntelRoute(runTaskAnalysis));
  app.post(
    '/api/task-intelligence/internship-cv-analysis',
    handleTaskIntelRoute(runInternshipCvAnalysis)
  );
  app.post('/api/task-intelligence/rescue', handleTaskIntelRoute(runRescuePlan));
  app.post(
    '/api/task-intelligence/deliverable',
    handleTaskIntelRoute(runDeliverableDraft)
  );
  app.post('/api/translation/translate', handleTaskIntelRoute(async (body) => {
    if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new SarvamClientError('Request body must be an object.', 400);
    const request = body as Record<string, unknown>;
    if (typeof request.input !== 'string' || typeof request.targetLanguageCode !== 'string') throw new SarvamClientError('input and targetLanguageCode are required.', 400);
    if (request.sourceLanguageCode !== undefined && typeof request.sourceLanguageCode !== 'string') throw new SarvamClientError('sourceLanguageCode must be a string.', 400);
    if (request.mode !== undefined && typeof request.mode !== 'string') throw new SarvamClientError('mode must be a string.', 400);
    return translateTextWithMayura({input: request.input, targetLanguageCode: request.targetLanguageCode, sourceLanguageCode: request.sourceLanguageCode as string | undefined, mode: request.mode as string | undefined});
  }));
  app.post('/api/decisions/task-assessment', handleTaskIntelRoute(assessTaskWithPrism));
  app.post('/api/decisions/internship-action', handleTaskIntelRoute(prioritizeInternshipActionWithPrism));

  app.post(
    '/api/speech/transcribe',
    express.raw({type: ['audio/*'], limit: '8mb'}),
    async (req, res) => {
      if (isTaskIntelRateLimited(req.ip || 'unknown')) {
        res.status(429).json({error: 'Rate limit exceeded. Please wait a minute before trying again.'});
        return;
      }
      const mimeType = req.headers['content-type']?.split(';')[0]?.trim().toLowerCase() ?? '';
      const durationHeader = req.headers['x-audio-duration-ms'];
      const durationMs = typeof durationHeader === 'string' ? Number(durationHeader) : NaN;
      const languageHeader = req.headers['x-speech-language-code'];
      const languageCode = typeof languageHeader === 'string' ? languageHeader : 'unknown';
      if (languageCode !== 'unknown' && !SARVAM_REST_LANGUAGE_CODES.includes(languageCode as (typeof SARVAM_REST_LANGUAGE_CODES)[number])) {
        res.status(400).json({error: 'Unsupported Saaras REST language code.'});
        return;
      }
      if (!Buffer.isBuffer(req.body)) {
        res.status(400).json({error: 'Send a supported audio file as the request body.'});
        return;
      }
      try {
        const result = await transcribeAudioWithSarvam({
          fileBuffer: req.body,
          mimeType,
          durationMs,
          languageCode,
        });
        res.json(result);
      } catch (error: unknown) {
        if (error instanceof SarvamClientError) {
          res.status(error.statusCode).json({error: error.message});
          return;
        }
        res.status(500).json({error: 'Unexpected error during speech transcription.'});
      }
    }
  );

  app.post(
    '/api/speech/dictate',
    express.raw({type: ['audio/*'], limit: '8mb'}),
    async (req, res) => {
      if (isTaskIntelRateLimited(req.ip || 'unknown')) {
        res.status(429).json({error: 'Rate limit exceeded. Please wait a minute before trying again.'});
        return;
      }
      const mimeType = req.headers['content-type']?.split(';')[0]?.trim().toLowerCase() ?? '';
      const durationHeader = req.headers['x-audio-duration-ms'];
      const durationMs = typeof durationHeader === 'string' ? Number(durationHeader) : NaN;
      const languageHeader = req.headers['x-dictate-language-code'];
      const languageCode = typeof languageHeader === 'string' ? languageHeader : '';
      if (!Object.hasOwn(DICTATE_LANGUAGE_CODES, languageCode)) {
        res.status(400).json({error: 'Unsupported Dictate language code.'});
        return;
      }
      if (!Buffer.isBuffer(req.body)) {
        res.status(400).json({error: 'Send a supported audio file as the request body.'});
        return;
      }
      try {
        const result = await dictateAudioWithSarvam({
          fileBuffer: req.body,
          mimeType,
          durationMs,
          languageCode,
        });
        res.json(result);
      } catch (error: unknown) {
        if (error instanceof SarvamClientError) {
          res.status(error.statusCode).json({error: error.message});
          return;
        }
        res.status(500).json({error: 'Unexpected error during smart dictation.'});
      }
    }
  );

  app.post(
    '/api/speech/synthesize',
    handleTaskIntelRoute(async (body) => {
      if (typeof body !== 'object' || body === null || !('text' in body) || typeof body.text !== 'string') {
        throw new SarvamClientError('text must be a string.', 400);
      }
      const languageCode = 'languageCode' in body ? body.languageCode : 'en-IN';
      if (typeof languageCode !== 'string' || !SARVAM_REST_LANGUAGE_CODES.includes(languageCode as (typeof SARVAM_REST_LANGUAGE_CODES)[number])) {
        throw new SarvamClientError('Unsupported Bulbul language code.', 400);
      }
      return synthesizeSpeechWithSarvam(body.text, languageCode);
    })
  );

  const DOC_EXTRACT_WINDOW_MS = 60_000;
  const DOC_EXTRACT_MAX_REQUESTS = 10;
  const docExtractBuckets = new Map<string, number[]>();

  function isDocExtractRateLimited(clientKey: string): boolean {
    const now = Date.now();
    const recent = (docExtractBuckets.get(clientKey) ?? []).filter(
      (timestamp) => now - timestamp < DOC_EXTRACT_WINDOW_MS
    );
    if (recent.length >= DOC_EXTRACT_MAX_REQUESTS) {
      docExtractBuckets.set(clientKey, recent);
      return true;
    }
    recent.push(now);
    docExtractBuckets.set(clientKey, recent);
    return false;
  }

  app.post(
    '/api/documents/extract',
    express.raw({
      type: ['application/pdf', 'image/png', 'image/jpeg'],
      limit: '10mb',
    }),
    async (req, res) => {
      if (isDocExtractRateLimited(req.ip || 'unknown')) {
        res.status(429).json({
          error: 'Rate limit exceeded for document extraction. Please wait a minute.',
        });
        return;
      }

      const contentType = req.headers['content-type']?.split(';')[0]?.trim() || '';
      const rawFileName = req.headers['x-file-name'];
      let fileName = 'document';
      if (typeof rawFileName === 'string' && rawFileName.trim().length > 0) {
        try {
          fileName = decodeURIComponent(rawFileName.trim()).slice(0, 200);
        } catch {
          fileName = rawFileName.trim().slice(0, 200);
        }
      }

      if (!Buffer.isBuffer(req.body)) {
        res.status(400).json({
          error: 'Unsupported or missing binary file body. Send PDF, PNG, or JPEG.',
        });
        return;
      }

      try {
        const result = await extractDocumentWithSarvam({
          fileBuffer: req.body,
          fileName,
          mimeType: contentType,
        });
        res.json(result);
      } catch (error: unknown) {
        if (error instanceof SarvamClientError) {
          res.status(error.statusCode).json({error: error.message});
          return;
        }
        res.status(500).json({error: 'Unexpected error during document extraction.'});
      }
    }
  );

  app.use('/api', (_req, res) => {
    res.status(404).json({error: 'API route not found'});
  });

  if (isProduction) {
    const distDir = path.resolve(currentDir, 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');

    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      if (!fs.existsSync(indexHtmlPath)) {
        res.status(503).json({
          error: 'Production build not found. Run "npm run build" first.',
        });
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  } else {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = resolvePort(process.env.PORT);
  const host = '0.0.0.0';

  app.listen(port, host, () => {
    console.log(
      `UNSTUCK server listening on http://${host}:${port} (${isProduction ? 'production' : 'development'})`
    );
  });
}

void startServer().catch((error: unknown) => {
  console.error('Failed to start UNSTUCK server:', error);
  process.exit(1);
});
