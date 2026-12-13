import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { DATA_DIR, DEMO_MODE, PORT, TRUST_PROXY } from './config';
import { getDb, getSetting } from './db/database';
import {
  assignOrphanSeededRecords,
  ensureDefaultAdmin,
  seedDemoData,
  seedKurdishSamplePlayers,
  seedLibraryData,
} from './db/seed';
import adminsRouter from './routes/admins';
import authRouter from './routes/auth';
import coursesRouter from './routes/courses';
import dashboardRouter from './routes/dashboard';
import foodPlansRouter from './routes/foodPlans';
import playersRouter from './routes/players';
import settingsRouter from './routes/settings';

const app = express();

if (TRUST_PROXY) {
  app.set('trust proxy', 1);
}

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

app.use(express.json({ limit: '50mb' }));

// Lightweight gzip compression for JSON API responses >= 1 KB
app.use((req, res, next) => {
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!acceptEncoding.includes('gzip')) {
    next();
    return;
  }

  const origJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    const serialized = JSON.stringify(body);
    if (serialized.length < 1024) {
      return origJson(body);
    }
    const compressed = zlib.gzipSync(Buffer.from(serialized, 'utf8'), { level: 6 });
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('Content-Length', String(compressed.length));
    return res.send(compressed);
  }) as typeof res.json;

  next();
});

// Initialize SQLite database, default admin account, libraries, and starter players
const db = getDb();
seedLibraryData(db);
if (DEMO_MODE) {
  seedDemoData(db, false);
} else {
  const defaultOwnerId = ensureDefaultAdmin(db);
  if (getSetting(db, 'seeded_kurdish_7', '') !== 'true') {
    seedKurdishSamplePlayers(db, defaultOwnerId);
  }
  assignOrphanSeededRecords(db, defaultOwnerId);
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, demoMode: DEMO_MODE, time: new Date().toISOString() });
});

// API routes
app.use('/api/auth', authRouter);
app.use('/api/admins', adminsRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/players', playersRouter);
app.use('/api/courses', coursesRouter);
app.use('/api/food-plans', foodPlansRouter);
app.use('/api/settings', settingsRouter);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Serve built frontend in production/local standalone runs
const publicDir = path.resolve(process.cwd(), 'dist', 'public');
if (fs.existsSync(publicDir)) {
  app.use(
    express.static(publicDir, {
      setHeaders(res, filePath) {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
        } else {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    }),
  );
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) {
      next();
      return;
    }
    res.sendFile(path.join(publicDir, 'index.html'));
  });
}

// Global JSON error handler
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    res.status(400).json({ error: err.message });
    return;
  }
  const message = err instanceof Error ? err.message : 'Unexpected server error';
  console.error('[ZRNG GYM API ERROR]', err);
  res.status(500).json({ error: message });
});

app.listen(PORT, () => {
  console.log('');
  console.log('==========================================================');
  console.log(`  ZRNG GYM System running at: http://localhost:${PORT}`);
  console.log(`  Mode: ${DEMO_MODE ? 'ONLINE TEST / DEMO MODE' : 'LOCAL PRODUCTION MODE'}`);
  console.log(`  Data directory: ${DATA_DIR}`);
  console.log('==========================================================');
  console.log('');
});

