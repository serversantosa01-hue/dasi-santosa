import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';

function parseCliArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1] && !process.argv[idx + 1].startsWith('--')) {
    return process.argv[idx + 1].trim();
  }
  const eqPrefix = `${flag}=`;
  const eqArg = process.argv.find((arg) => arg.startsWith(eqPrefix));
  return eqArg ? eqArg.slice(eqPrefix.length).trim() : undefined;
}

const distDir = path.resolve(process.cwd(), 'dist');
const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);
const cliPortRaw = parseCliArg('--port');
const cliPort = cliPortRaw ? Number(cliPortRaw) : NaN;
const envPort = isProd ? Number(process.env.PORT) : NaN;
const PORT =
  Number.isFinite(cliPort) && cliPort > 0
    ? cliPort
    : Number.isFinite(envPort) && envPort > 0
      ? envPort
      : 3000;
const HOST = parseCliArg('--host') || '0.0.0.0';

const app = express();
const httpServer = http.createServer(app);
const apiAndAppRouter = express.Router();

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

let isAppReady = false;
const readyPromise = import('./server/registerApp.ts')
  .then(({ registerApp }) => registerApp(apiAndAppRouter, httpServer, isProd, distDir))
  .then(() => {
    isAppReady = true;
  })
  .catch((err) => {
    console.error('Failed to initialize DASI SANTOSA server routes:', err);
    process.exit(1);
  });

app.use(async (req, res, next) => {
  try {
    if (!isAppReady) {
      await readyPromise;
    }
    apiAndAppRouter(req, res, next);
  } catch (err) {
    next(err);
  }
});

httpServer.on('error', (err) => {
  console.error('HTTP server error:', err);
  process.exit(1);
});

httpServer.listen(PORT, HOST, () => {
  console.log(`DASI SANTOSA server listening on http://${HOST}:${PORT}`);
});
