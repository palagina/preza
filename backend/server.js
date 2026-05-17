import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';

dotenv.config();

import { ALLOWED_ORIGINS, ALLOWED_EXTENSION_IDS } from './constants.js';
import { connectMongo, mongoClient } from './db/mongo.js';
import { cleanup as statsCleanup } from './lib/stats.js';
import { cleanup as usersCleanup } from './routes/users.js';

import paywallRouter       from './routes/paywall.js';
import generateRouter      from './routes/generate.js';
import usersRouter         from './routes/users.js';
import presentationsRouter from './routes/presentations.js';
import adminRouter         from './routes/admin.js';

// ── Environment validation ────────────────────────────────────────────────────

if (!process.env.OPENAI_API_KEY && !process.env.GEMINI_API_KEY) {
  console.error('❌ No AI provider API keys configured. Set OPENAI_API_KEY or GEMINI_API_KEY.');
  process.exit(1);
}

if (!process.env.MONGODB_URI) {
  console.log('ℹ️  MongoDB not configured - running without analytics');
} else if (process.env.NODE_ENV !== 'production' && !process.env.MONGO_ENABLE_LOCAL) {
  console.log('ℹ️  Local dev mode - MongoDB writes disabled (set MONGO_ENABLE_LOCAL=true to override)');
}

if (process.env.NODE_ENV === 'production' && process.env.MONGODB_URI) {
  if (
    process.env.MONGODB_URI.startsWith('mongodb://') &&
    !process.env.MONGODB_URI.includes('tls=true') &&
    !process.env.MONGODB_URI.includes('ssl=true')
  ) {
    console.warn('⚠️  WARNING: MongoDB TLS not enabled in production');
  }
}

console.log('✅ Environment variables validated');

// ── App setup ─────────────────────────────────────────────────────────────────

const app  = express();
const PORT = process.env.PORT || 3000;

// Security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc:  ["'self'"],
      styleSrc:   ["'self'"],
      imgSrc:     ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'https://api.openai.com'],
      fontSrc:    ["'self'"],
      objectSrc:  ["'none'"],
      mediaSrc:   ["'self'"],
      frameSrc:   ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: true,
  crossOriginOpenerPolicy:   { policy: 'same-origin' },
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
}));

// CORS
app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, false);
    if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
    if (origin.startsWith('chrome-extension://')) {
      const id = origin.replace('chrome-extension://', '').split('/')[0];
      if (ALLOWED_EXTENSION_IDS.includes(id) && id.length === 32) return callback(null, true);
      console.warn('CORS blocked unauthorized extension:', id);
      return callback(new Error('Not allowed by CORS'));
    }
    console.warn('CORS blocked origin:', origin);
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
  exposedHeaders: ['Content-Disposition', 'X-Hourly-Left', 'X-Monthly-Left'],
}));

// JSON body parser — skip webhook path (uses express.raw() inline in paywall router)
app.use((req, res, next) => {
  if (req.path === '/api/monetize/webhook') return next();
  express.json({ limit: '20mb' })(req, res, next);
});

// Payload-too-large error handler
app.use((err, req, res, next) => {
  if (err && (err.type === 'entity.too.large' || err.status === 413)) {
    if (!res.headersSent) {
      return res.status(413).json({
        error:   'Request too large',
        message: 'Request exceeds the 20MB limit. Please upload fewer or smaller files.',
      });
    }
  }
  next(err);
});

// HTTPS redirect (production only)
if (process.env.NODE_ENV === 'production') {
  app.use((req, res, next) => {
    if (req.hostname === 'localhost' || req.hostname === '127.0.0.1') return next();
    if (req.header('x-forwarded-proto') !== 'https') {
      return res.redirect('https://' + req.header('host') + req.url);
    }
    next();
  });
}

// Request ID
app.use((req, res, next) => {
  req.id = 'req_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  res.setHeader('X-Request-ID', req.id);
  next();
});

// Request/response timeout (4 minutes for AI generation)
app.use((req, res, next) => {
  const timeout = 240000;
  req.setTimeout(timeout, () => {
    if (!res.headersSent) res.status(408).json({ error: 'Request timeout' });
  });
  res.setTimeout(timeout, () => {
    if (!res.headersSent) res.status(408).json({ error: 'Response timeout' });
  });
  next();
});

// ── Routes ────────────────────────────────────────────────────────────────────

app.use('/api', paywallRouter);
app.use('/api', generateRouter);
app.use('/api', usersRouter);
app.use('/api', presentationsRouter);
app.use('/api', adminRouter);

app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'Preza Backend API', version: '1.0.0' });
});

// Payment success landing page — appbox redirects here after a successful checkout.
// The service worker detects this URL, notifies the side panel, and closes this tab.
app.get('/payment/success', (_req, res) => {
  res.send(`<!DOCTYPE html><html><head><meta charset="utf-8">
<title>Payment successful</title>
<style>body{margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;font-family:sans-serif;background:#f0fdf4}
.card{background:#fff;border-radius:16px;padding:40px 48px;text-align:center;box-shadow:0 2px 12px rgba(0,0,0,.08);max-width:380px}
h1{margin:0 0 8px;font-size:24px;color:#15803d}p{margin:0;color:#4b5563;font-size:15px}</style>
</head><body><div class="card">
<div style="font-size:48px;margin-bottom:16px">🎉</div>
<h1>Payment successful!</h1>
<p>You're all set. This tab will close automatically — head back to the Preza extension.</p>
</div></body></html>`);
});

// ── Startup ───────────────────────────────────────────────────────────────────

connectMongo().catch(err => {
  console.error('MongoDB initial connection error:', err.message);
  console.log('⚠️  Continuing without MongoDB - analytics disabled');
});

// Periodic cleanup of in-memory rate-limit maps and stale stats (every 30 min)
setInterval(() => {
  statsCleanup();
  usersCleanup();
  console.log('[Cleanup] Rate-limit maps and stats flushed');
}, 30 * 60 * 1000);

// Graceful shutdown
async function shutdown() {
  if (mongoClient) {
    console.log('Closing MongoDB connection...');
    await mongoClient.close();
  }
  process.exit(0);
}
process.on('SIGINT',  shutdown);
process.on('SIGTERM', shutdown);

app.listen(PORT, () => {
  console.log('Preza Backend running on port ' + PORT);
  console.log('Health check: http://localhost:' + PORT + '/api/health');
  console.log('API endpoint: http://localhost:' + PORT + '/api/generate');
});
