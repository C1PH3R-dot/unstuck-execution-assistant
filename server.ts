import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const isProduction = process.env.NODE_ENV === 'production';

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

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'unstuck',
      environment: isProduction ? 'production' : 'development',
      timestamp: new Date().toISOString(),
    });
  });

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
