import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import OpenAI from 'openai';
import { getSystemPrompt, getUserPrompt } from './prompts.js';
import { ALLOWED_EVENTS, sanitizeEventMetadata } from './analytics.js';
import { buildAggregateStats, verifyStatsToken } from './stats.js';
import { computePaywallTier } from './paywall.js';
import { mergeAccountIntoInstallation } from './accountMerge.js';
import { generateWithOpenAI } from './ai/openaiClient.js';
import { generateWithGemini } from './ai/geminiClient.js';
import { MongoClient } from 'mongodb';
import { searchImage, downloadImageAsBase64 } from './imageService.js';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import geoip from 'geoip-lite';
import {
  BIG_NUMBER_AUTOFIX_RE,
  DIVERSITY_NUMBER_RE,
  DIVERSITY_EXTRACT_NUMBER_RE,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
  LIMITS,
  PAYWALL_PAID_MONTHLY,
  PAYWALL_PRICES,
  TEST_COUNTRY,
  DODO_API_KEY,
  DODO_WEBHOOK_SECRET,
  DODO_PRODUCT_ID_MONTHLY,
  DODO_PRODUCT_ID_YEARLY,
  DODO_API_BASE,
  GOOGLE_CLIENT_ID,
  ALLOWED_ORIGINS,
  ALLOWED_EXTENSION_IDS,
  PPT_TEMPLATES_DIR,
  PYTHON_GENERATE_SCRIPT,
  PYTHON_BIN,
  PYTHON_GENERATE_TIMEOUT_MS,
  AVAILABLE_TEMPLATES,
} from './constants.js';
import {
  attemptJSONRepair,
  validateInstallationId,
  validateText,
  validateImages,
  sanitizeString,
  sanitizeErrorMessage,
  makeSafeDownloadBasenames,
  encodeRFC5987ValueChars,
  getPresentationRequirements,
  isDocumentFileName,
} from './utils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

// Validate AI provider environment variables (at least one provider key should exist)
if (!process.env.OPENAI_API_KEY && !process.env.GEMINI_API_KEY) {
  console.error('❌ No AI provider API keys configured. Set OPENAI_API_KEY or GEMINI_API_KEY.');
  console.error('Please set at least one provider key in your .env file');
  process.exit(1);
}

// Optional MongoDB for analytics
if (!process.env.MONGODB_URI) {
  console.log('ℹ️  MongoDB not configured - running without analytics');
}

if (process.env.NODE_ENV === 'production' && process.env.MONGODB_URI) {
  // mongodb+srv:// automatically enables TLS, only warn for mongodb:// without TLS
  if (process.env.MONGODB_URI.startsWith('mongodb://') && 
      !process.env.MONGODB_URI.includes('tls=true') && 
      !process.env.MONGODB_URI.includes('ssl=true')) {
    console.warn('⚠️  WARNING: MongoDB TLS not enabled in production');
  }
}

console.log('✅ Environment variables validated');

// Secure MongoDB connection options (TLS settings inline for mongodb+srv)
const mongoOptions = {
  maxPoolSize: 10,
  minPoolSize: 2,
  maxIdleTimeMS: 30000,
  serverSelectionTimeoutMS: 10000,
  socketTimeoutMS: 45000,
  retryWrites: true,
  retryReads: true,
  tls: true,
  tlsAllowInvalidCertificates: false,
  tlsAllowInvalidHostnames: false,
};

const mongoClient = process.env.MONGODB_URI ? new MongoClient(process.env.MONGODB_URI, mongoOptions) : null;
let usersCollection;
let statsCollection;
let presentationsCollection;
let eventsCollection;
let installMonthlyCollection;

async function backfillInstallMonthlyStats() {
  if (!eventsCollection || !installMonthlyCollection) return;

  const cutoff = new Date();
  cutoff.setUTCDate(1);
  cutoff.setUTCHours(0, 0, 0, 0);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - 6);

  const cursor = eventsCollection
    .find({
      event: { $in: ['installed', 'uninstalled'] },
      createdAt: { $gte: cutoff },
    })
    .project({ installationId: 1, event: 1, createdAt: 1 });

  let bufferedOps = [];
  let processed = 0;

  for await (const doc of cursor) {
    if (!doc.installationId || !doc.event || !doc.createdAt) continue;

    const createdAt = new Date(doc.createdAt);
    const year = createdAt.getUTCFullYear();
    const month = createdAt.getUTCMonth();
    const monthStart = new Date(Date.UTC(year, month, 1));
    const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
    const expiresAt = new Date(Date.UTC(year, month + 7, 1));

    bufferedOps.push({
      updateOne: {
        filter: {
          monthKey,
          event: doc.event,
          installationId: doc.installationId,
        },
        update: {
          $setOnInsert: {
            monthKey,
            monthStart,
            event: doc.event,
            installationId: doc.installationId,
            createdAt,
            expiresAt,
          },
        },
        upsert: true,
      },
    });

    if (bufferedOps.length >= 500) {
      await installMonthlyCollection.bulkWrite(bufferedOps, { ordered: false });
      processed += bufferedOps.length;
      bufferedOps = [];
    }
  }

  if (bufferedOps.length > 0) {
    await installMonthlyCollection.bulkWrite(bufferedOps, { ordered: false });
    processed += bufferedOps.length;
  }

  if (processed > 0) {
    console.log(`[Mongo] Monthly install stats backfill processed ${processed} lifecycle events`);
  }
}

async function connectMongo() {
  if (!mongoClient) {
    return; // Skip if MongoDB not configured
  }
  
  try {
    await mongoClient.connect();
    const db = mongoClient.db('preza');
    usersCollection = db.collection('users');
    statsCollection = db.collection('daily_stats');
    presentationsCollection = db.collection('presentations');
    eventsCollection = db.collection('user_events');
    installMonthlyCollection = db.collection('install_monthly_stats');
    
    // Create unique index on installationId to prevent duplicates
    await usersCollection.createIndex({ installationId: 1 }, { unique: true });
    
    // Create index on date for daily stats (date field as unique)
    await statsCollection.createIndex({ date: 1 }, { unique: true });
    
    // Create TTL index on createdAt for presentations analytics
    // Keeps approximately the last 60 days (~2 months) of records
    await presentationsCollection.createIndex(
      { createdAt: 1 },
      { expireAfterSeconds: 60 * 24 * 60 * 60 }
    );
    
    // User behaviour events: index for per-user timelines and a TTL (4 weeks)
    await eventsCollection.createIndex({ installationId: 1, createdAt: -1 });
    await eventsCollection.createIndex({ createdAt: -1 });
    const EVENTS_TTL_SECONDS = 28 * 24 * 60 * 60;
    try {
      await eventsCollection.createIndex(
        { createdAt: 1 },
        { expireAfterSeconds: EVENTS_TTL_SECONDS }
      );
    } catch (ttlErr) {
      // Index already exists with a different TTL (e.g. an older 90-day setting):
      // update it in place via collMod instead of recreating it.
      console.warn('[Mongo] Updating user_events TTL via collMod:', ttlErr.message);
      await db.command({
        collMod: 'user_events',
        index: { keyPattern: { createdAt: 1 }, expireAfterSeconds: EVENTS_TTL_SECONDS }
      });
    }

    // Monthly lifecycle rollups: one unique row per (month,event,installationId)
    // so we can keep monthly install/uninstall counts for 6 months after
    // detailed user_events have already expired.
    await installMonthlyCollection.createIndex(
      { monthKey: 1, event: 1, installationId: 1 },
      { unique: true }
    );
    await installMonthlyCollection.createIndex({ monthStart: 1 });
    await installMonthlyCollection.createIndex(
      { expiresAt: 1 },
      { expireAfterSeconds: 0 }
    );

    await backfillInstallMonthlyStats();
    
    // Verify connection
    await db.admin().ping();
    console.log('✅ Connected to MongoDB with secure options');
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    console.log('⚠️  Continuing without MongoDB - analytics disabled');
    // Don't exit - continue without MongoDB
  }
}

if (mongoClient) {
  connectMongo().catch(err => {
    console.error('MongoDB initial connection error:', err.message);
    console.log('⚠️  Continuing without MongoDB - analytics disabled');
  });
}

// Graceful shutdown
process.on('SIGINT', async () => {
  if (mongoClient) {
    console.log('Closing MongoDB connection...');
    await mongoClient.close();
  }
  process.exit(0);
});

process.on('SIGTERM', async () => {
  if (mongoClient) {
    console.log('Closing MongoDB connection...');
    await mongoClient.close();
  }
  process.exit(0);
});

const app = express();
const PORT = process.env.PORT || 3000;

// Behind Render's proxy: trust X-Forwarded-* so req.ip reflects the real client
// IP (needed for accurate geo detection and per-IP rate limiting).
app.set('trust proxy', true);

// Security headers - properly configured
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https://api.openai.com"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"]
    }
  },
  crossOriginEmbedderPolicy: true,
  crossOriginOpenerPolicy: { policy: "same-origin" },
  crossOriginResourcePolicy: { policy: "cross-origin" },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));

// Initialize OpenAI (used for content moderation + slide generation)
// 90s timeout per attempt — allows retries within the 4-minute request budget
const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 90000 })
  : null;

// Middleware
app.use(cors({
  origin: function (origin, callback) {
    // No origin (e.g., health checks, curl) - only allow safe read-only methods
    // Mutation endpoints require a recognised browser origin
    if (!origin) {
      return callback(null, false);
    }
    
    // Check against allowed origins (exact match required)
    if (ALLOWED_ORIGINS.includes(origin)) {
      callback(null, true);
    } else if (origin.startsWith('chrome-extension://')) {
      // Strict extension ID validation
      const extensionId = origin.replace('chrome-extension://', '').split('/')[0];
      if (ALLOWED_EXTENSION_IDS.includes(extensionId) && extensionId.length === 32) {
        callback(null, true);
      } else {
        console.warn('CORS blocked unauthorized extension:', extensionId);
        callback(new Error('Not allowed by CORS'));
      }
    } else {
      console.warn('CORS blocked origin:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
  exposedHeaders: ['Content-Disposition', 'X-Hourly-Left', 'X-Monthly-Left']
}));
// JSON body parser with size limit (20MB)
// Capture the raw body buffer so webhook signature verification (Dodo) can
// validate the exact bytes that were signed.
app.use(express.json({
  limit: '20mb',
  verify: (req, _res, buf) => { req.rawBody = buf; }
}));

// Handle payload-too-large errors from body parser
app.use((err, req, res, next) => {
  if (err && (err.type === 'entity.too.large' || err.status === 413)) {
    console.error('[Request] Payload too large:', {
      message: err.message,
      limit: err.limit,
      length: err.length,
      ip: req.ip || req.socket?.remoteAddress,
      path: req.originalUrl
    });

    if (!res.headersSent) {
      return res.status(413).json({
        error: 'Request too large',
        message: 'Request exceeds the 20MB limit. Please upload fewer or smaller files, or reduce image resolution.'
      });
    }
  }
  next(err);
});

// HTTPS redirect middleware (production only)
if (process.env.NODE_ENV === 'production') {
  app.use((req, res, next) => {
    // Skip redirect for localhost to avoid SSL errors during local testing
    if (req.hostname === 'localhost' || req.hostname === '127.0.0.1') {
      return next();
    }

    if (req.header('x-forwarded-proto') !== 'https') {
      res.redirect(`https://${req.header('host')}${req.url}`);
    } else {
      next();
    }
  });
}

// Request ID tracking for debugging
app.use((req, res, next) => {
  req.id = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  res.setHeader('X-Request-ID', req.id);
  next();
});

// Request timeout middleware (240 seconds for AI generation)
app.use((req, res, next) => {
  const timeout = 240000; // 4 minutes
  req.setTimeout(timeout, () => {
    console.error(`[${req.id}] Request timeout`);
    if (!res.headersSent) {
      res.status(408).json({ error: 'Request timeout' });
    }
  });
  res.setTimeout(timeout, () => {
    console.error(`[${req.id}] Response timeout`);
    if (!res.headersSent) {
      res.status(408).json({ error: 'Response timeout' });
    }
  });
  next();
});

// Statistics tracking for presentations
const presentationStats = [];

// ─── Geo detection & paywall tier helpers ─────────────────────────────────────

// In-memory cache: ip → { country, expiresAt }
const geoCache = new Map();
const GEO_CACHE_TTL = 60 * 60 * 1000; // 1 hour

/**
 * Resolve the client's ISO country code from the request IP.
 * Returns null when it can't be determined (we treat unknown as ungated).
 * Async: falls back to ip-api.com when geoip-lite has no result.
 */
async function getCountryFromRequest(req) {
  try {
    // Local test override — never set in production.
    if (TEST_COUNTRY) return TEST_COUNTRY.toUpperCase();

    // Prefer a CDN-provided country header when present (cheap + accurate).
    const headerCountry =
      req.headers['cf-ipcountry'] ||
      req.headers['x-vercel-ip-country'] ||
      req.headers['x-country-code'];
    if (headerCountry && typeof headerCountry === 'string' && headerCountry.length === 2) {
      return headerCountry.toUpperCase();
    }

    // Resolve the real client IP.
    let ip = req.ip || req.socket?.remoteAddress || '';
    if (ip.startsWith('::ffff:')) ip = ip.slice(7);
    if (!ip || ip === '::1' || ip === '127.0.0.1') return null;

    // Check in-memory cache first.
    const cached = geoCache.get(ip);
    if (cached && cached.expiresAt > Date.now()) return cached.country;

    // Try offline geoip-lite.
    const geo = geoip.lookup(ip);
    if (geo?.country) {
      geoCache.set(ip, { country: geo.country, expiresAt: Date.now() + GEO_CACHE_TTL });
      return geo.country;
    }

    // Fallback: ip-api.com (free, ~150 req/min, no key required).
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2000);
      const resp = await fetch(`http://ip-api.com/json/${ip}?fields=countryCode`, { signal: controller.signal });
      clearTimeout(timeout);
      if (resp.ok) {
        const data = await resp.json();
        const country = data?.countryCode || null;
        geoCache.set(ip, { country, expiresAt: Date.now() + GEO_CACHE_TTL });
        return country;
      }
    } catch {
      // Timeout or network error — fail open (ungated).
    }

    return null;
  } catch (err) {
    console.warn('[Geo] Country lookup failed:', err.message);
    return null;
  }
}

async function trackPresentationStats(status, installationId = null) {
  // Skip tracking for developer/excluded installations
  const excludedIds = process.env.EXCLUDED_INSTALLATION_IDS?.split(',').map(id => id.trim()) || [];
  if (installationId && excludedIds.includes(installationId)) {
    console.log(`[Stats] Skipping tracking for excluded installation: ${installationId}`);
    return;
  }
  
  // In-memory tracking
  presentationStats.push({
    status, // 'success' or 'failure'
    timestamp: Date.now()
  });
  
  // MongoDB persistence for daily stats
  if (statsCollection) {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0); // Start of day
      
      const updateFields = status === 'success' 
        ? { $inc: { success: 1, total: 1 } }
        : { $inc: { failure: 1, total: 1 } };
      
      await statsCollection.updateOne(
        { date: today },
        {
          ...updateFields,
          $setOnInsert: { 
            date: today,
            createdAt: new Date()
          }
        },
        { upsert: true }
      );
    } catch (error) {
      console.error('[Stats] Error saving to MongoDB:', error.message);
    }
  }
}

async function getStats() {
  let last7days = []; // Individual daily stats for past 7 days
  
  if (statsCollection) {
    try {
      const todayDate = new Date();
      todayDate.setHours(0, 0, 0, 0);
      
      const sevenDaysAgo = new Date(todayDate);
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      
      // Aggregate by date using date truncation to handle timezone/time differences
      const dailyStats = await statsCollection.aggregate([
        { $match: { date: { $gte: sevenDaysAgo } } },
        { 
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%d", date: "$date" }
            },
            success: { $sum: '$success' },
            failure: { $sum: '$failure' },
            total: { $sum: '$total' },
            dateObj: { $first: '$date' }
          }
        },
        { $sort: { _id: -1 } },
        { $limit: 7 },
        { 
          $project: {
            date: '$dateObj',
            success: 1,
            failure: 1,
            total: 1,
            _id: 0
          }
        }
      ]).toArray();
      
      if (dailyStats.length > 0) {
        last7days = dailyStats.map(day => ({
          date: day.date,
          success: day.success || 0,
          failure: day.failure || 0,
          total: day.total || 0
        }));
      }
    } catch (error) {
      console.error('[Stats] Error fetching from MongoDB:', error.message);
    }
  }
  
  return { last7days };
}

// Memory cleanup: Remove old entries every 30 minutes
setInterval(() => {
  const now = Date.now();
  
  // Clean up review bonus attempts
  for (const [ip, attempts] of reviewBonusAttempts.entries()) {
    const recentAttempts = attempts.filter(time => now - time < 3600000);
    if (recentAttempts.length === 0) {
      reviewBonusAttempts.delete(ip);
    } else {
      reviewBonusAttempts.set(ip, recentAttempts);
    }
  }
  
  // Clean up limits endpoint rate limiting
  for (const [ip, requests] of limitsEndpointRateLimit.entries()) {
    const recentRequests = requests.filter(time => now - time < 60000);
    if (recentRequests.length === 0) {
      limitsEndpointRateLimit.delete(ip);
    } else {
      limitsEndpointRateLimit.set(ip, recentRequests);
    }
  }
  
  // Clean up old in-memory stats (keep only last 48h for memory efficiency)
  const twoDaysAgo = now - (48 * 60 * 60 * 1000);
  const validStats = presentationStats.filter(s => s.timestamp >= twoDaysAgo);
  presentationStats.length = 0;
  presentationStats.push(...validStats);
  
  console.log('[Memory Cleanup] Rate limit maps cleaned:', {
    reviewAttempts: reviewBonusAttempts.size,
    limitsEndpoint: limitsEndpointRateLimit.size,
    statsEntries: presentationStats.length
  });
}, 30 * 60 * 1000); // Every 30 minutes

// Content moderation function
async function moderateContent(text) {
  if (!openai) {
    console.log('⚠️ Moderation disabled (no OpenAI API key configured)');
    return { safe: true, flagged: false, skipped: true };
  }

  try {
    const moderation = await openai.moderations.create({
      input: text.substring(0, 32000)
    });

    const results = moderation.results[0];
    
    if (results.flagged) {
      const categories = Object.entries(results.categories)
        .filter(([_, flagged]) => flagged)
        .map(([category]) => category);
      
      return {
        safe: false,
        flagged: true,
        categories,
        reason: `Content flagged for: ${categories.join(', ')}`
      };
    }

    return { safe: true, flagged: false };
  } catch (error) {
    console.error('Moderation API error:', error.message || error);
    return { 
      safe: true, 
      flagged: false, 
      error: 'Moderation check failed, proceeding with caution' 
    };
  }
}

// Simple rate limiting for /api/limits endpoint (prevent abuse)
const limitsEndpointRateLimit = new Map();
function checkLimitsEndpointRateLimit(ip) {
  const now = Date.now();
  const requests = limitsEndpointRateLimit.get(ip) || [];
  const recentRequests = requests.filter(time => now - time < 60000); // 1 minute window
  
  if (recentRequests.length >= 30) { // 30 requests per minute max
    return false;
  }
  
  recentRequests.push(now);
  limitsEndpointRateLimit.set(ip, recentRequests);
  return true;
}

// Endpoint to get current limits for a user
app.get('/api/limits', async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress;
  if (!checkLimitsEndpointRateLimit(ip)) {
    return res.status(429).json({ error: 'Too many requests' });
  }
  
  const installationId = req.headers['x-installation-id'];
  const userEmail = sanitizeString(req.headers['x-user-email'] || '').slice(0, 254).toLowerCase();
  const country = await getCountryFromRequest(req);
  const now = new Date();
  
  // If no installation ID or invalid, return maximum limits (untracked user)
  if (!installationId || !validateInstallationId(installationId)) {
    return res.json({
      hourlyUsed: 0,
      monthlyUsed: 0,
      hourlyLeft: LIMITS.hourly,
      monthlyLeft: LIMITS.monthly,
      lastHourlyReset: now,
      lastMonthlyReset: now,
      tracked: false,
      ...computePaywallTier({ country, lifetimeGenerations: 0, monthlyUsed: 0, subscriptionStatus: 'none' }),
      country,
      pricing: PAYWALL_PRICES,
    });
  }
  
  try {
    const oneHour = 3600000;
    const oneMonth = 30 * 24 * 60 * 60 * 1000;
    
    // Persist the latest email + country alongside the upsert.
    const setOnSeen = { lastSeenAt: now };
    if (country) setOnSeen.country = country;
    if (userEmail && /.+@.+\..+/.test(userEmail)) {
      setOnSeen.email = userEmail;
      setOnSeen.emailVerifiedAt = now;
    }

    // Use findOneAndUpdate with upsert to create or get user
    const user = await usersCollection.findOneAndUpdate(
      { installationId },
      {
        $set: setOnSeen,
        $setOnInsert: {
          installationId,
          hourlyUsed: 0,
          monthlyUsed: 0,
          lastHourlyReset: now,
          lastMonthlyReset: now,
          createdAt: now,
          lifetimeGenerations: 0,
          subscriptionStatus: 'none'
        }
      },
      { upsert: true, returnDocument: 'after' }
    );
    
    if (!user.hourlyUsed && !user.monthlyUsed) {
      return res.json({
        hourlyUsed: 0,
        monthlyUsed: 0,
        hourlyLeft: LIMITS.hourly,
        monthlyLeft: monthlyHardLimit(user) + (user.extraQuota || 0),
        lastHourlyReset: now,
        lastMonthlyReset: now,
        tracked: true,
        ...computePaywallTier({
          country,
          installationId,
          lifetimeGenerations: user.lifetimeGenerations || 0,
          monthlyUsed: 0,
          extraQuota: user.extraQuota || 0,
          subscriptionStatus: user.subscriptionStatus || 'none',
        }),
        country,
        lifetimeGenerations: user.lifetimeGenerations || 0,
        subscriptionStatus: user.subscriptionStatus || 'none',
        pricing: PAYWALL_PRICES,
      });
    }
    
    let hourlyUsed = user.hourlyUsed || 0;
    let monthlyUsed = user.monthlyUsed || 0;
    let lastHourlyReset = user.lastHourlyReset ? new Date(user.lastHourlyReset) : now;
    let lastMonthlyReset = user.lastMonthlyReset ? new Date(user.lastMonthlyReset) : now;
    let needsUpdate = false;
    
    if (now - lastHourlyReset >= oneHour) {
      hourlyUsed = 0;
      lastHourlyReset = now;
      needsUpdate = true;
    }
    
    if (now - lastMonthlyReset >= oneMonth) {
      monthlyUsed = 0;
      lastMonthlyReset = now;
      needsUpdate = true;
    }
    
    if (needsUpdate) {
      await usersCollection.updateOne(
        { installationId },
        { $set: { hourlyUsed, monthlyUsed, lastHourlyReset, lastMonthlyReset } }
      );
    }

    const currentHourlyLimit = LIMITS.hourly;
    const currentMonthlyLimit = monthlyHardLimit(user) + (user.extraQuota || 0);
    
    const paywallTier = computePaywallTier({
        country,
        installationId,
        lifetimeGenerations: user.lifetimeGenerations || 0,
        monthlyUsed,
        extraQuota: user.extraQuota || 0,
        subscriptionStatus: user.subscriptionStatus || 'none',
      });
    res.json({
      hourlyUsed,
      monthlyUsed,
      hourlyLeft: Math.max(0, currentHourlyLimit - hourlyUsed),
      monthlyLeft: Math.max(0, currentMonthlyLimit - monthlyUsed),
      lastHourlyReset,
      lastMonthlyReset,
      nextHourlyReset: new Date(lastHourlyReset.getTime() + oneHour),
      nextMonthlyReset: new Date(lastMonthlyReset.getTime() + oneMonth),
      rated: user.rated || false,
      tracked: true,
      ...paywallTier,
      country,
      lifetimeGenerations: user.lifetimeGenerations || 0,
      subscriptionStatus: user.subscriptionStatus || 'none',
      pricing: PAYWALL_PRICES,
      // Only echo the email back to the client when the user is a paying subscriber.
      ...(user.subscriptionStatus === 'active' && user.email ? { email: user.email } : {}),
      ...(user.subscriptionStatus === 'active' && user.currentPeriodEnd ? { currentPeriodEnd: user.currentPeriodEnd } : {}),
    });
  } catch (err) {
    console.error('Error fetching limits:', err.message);
    // On error, return maximum limits instead of failing
    res.json({
      hourlyUsed: 0,
      monthlyUsed: 0,
      hourlyLeft: LIMITS.hourly,
      monthlyLeft: LIMITS.monthly,
      lastHourlyReset: now,
      lastMonthlyReset: now,
      tracked: false,
      pricing: PAYWALL_PRICES,
      error: 'Could not fetch user data'
    });
  }
});

// Endpoint to reset limits for a user (ADMIN ONLY)
app.post('/api/reset-limits', async (req, res) => {
  // Require admin authentication
  const adminKey = req.headers['x-admin-key'];
  if (!adminKey || adminKey !== process.env.ADMIN_KEY) {
    return res.status(403).json({ error: 'Unauthorized - Admin access required' });
  }
  
  const installationId = req.headers['x-installation-id'] || req.body.installationId;
  if (!installationId) {
    return res.status(400).json({ error: 'Missing installation ID' });
  }
  if (!validateInstallationId(installationId)) {
    return res.status(400).json({ error: 'Invalid installation ID format' });
  }
  try {
    const now = new Date();
    await usersCollection.updateOne(
      { installationId },
      { $set: { hourlyUsed: 0, monthlyUsed: 0, lastHourlyReset: now, lastMonthlyReset: now } },
      { upsert: false }
    );
    console.log(`[Admin] Reset limits for user: ${installationId}`);
    res.json({ success: true, message: 'Limits reset', hourlyUsed: 0, monthlyUsed: 0 });
  } catch (err) {
    console.error('Error resetting limits:', err.message);
    res.status(500).json({ error: 'Failed to reset limits', message: sanitizeErrorMessage(err) });
  }
});

// Rate limiting for review bonus (prevent spam/gaming)
const reviewBonusAttempts = new Map();

// Endpoint to grant review bonus (+5 presentations)
app.post('/api/grant-review-bonus', async (req, res) => {
  const installationId = req.headers['x-installation-id'];
  const ip = req.ip || req.socket.remoteAddress;
  
  if (!installationId) {
    return res.status(400).json({ error: 'Missing installation ID' });
  }
  if (!validateInstallationId(installationId)) {
    return res.status(400).json({ error: 'Invalid installation ID format' });
  }
  
  // Rate limit: Max 3 attempts per hour per IP (prevents spam)
  const now = Date.now();
  const attempts = reviewBonusAttempts.get(ip) || [];
  const recentAttempts = attempts.filter(time => now - time < 3600000);
  
  if (recentAttempts.length >= 3) {
    return res.status(429).json({ 
      error: 'Too many attempts',
      message: 'Please wait before trying again'
    });
  }
  
  recentAttempts.push(now);
  reviewBonusAttempts.set(ip, recentAttempts);
  
  try {
    // Use findOneAndUpdate to ensure atomicity and create user if doesn't exist
    const nowDate = new Date();
    const user = await usersCollection.findOneAndUpdate(
      { installationId },
      {
        $setOnInsert: {
          installationId,
          hourlyUsed: 0,
          monthlyUsed: 0,
          lastHourlyReset: nowDate,
          lastMonthlyReset: nowDate,
          createdAt: nowDate,
          presentations: []
        }
      },
      { upsert: true, returnDocument: 'before' }
    );
    
    // Check if user already claimed bonus
    if (user && user.rated) {
      return res.status(400).json({ 
        error: 'Bonus already claimed',
        message: 'You have already claimed your review bonus'
      });
    }
    
    // NEW: Require user to have made at least 1 presentation before claiming bonus
    // This prevents brand new users from immediately claiming without using the app
    if (!user || !user.presentations || user.presentations.length === 0) {
      return res.status(400).json({
        error: 'Eligibility not met',
        message: 'Please create at least one presentation before claiming the review bonus'
      });
    }
    
    // NEW: Require account to be at least 5 minutes old (prevents rapid account creation)
    const accountAge = nowDate - new Date(user.createdAt);
    const fiveMinutes = 5 * 60 * 1000;
    if (accountAge < fiveMinutes) {
      return res.status(400).json({
        error: 'Account too new',
        message: 'Please wait a few minutes before claiming the bonus'
      });
    }
    
    // Grant bonus: +5 presentations to monthly limit
    const bonusAmount = 5;
    await usersCollection.updateOne(
      { installationId },
      { 
        $set: { rated: true },
        $inc: { monthlyUsed: -bonusAmount }
      }
    );
    
    res.json({ 
      success: true, 
      message: `Thank you! You've received ${bonusAmount} bonus presentations`,
      bonusAmount 
    });
  } catch (err) {
    console.error('Error granting review bonus:', err.message);
    res.status(500).json({ error: 'Failed to grant bonus', message: sanitizeErrorMessage(err) });
  }
});

// Read-only aggregate statistics for monitoring.
// Auth: x-stats-token header vs STATS_TOKEN env (timing-safe); legacy
// x-admin-key vs ADMIN_KEY still accepted. Counts only, no PII.
app.get('/api/stats', async (req, res) => {
  const statsOk = verifyStatsToken(req.headers['x-stats-token'], process.env.STATS_TOKEN);
  const adminOk = verifyStatsToken(req.headers['x-admin-key'], process.env.ADMIN_KEY);
  if (!statsOk && !adminOk) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const [aggregates, legacy] = await Promise.all([
      buildAggregateStats({ usersCollection, eventsCollection, statsCollection }),
      getStats(),
    ]);
    res.json({ success: true, ...aggregates, last7days: legacy.last7days });
  } catch (error) {
    console.error('[Stats] Error building aggregate stats:', error.message);
    res.status(500).json({ error: 'Failed to build stats' });
  }
});

app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'Preza Backend API', version: '1.0.0' });
});

// Dodo redirects here after checkout; the plan is activated by the webhook, not this page.
app.get('/payment-success', (req, res) => {
  res.type('html').send(
    '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Preza</title></head>' +
    '<body><h1>Thank you!</h1><p>Your payment was received. You can close this tab and return to the Preza extension. Your Pro status may take a few seconds to appear.</p></body></html>'
  );
});

app.get('/health', async (req, res) => {
  try {
    // Check MongoDB connection
    let mongoStatus = 'disconnected';
    let mongoLatency = null;
    
    if (usersCollection) {
      const start = Date.now();
      await mongoClient.db('preza').admin().ping();
      mongoLatency = Date.now() - start;
      mongoStatus = 'connected';
    }
    
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      database: {
        status: mongoStatus,
        latency: mongoLatency ? `${mongoLatency}ms` : null
      },
      memory: {
        used: `${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`,
        total: `${Math.round(process.memoryUsage().heapTotal / 1024 / 1024)}MB`
      }
    };
    
    res.json(health);
  } catch (error) {
    console.error('[Health Check] Error:', error.message);
    res.status(503).json({
      status: 'unhealthy',
      error: 'Database connection failed',
      timestamp: new Date().toISOString()
    });
  }
});

// Endpoint to save a presentation (POST)
app.post('/api/presentations', async (req, res) => {
  const installationId = req.headers['x-installation-id'];
  
  try {
    const { fileName, presentationTitle, themeId, slideCount } = req.body;
    
    if (!presentationsCollection) {
      return res.status(503).json({ error: 'Database not available' });
    }
    
    // Insert presentation metadata only — no PPT file contents stored
    const presentation = {
      fileName: sanitizeString(fileName || presentationTitle || 'presentation', 500),
      themeId: sanitizeString(themeId, 50),
      slideCount: slideCount || 0,
      installationId: installationId || 'anonymous',
      createdAt: new Date()
    };
    
    const result = await presentationsCollection.insertOne(presentation);
    
    res.json({ 
      success: true, 
      id: result.insertedId,
      message: 'Presentation saved successfully'
    });
  } catch (error) {
    console.error('[Presentations] Save error:', {
      error: error.message,
      installationId: installationId || 'anonymous'
    });
    res.status(500).json({ 
      error: 'Failed to save presentation',
      message: sanitizeErrorMessage(error)
    });
  }
});

// Endpoint to get last 10 presentations (GET) - admin only
app.get('/api/presentations', async (req, res) => {
  const adminKey = req.headers['x-admin-key'];
  if (!adminKey || adminKey !== process.env.ADMIN_KEY) {
    return res.status(403).json({ error: 'Unauthorized - Admin access required' });
  }
  
  try {
    if (!presentationsCollection) {
      return res.status(503).json({ error: 'Database not available' });
    }
    
    const presentations = await presentationsCollection
      .find({}, { 
        projection: { 
          fileName: 1, 
          themeId: 1, 
          slideCount: 1, 
          createdAt: 1
        } 
      })
      .sort({ createdAt: -1 })
      .limit(10)
      .toArray();
    
    res.json({ 
      success: true, 
      count: presentations.length,
      presentations 
    });
  } catch (error) {
    console.error('[Presentations] Fetch error:', error.message);
    res.status(500).json({ 
      error: 'Failed to fetch presentations',
      message: sanitizeErrorMessage(error)
    });
  }
});

// Endpoint to get a specific presentation (GET) - admin only
app.get('/api/presentations/:id', async (req, res) => {
  const adminKey = req.headers['x-admin-key'];
  if (!adminKey || adminKey !== process.env.ADMIN_KEY) {
    return res.status(403).json({ error: 'Unauthorized - Admin access required' });
  }
  
  try {
    const { id } = req.params;
    
    if (!presentationsCollection) {
      return res.status(503).json({ error: 'Database not available' });
    }
    
    const { ObjectId } = await import('mongodb');
    const presentation = await presentationsCollection.findOne({ _id: new ObjectId(id) });
    
    if (!presentation) {
      return res.status(404).json({ error: 'Presentation not found' });
    }
    
    res.json({ 
      success: true, 
      presentation 
    });
  } catch (error) {
    console.error('[Presentations] Fetch single error:', error.message);
    res.status(500).json({ 
      error: 'Failed to fetch presentation',
      message: sanitizeErrorMessage(error)
    });
  }
});

// Endpoint to update presentation feedback (PATCH)
app.patch('/api/presentations/:id/feedback', async (req, res) => {
  try {
    const { id } = req.params;
    const { userHappy, reportText } = req.body;
    
    if (!presentationsCollection) {
      return res.status(503).json({ error: 'Database not available' });
    }
    
    const { ObjectId } = await import('mongodb');
    const updateFields = {};
    
    // Update userHappy if provided (boolean)
    if (typeof userHappy === 'boolean') {
      updateFields.userHappy = userHappy;
      console.log(`Feedback positive? `, userHappy);
    }
    
    // Update reportText if provided (string)
    if (reportText && typeof reportText === 'string') {
      updateFields.reportText = sanitizeString(reportText, 5000);
      console.log(`User feedback:`, updateFields);
    }
    
    if (Object.keys(updateFields).length === 0) {
      return res.status(400).json({ error: 'No valid feedback fields provided' });
    }
    
    const result = await presentationsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateFields }
    );
    
    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Presentation not found' });
    }
    

    
    res.json({ 
      success: true, 
      message: 'Feedback updated successfully'
    });
  } catch (error) {
    console.error('[Presentations] Update feedback error:', {
      error: error.message,
      stack: error.stack,
      presentationId: req.params.id,
      hasUserHappy: typeof req.body.userHappy === 'boolean',
      hasReportText: !!req.body.reportText
    });
    res.status(500).json({ 
      error: 'Failed to update feedback',
      message: sanitizeErrorMessage(error)
    });
  }
});

// ─── Dodo Payments ────────────────────────────────────────────────────────────

/**
 * Verify a Dodo (Standard Webhooks) signature over the raw request body.
 * Header set: webhook-id, webhook-timestamp, webhook-signature.
 */
function verifyDodoWebhook(req) {
  if (!DODO_WEBHOOK_SECRET) {
    console.warn('[Dodo] No webhook secret configured — rejecting webhook');
    return false;
  }
  try {
    const id = req.headers['webhook-id'];
    const timestamp = req.headers['webhook-timestamp'];
    const signatureHeader = req.headers['webhook-signature'];
    if (!id || !timestamp || !signatureHeader || !req.rawBody) return false;

    // Reject stale timestamps (>5 min) to prevent replay.
    const ts = Number(timestamp);
    if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) {
      console.warn('[Dodo] Webhook timestamp outside tolerance');
      return false;
    }

    const secretBytes = Buffer.from(
      DODO_WEBHOOK_SECRET.startsWith('whsec_') ? DODO_WEBHOOK_SECRET.slice(6) : DODO_WEBHOOK_SECRET,
      'base64'
    );
    const signedContent = `${id}.${timestamp}.${req.rawBody.toString('utf8')}`;
    const expected = crypto.createHmac('sha256', secretBytes).update(signedContent).digest('base64');

    // Header may contain space-separated "v1,<sig>" entries.
    const provided = signatureHeader.split(' ').map(part => part.includes(',') ? part.split(',')[1] : part);
    return provided.some(sig => {
      try {
        return sig.length === expected.length &&
          crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
      } catch {
        return false;
      }
    });
  } catch (err) {
    console.warn('[Dodo] Signature verification error:', err.message);
    return false;
  }
}

// ─── Google sign-in ───────────────────────────────────────────────────────────

// Verify a Google ID token and return its verified claims, or null.
async function verifyGoogleIdToken(idToken) {
  if (!GOOGLE_CLIENT_ID || !idToken || typeof idToken !== 'string') return null;
  try {
    const resp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
    if (!resp.ok) return null;
    const claims = await resp.json();
    if (claims.aud !== GOOGLE_CLIENT_ID) return null;
    if (claims.email_verified !== true && claims.email_verified !== 'true') return null;
    if (!claims.email || !claims.sub) return null;
    if (Number(claims.exp) * 1000 < Date.now()) return null;
    return { email: String(claims.email).toLowerCase(), sub: String(claims.sub) };
  } catch (err) {
    console.warn('[Auth] Google token verification failed:', err.message);
    return null;
  }
}

// Exchange a Google ID token for a verified email stored against the installation.
app.post('/api/auth/google', async (req, res) => {
  const installationId = req.headers['x-installation-id'];
  if (!validateInstallationId(installationId)) {
    return res.status(400).json({ error: 'Invalid installation ID' });
  }
  if (!GOOGLE_CLIENT_ID) {
    return res.status(503).json({ error: 'Sign-in is not configured' });
  }

  const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken : '';
  const verified = await verifyGoogleIdToken(idToken);
  if (!verified) {
    return res.status(401).json({ error: 'Google sign-in could not be verified' });
  }

  try {
    let restored = false;
    if (usersCollection) {
      await usersCollection.updateOne(
        { installationId },
        { $set: {
            email: verified.email,
            googleSub: verified.sub,
            emailVerified: true,
            emailVerifiedAt: new Date(),
        } },
        { upsert: true }
      );
      restored = await mergeAccountIntoInstallation(usersCollection, installationId, verified.sub);
    }
    return res.json({ email: verified.email, restored });
  } catch (err) {
    console.error('[Auth] Failed to store Google identity:', err.message);
    return res.status(500).json({ error: 'Could not complete sign-in' });
  }
});

// Create a Dodo checkout/subscription payment link for the current installation.
app.post('/api/dodo/create-checkout', async (req, res) => {
  const installationId = req.headers['x-installation-id'];

  if (!installationId || !validateInstallationId(installationId)) {
    return res.status(400).json({ error: 'Invalid installation ID' });
  }
  const plan = req.body?.plan === 'yearly' ? 'yearly' : 'monthly';
  const productId = plan === 'yearly' ? DODO_PRODUCT_ID_YEARLY : DODO_PRODUCT_ID_MONTHLY;
  if (!DODO_API_KEY || !productId) {
    return res.status(503).json({ error: 'Payments are not configured' });
  }

  // Require a Google-verified email on the user before starting checkout.
  const userDoc = usersCollection ? await usersCollection.findOne({ installationId }) : null;
  const email = userDoc?.emailVerified && userDoc.email ? String(userDoc.email).toLowerCase() : '';
  if (!email) {
    return res.status(401).json({ error: 'Please sign in with Google before upgrading' });
  }
  if (userDoc?.subscriptionStatus === 'active') {
    return res.status(409).json({ error: 'You already have an active subscription.' });
  }

  try {
    const returnUrl = process.env.DODO_RETURN_URL || 'https://preza.onrender.com/upgrade-success';

    const resp = await fetch(`${DODO_API_BASE}/subscriptions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${DODO_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        product_id: productId,
        quantity: 1,
        payment_link: true,
        return_url: returnUrl,
        customer: { email, name: email.split('@')[0] },
        billing: { country: 'US' },
        metadata: { installationId, email, plan },
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      console.error('[Dodo] create-checkout failed:', resp.status, errText);
      return res.status(502).json({ error: 'Failed to create checkout' });
    }

    const data = await resp.json();
    const checkoutUrl = data.payment_link || data.url || data.checkout_url;
    if (!checkoutUrl) {
      console.error('[Dodo] No checkout URL in response:', data);
      return res.status(502).json({ error: 'Checkout URL missing' });
    }

    // Store the Dodo identifiers we got back so the webhook can be reconciled.
    if (usersCollection && (data.subscription_id || data.customer_id)) {
      await usersCollection.updateOne(
        { installationId },
        { $set: {
            ...(data.subscription_id ? { dodoSubscriptionId: data.subscription_id } : {}),
            ...(data.customer_id ? { dodoCustomerId: data.customer_id } : {}),
        } }
      );
    }

    return res.json({ checkoutUrl });
  } catch (err) {
    console.error('[Dodo] create-checkout error:', err.message);
    return res.status(500).json({ error: 'Could not start checkout' });
  }
});

// Dodo webhook: subscription lifecycle → update user's subscription status.
app.post('/api/dodo/webhook', async (req, res) => {
  if (!verifyDodoWebhook(req)) {
    return res.status(401).json({ error: 'Invalid signature' });
  }

  try {
    const event = req.body;
    const type = event?.type || event?.event_type || '';
    const data = event?.data || event || {};
    const metadata = data.metadata || {};
    const installationId = metadata.installationId;
    const email = (metadata.email || data.customer?.email || '').toLowerCase();

    // Resolve the user: the installation currently holding this Dodo subscription wins, then installationId, then email.
    const holder = data.subscription_id && usersCollection
      ? await usersCollection.findOne({ dodoSubscriptionId: data.subscription_id }, { projection: { installationId: 1 } })
      : null;
    const filter = holder
      ? { dodoSubscriptionId: data.subscription_id }
      : installationId && validateInstallationId(installationId)
        ? { installationId }
        : data.subscription_id
          ? { dodoSubscriptionId: data.subscription_id }
          : email
            ? { email }
            : null;

    if (!filter || !usersCollection) {
      console.warn('[Dodo] Webhook could not resolve a user:', type);
      return res.json({ received: true });
    }

    const activeTypes = ['subscription.active', 'subscription.renewed', 'payment.succeeded'];
    const inactiveTypes = ['subscription.canceled', 'subscription.cancelled', 'subscription.expired', 'payment.failed'];

    const update = { $set: { dodoLastEvent: type, dodoLastEventAt: new Date() } };
    if (activeTypes.includes(type)) {
      update.$set.subscriptionStatus = 'active';
      // Start the paid monthly quota from zero so free-tier usage isn't deducted from it.
      if (type === 'subscription.active' || type === 'subscription.renewed') {
        update.$set.monthlyUsed = 0;
        update.$set.lastMonthlyReset = new Date();
      }
      if (data.subscription_id) update.$set.dodoSubscriptionId = data.subscription_id;
      if (metadata.plan === 'monthly' || metadata.plan === 'yearly') update.$set.plan = metadata.plan;
      if (data.customer_id) update.$set.dodoCustomerId = data.customer_id;
      if (data.next_billing_date || data.current_period_end) {
        update.$set.currentPeriodEnd = new Date(data.next_billing_date || data.current_period_end);
      }
      if (email) update.$set.email = email;
    } else if (inactiveTypes.includes(type)) {
      update.$set.subscriptionStatus = type === 'payment.failed' ? 'past_due' : 'canceled';
    } else {
      // Unhandled event — acknowledge without changing state.
      return res.json({ received: true });
    }

    await usersCollection.updateOne(filter, update, { upsert: false });
    console.log(`[Dodo] Applied ${type} to user`, filter);

    // Surface conversions in the analytics timeline.
    const eventInstallationId = filter.installationId || holder?.installationId;
    if (update.$set.subscriptionStatus === 'active' && eventInstallationId) {
      await recordUserEvent(eventInstallationId, 'subscription_activated', { source: 'dodo' });
    }

    return res.json({ received: true });
  } catch (err) {
    console.error('[Dodo] Webhook handler error:', err.message);
    return res.status(500).json({ error: 'Webhook processing failed' });
  }
});

// Installations with a generation currently running (in-memory, single instance).
const generationsInProgress = new Set();

// Hard monthly cap: Pro users get at least the paid quota. Extra quota is a separate balance.
function monthlyHardLimit(user) {
  return user?.subscriptionStatus === 'active' ? Math.max(LIMITS.monthly, PAYWALL_PAID_MONTHLY) : LIMITS.monthly;
}

app.post('/api/generate', async (req, res) => {
  const installationId = req.headers['x-installation-id'];
  const ip = req.ip || req.socket.remoteAddress;
  
  // Check if we should track this user
  const shouldTrack = installationId && validateInstallationId(installationId);

  // One generation at a time per user, so parallel requests can't bypass the limits.
  if (shouldTrack) {
    if (generationsInProgress.has(installationId)) {
      return res.status(429).json({
        error: 'Generation in progress',
        message: 'Your previous presentation is still being generated. Please wait for it to finish.',
      });
    }
    generationsInProgress.add(installationId);
    res.once('close', () => generationsInProgress.delete(installationId));
  }
  
  console.log('\n' + '─'.repeat(80));
  console.log('🔵 NEW REQUEST');
  
  if (!shouldTrack) {
    console.log(`[No Tracking] Request from IP ${ip} without valid installation ID`);
  }

  // MongoDB-based user tracking. commit=false only checks limits; commit=true counts one generation.
  async function trackAndIncrementUser(installationId, presentationData, commit = false, useExtra = false) {
    const now = new Date();
    const oneHour = 3600000;
    const oneMonth = 30 * 24 * 60 * 60 * 1000;
    
    try {
      if (!usersCollection) throw new Error('MongoDB not connected');

      if (!commit) {
        const existing = await usersCollection.findOne({ installationId });
        let hourlyUsed = existing?.hourlyUsed || 0;
        let monthlyUsed = existing?.monthlyUsed || 0;
        const lastHourlyReset = existing?.lastHourlyReset ? new Date(existing.lastHourlyReset) : now;
        const lastMonthlyReset = existing?.lastMonthlyReset ? new Date(existing.lastMonthlyReset) : now;
        if (now - lastHourlyReset >= oneHour) hourlyUsed = 0;
        if (now - lastMonthlyReset >= oneMonth) monthlyUsed = 0;
        const monthlyLimit = monthlyHardLimit(existing);
        const extra = Math.max(0, existing?.extraQuota || 0);
        const baseExhausted = monthlyUsed >= monthlyLimit;
        return {
          allowed: hourlyUsed < LIMITS.hourly && (!baseExhausted || extra > 0),
          usesExtra: extra > 0,
          hourlyUsed,
          monthlyUsed,
          hourlyLeft: Math.max(0, LIMITS.hourly - hourlyUsed),
          monthlyLeft: Math.max(0, monthlyLimit - monthlyUsed) + extra,
          nextHourlyReset: new Date(lastHourlyReset.getTime() + oneHour),
          nextMonthlyReset: new Date(lastMonthlyReset.getTime() + oneMonth)
        };
      }
      
      // Use findOneAndUpdate with upsert to get or create user
      // Create query with null prototype to prevent prototype pollution
      const query = Object.create(null);
      query.installationId = installationId;
      const user = await usersCollection.findOneAndUpdate(
        query,
        {
          $setOnInsert: {
            installationId,
            hourlyUsed: 0,
            monthlyUsed: 0,
            lastHourlyReset: now,
            lastMonthlyReset: now,
            createdAt: now,
            lifetimeGenerations: 0,
            subscriptionStatus: 'none',
            presentations: []
          }
        },
        { upsert: true, returnDocument: 'after' }
      );
      
      // Determine current limits
      const maxHourly = LIMITS.hourly;
      const maxMonthly = monthlyHardLimit(user);

      // If this is a brand new user (first request), use atomic operation
      if (!user.lastRequest) {
        const updateResult = await usersCollection.findOneAndUpdate(
          { installationId, lastRequest: { $exists: false } }, // Only update if still new
          {
            $set: { hourlyUsed: 1, monthlyUsed: 1, lastRequest: now },
            $inc: { lifetimeGenerations: 1 },
            $push: { presentations: { $each: [presentationData], $slice: -50 } }
          },
          { returnDocument: 'after' }
        );
        
        if (updateResult) {
          console.log(`[MongoDB] New user: ${installationId} | hourlyUsed: 1, monthlyUsed: 1`);
          return { allowed: true, hourlyUsed: 1, monthlyUsed: 1, hourlyLeft: maxHourly - 1, monthlyLeft: maxMonthly - 1 };
        }
        // If atomic update failed, user was updated by another request, refetch
        const refetchedUser = await usersCollection.findOne({ installationId });
        if (refetchedUser) {
          user.hourlyUsed = refetchedUser.hourlyUsed;
          user.monthlyUsed = refetchedUser.monthlyUsed;
          user.lastRequest = refetchedUser.lastRequest;
          user.lastHourlyReset = refetchedUser.lastHourlyReset;
          user.lastMonthlyReset = refetchedUser.lastMonthlyReset;
        }
      }
      
      let hourlyUsed = user.hourlyUsed || 0;
      let monthlyUsed = user.monthlyUsed || 0;
      let lastHourlyReset = user.lastHourlyReset ? new Date(user.lastHourlyReset) : now;
      let lastMonthlyReset = user.lastMonthlyReset ? new Date(user.lastMonthlyReset) : now;
      
      if (now - lastHourlyReset >= oneHour) {
        hourlyUsed = 0;
        lastHourlyReset = now;
      }
      
      if (now - lastMonthlyReset >= oneMonth) {
        monthlyUsed = 0;
        lastMonthlyReset = now;
      }
      
      if (hourlyUsed >= maxHourly || (monthlyUsed >= maxMonthly && !useExtra)) {
        return {
          allowed: false,
          hourlyUsed,
          monthlyUsed,
          hourlyLeft: Math.max(0, maxHourly - hourlyUsed),
          monthlyLeft: Math.max(0, maxMonthly - monthlyUsed),
          nextHourlyReset: new Date(lastHourlyReset.getTime() + oneHour),
          nextMonthlyReset: new Date(lastMonthlyReset.getTime() + oneMonth)
        };
      }
      
      hourlyUsed += 1;
      // Extra balance is spent first, so the base allowance stays intact and extras carry over between months.
      if (!useExtra) monthlyUsed += 1;
      
      await usersCollection.updateOne(
        { installationId },
        {
          $set: { hourlyUsed, monthlyUsed, lastHourlyReset, lastMonthlyReset, lastRequest: now },
          $inc: useExtra ? { extraQuota: -1 } : { lifetimeGenerations: 1 },
          $push: { presentations: { $each: [presentationData], $slice: -50 } }
        }
      );
      
      console.log(`[MongoDB] Updated user: ${installationId} | hourlyUsed: ${hourlyUsed}/${maxHourly}, monthlyUsed: ${monthlyUsed}/${maxMonthly}`);
      
      return {
        allowed: true,
        hourlyUsed,
        monthlyUsed,
        hourlyLeft: maxHourly - hourlyUsed,
        monthlyLeft: maxMonthly - monthlyUsed,
        nextHourlyReset: new Date(lastHourlyReset.getTime() + oneHour),
        nextMonthlyReset: new Date(lastMonthlyReset.getTime() + oneMonth)
      };
    } catch (err) {
      console.error('MongoDB error (user tracking):', err.message);
      return { allowed: true, hourlyUsed: 0, monthlyUsed: 0, hourlyLeft: LIMITS.hourly, monthlyLeft: LIMITS.monthly, fallback: true };
    }
  }

  // Comprehensive input validation
  const text = req.body.text;
  const textValidation = validateText(text);
  if (!textValidation.valid) {
    return res.status(400).json({ error: textValidation.error });
  }
  
  const images = req.body.images;
  const imagesValidation = validateImages(images);
  if (!imagesValidation.valid) {
    return res.status(400).json({ error: imagesValidation.error });
  }
  
  // Validate hasImages is boolean (coerce for backwards compatibility)
  let hasImages = req.body.hasImages;
  if (hasImages !== undefined && typeof hasImages !== 'boolean') {
    // Backwards compatibility: coerce to boolean
    hasImages = Boolean(hasImages);
  }
  
  // Validate image count matches (coerce for backwards compatibility)
  let imageCount = req.body.imageCount;
  if (imageCount !== undefined && typeof imageCount !== 'number') {
    // Backwards compatibility: try to parse as number
    const parsed = Number(imageCount);
    if (!isNaN(parsed)) {
      imageCount = parsed;
    } else {
      return res.status(400).json({ error: 'imageCount must be a number' });
    }
  }
  if (images && images.length > 0) {
    if (typeof imageCount !== 'number' || imageCount !== images.length) {
      return res.status(400).json({ error: 'Image count mismatch' });
    }
  }

  // Optional AI provider/model override for testing
  let aiProvider = typeof req.body.aiProvider === 'string' ? req.body.aiProvider.trim().toLowerCase() : 'gemini';
  if (!['openai', 'gemini'].includes(aiProvider)) {
    return res.status(400).json({ error: 'aiProvider must be one of: openai, gemini' });
  }

  const aiModel = typeof req.body.aiModel === 'string' && req.body.aiModel.trim()
    ? sanitizeString(req.body.aiModel.trim(), 120)
    : (aiProvider === 'gemini' ? DEFAULT_GEMINI_MODEL : DEFAULT_OPENAI_MODEL);

  const requestedLanguage = typeof req.body.language === 'string' ? req.body.language.trim() : 'en';
  const language = /^[a-z]{2,3}(?:[-_][a-z0-9]{2,8})*$/i.test(requestedLanguage) ? requestedLanguage : 'en';
  
  // Prepare presentation metadata for tracking (inputs already validated)
  // Validate fileName is string or undefined
  const fileName = req.body.fileName && typeof req.body.fileName === 'string' 
    ? sanitizeString(req.body.fileName, 500) 
    : undefined;
  // Validate imageNames is array of strings
  let imageNames = req.body.imageNames;
  if (imageNames !== undefined) {
    if (!Array.isArray(imageNames)) {
      return res.status(400).json({ error: 'imageNames must be an array' });
    }
    if (imageNames.some(name => typeof name !== 'string')) {
      return res.status(400).json({ error: 'All imageNames must be strings' });
    }
    if (imageNames.length > 50) {
      return res.status(400).json({ error: 'Too many image names' });
    }
  }
  
  const inputTypes = [];
  const inputData = {};
  
  if (text && text.trim()) {
    inputTypes.push('text');
    inputData.textPreview = text.substring(0, 300);
  }
  
  if (fileName) {
    inputTypes.push('document');
    inputData.fileName = fileName;
  }
  
  if (imageNames && Array.isArray(imageNames) && imageNames.length > 0) {
    inputTypes.push('images');
    const sanitizedNames = imageNames.map(name => sanitizeString(name, 200)).join(', ');
    inputData.imageNames = sanitizedNames;
  }
  
  const presentationData = {
    timestamp: new Date(),
    types: inputTypes,
    ...inputData,
    imageCount: imageCount || 0
  };

  // Track user usage only if we have a valid installation ID
  let installationCheck;

  // Set when this request is covered by the user's admin-granted extra balance.
  let usesExtra = false;

  // ── Paywall gate (US-only freemium) ────────────────────────────────────
  // US users get a lifetime free intro allowance, then a small monthly allowance;
  // beyond that requires a paid subscription. Non-US users are never gated.
  // Existing users start counting from zero, so they get the full intro allowance again.
  // We check BEFORE incrementing.
  if (shouldTrack && usersCollection) {
    try {
      const country = await getCountryFromRequest(req);
      const existing = await usersCollection.findOne(
        { installationId },
        { projection: { lifetimeGenerations: 1, monthlyUsed: 1, lastMonthlyReset: 1, subscriptionStatus: 1, extraQuota: 1 } }
      );

      // Respect the rolling 30-day monthly reset when evaluating the free cap.
      let effectiveMonthlyUsed = existing?.monthlyUsed || 0;
      const lastReset = existing?.lastMonthlyReset ? new Date(existing.lastMonthlyReset) : null;
      if (lastReset && (Date.now() - lastReset.getTime()) >= 30 * 24 * 60 * 60 * 1000) {
        effectiveMonthlyUsed = 0;
      }

      const tier = computePaywallTier({
        country,
        installationId,
        lifetimeGenerations: existing?.lifetimeGenerations || 0,
        monthlyUsed: effectiveMonthlyUsed,
        subscriptionStatus: existing?.subscriptionStatus || 'none',
        extraQuota: existing?.extraQuota || 0,
      });

      usesExtra = Boolean(tier.usesExtra);

      if (tier.paywalled) {
        console.log(`[Paywall] Blocked ${installationId} (country=${country}, tier=${tier.tier})`);
        await trackPresentationStats('failure', installationId);
        return res.status(402).json({
          error: 'Payment required',
          paywalled: true,
          message: "You've used all your free presentations. Upgrade to keep creating.",
          tier: tier.tier,
          country,
          introFreeLeft: tier.introFreeLeft,
          monthlyFreeLeft: tier.monthlyFreeLeft,
        });
      }
    } catch (err) {
      // Fail open: never block a paying/free user because of a gate error.
      console.warn('[Paywall] Gate check failed (allowing request):', err.message);
    }
  }

  if (shouldTrack) {
    installationCheck = await trackAndIncrementUser(installationId, presentationData);
    if (installationCheck.usesExtra) usesExtra = true;

    if (!installationCheck.allowed) {
      return res.status(429).json({
        error: 'Rate limit exceeded',
        message: installationCheck.hourlyLeft === 0 
          ? `You've reached your hourly limit (${LIMITS.hourly} presentations per hour).`
          : `You've reached your monthly limit (${LIMITS.monthly} presentations per month).`,
        remaining: { hourlyLeft: installationCheck.hourlyLeft, monthlyLeft: installationCheck.monthlyLeft },
        nextHourlyReset: installationCheck.nextHourlyReset,
        nextMonthlyReset: installationCheck.nextMonthlyReset
      });
    }
  } else {
    // No tracking - allow request but with no usage data
    installationCheck = {
      allowed: true,
      hourlyUsed: 0,
      monthlyUsed: 0,
      hourlyLeft: null,
      monthlyLeft: null
    };
  }

  try {
    // Content moderation
    const moderationResult = await moderateContent(text);
    
    if (moderationResult.error) {
      console.log('⚠️ Moderation skipped:', moderationResult.error);
    } else if (!moderationResult.safe) {
      console.warn('Content flagged:', moderationResult.reason);
      return res.status(400).json({
        error: 'Content Policy Violation',
        message: 'Your content appears to violate our acceptable use policy.',
        details: moderationResult.categories
      });
    } else {
      console.log('✅ Content passed moderation');
    }

    if (aiProvider === 'openai' && (!process.env.OPENAI_API_KEY || !openai)) {
      console.error('OPENAI_API_KEY not configured');
      return res.status(500).json({ error: 'Server configuration error: OPENAI_API_KEY not configured' });
    }

    if (aiProvider === 'gemini' && !process.env.GEMINI_API_KEY) {
      console.error('GEMINI_API_KEY not configured');
      return res.status(500).json({ error: 'Server configuration error: GEMINI_API_KEY not configured' });
    }

    const isDocument = isDocumentFileName(fileName);
    const requirements = getPresentationRequirements(text, isDocument);
    const { exactOutline, outlineSlideCount, requestedSlideCount } = requirements;
    const expectedSlideCount = requestedSlideCount;
    const config = {
      hasImages: hasImages || false,
      imageCount: imageCount || 0,
      isDocument,
      language,
      outlineSlideCount,
      requestedSlideCount,
    };
    const systemPrompt = getSystemPrompt(config);
    const userPrompt = getUserPrompt(text, config, fileName);

    const generate = (prompt) => aiProvider === 'gemini'
      ? generateWithGemini({ systemPrompt, userPrompt: prompt, modelName: aiModel })
      : generateWithOpenAI({ openai, systemPrompt, userPrompt: prompt, model: aiModel });
    const parseGeneratedResponse = (text) => {
      const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      if (!cleaned.includes('{')) {
        const err = new Error('Model returned no JSON');
        err.code = 'MODEL_NON_JSON';
        err.preview = cleaned.slice(0, 200);
        throw err;
      }
      return JSON.parse(attemptJSONRepair(cleaned));
    };

    let genResult = await generate(userPrompt);
    let generatedText = genResult?.generatedText;
    let usedModel = genResult?.usedModel || aiModel;
    let parsedResponse = parseGeneratedResponse(generatedText);

    if (expectedSlideCount && (!Array.isArray(parsedResponse.slides) || parsedResponse.slides.length !== expectedSlideCount)) {
      const repairPrompt = `${userPrompt}\n\nCOUNT REPAIR: Your previous response had ${parsedResponse.slides?.length || 0} slides, but exactly ${expectedSlideCount} are required. Return corrected JSON with exactly ${expectedSlideCount} slides. Preserve the requested outline's slide order and wording; do not add standard slides.`;
      genResult = await generate(repairPrompt);
      generatedText = genResult?.generatedText;
      usedModel = genResult?.usedModel || aiModel;
      parsedResponse = parseGeneratedResponse(generatedText);
    }

    if (expectedSlideCount && (!Array.isArray(parsedResponse.slides) || parsedResponse.slides.length !== expectedSlideCount)) {
      return res.status(502).json({
        error: 'Could not match the requested slide count',
        message: `The model returned ${parsedResponse.slides?.length || 0} slides; exactly ${expectedSlideCount} were requested. Please try again.`,
      });
    }

    if (exactOutline && parsedResponse.slides.some(slide =>
      !slide || typeof slide !== 'object' || (slide.content !== undefined && (!Array.isArray(slide.content) || slide.content.some(item => typeof item !== 'string')))
    )) {
      return res.status(502).json({ error: 'The model returned an invalid exact-outline slide. Please try again.' });
    }

    // CRITICAL: Validate and sanitize content arrays to ensure they contain only strings
    if (parsedResponse.slides && Array.isArray(parsedResponse.slides)) {
            const LAYOUT_ALIASES = {
              picture: 'picture_with_caption',
              '1_picture': '1_picture_with_caption',
              picture_reverse: 'picture_with_caption_reverse',
              '1_picture_reverse': '1_picture_with_caption_reverse',
              reverse_picture_with_caption: 'picture_with_caption_reverse',
              '1_reverse_picture_with_caption': '1_picture_with_caption_reverse',
              image_reverse: 'picture_with_caption_reverse',
              '1_image_reverse': '1_picture_with_caption_reverse',
            };

            const BACKGROUND_IMAGE_LAYOUTS = new Set(['section_header']);

            parsedResponse.slides.forEach((slide, idx) => {
              if (slide && typeof slide === 'object' && typeof slide.layout === 'string') {
                const normalized = LAYOUT_ALIASES[slide.layout];
                if (normalized) {
                  console.log(`[AI] 🔄 Normalizing layout alias on slide ${idx + 1} ("${slide.title || 'untitled'}"): ${slide.layout} → ${normalized}`);
                  slide.layout = normalized;
                }

                // Accept background images only on section_header (not title_slide).
                if (slide.backgroundImage === true && !BACKGROUND_IMAGE_LAYOUTS.has(slide.layout)) {
                  delete slide.backgroundImage;
                }
              }

              if (slide.content && Array.isArray(slide.content)) {
                slide.content = slide.content.map((item, itemIdx) => {
                  if (typeof item === 'string') {
                    return item;
                  } else if (typeof item === 'object' && item !== null) {
                    // AI generated an object instead of a string - log and convert
                    console.warn(`[AI] ⚠️  Slide ${idx + 1} ("${slide.title || 'untitled'}"): content[${itemIdx}] is an object, converting to string`);
                    // Try to extract meaningful text from the object
                    if (item.text) return item.text;
                    if (item.content) return item.content;
                    if (item.value) return item.value;
                    return JSON.stringify(item);
                  } else {
                    return String(item);
                  }
                });
              }
            });

            const normalizeCaptionedContent = (slide) => {
              const content = Array.isArray(slide.content)
                ? slide.content.filter(item => item !== undefined && item !== null)
                : [];

              const NBSP = '\u00A0';

              // Default: caption/body slides are text-only unless we explicitly enable the
              // one-string fallback behavior (caption text + body image).
              delete slide.bodyUseImage;

              if (content.length === 0) {
                // Keep both placeholders non-empty (visually blank) to avoid
                // PowerPoint showing default placeholder prompts.
                slide.content = [NBSP, NBSP];
                return;
              }

              if (content.length === 1) {
                // If the model returns only one string, treat it as CAPTION text (left)
                // and place a stock image into the BODY area (right).
                const singleText = String(content[0]).trim();

                // If it's long, split into paragraphs: first paragraph → caption, remainder → body.
                // In this long-text case, we do NOT use an image and we format body paragraphs as bullets.
                if (singleText.length > 300) {
                  const splitByBlankLines = (text) =>
                    text
                      .split(/\n\s*\n+/)
                      .map(p => p.replace(/\s+/g, ' ').trim())
                      .filter(Boolean);

                  let paragraphs = splitByBlankLines(singleText);

                  // If there are no paragraph breaks, split at the first reasonable sentence boundary
                  // to avoid putting the whole wall of text into the caption.
                  if (paragraphs.length <= 1) {
                    const normalized = singleText.replace(/\s+/g, ' ').trim();
                    const minCut = Math.min(200, Math.floor(normalized.length / 2));
                    let cut = normalized.indexOf('. ', 120);
                    if (cut === -1 || cut > normalized.length - 50) {
                      cut = minCut;
                    } else {
                      cut = cut + 1; // include the period
                    }
                    const first = normalized.slice(0, cut).trim();
                    const rest = normalized.slice(cut).trim();
                    paragraphs = [first, ...(rest ? [rest] : [])];
                  }

                  const captionText = paragraphs[0] || NBSP;
                  const bodyParagraphs = paragraphs.slice(1);
                  const bodyBullets = bodyParagraphs
                    .map(p => p.trim())
                    .filter(Boolean)
                    .map(p => `• ${p}`)
                    .join('\n');

                  slide.content = [captionText, bodyBullets || NBSP];
                  return;
                }

                slide.content = [singleText || NBSP, NBSP];

                // Mark for body-image rendering (handled by Python generator).
                // We intentionally do NOT use useImage/imageIndex here (those are for user images).
                slide.bodyUseImage = true;
                return;
              }

              const caption = String(content[0]).trim();
              const body = content.slice(1).map(item => String(item).trim()).filter(Boolean).join(' ');
              // Ensure neither placeholder is truly empty to avoid PPT placeholder prompts.
              slide.content = [caption || NBSP, body || caption || NBSP];
            };

            if (!exactOutline) {
              parsedResponse.slides.forEach((slide) => {
                if (slide.layout === 'content_with_caption' || slide.layout === '1_content_with_caption') {
                  normalizeCaptionedContent(slide);
                }
              });
            }

            // Ensure image fields only appear on image layouts.
            // This keeps non-image layouts strictly text-only even if the model adds imageSearch/useImage.
            const IMAGE_LAYOUTS = new Set(['picture_with_caption', '1_picture_with_caption', 'picture_with_caption_reverse', '1_picture_with_caption_reverse', 'blank']);
            const CAPTION_BODY_IMAGE_LAYOUTS = new Set(['content_with_caption', '1_content_with_caption']);
            parsedResponse.slides.forEach((slide) => {
              if (!slide || typeof slide !== 'object') return;

              const isImageLayout = IMAGE_LAYOUTS.has(slide.layout);
              const isCaptionBodyImage = CAPTION_BODY_IMAGE_LAYOUTS.has(slide.layout) && slide.bodyUseImage === true;
              const isBackgroundImage = slide.backgroundImage === true && BACKGROUND_IMAGE_LAYOUTS.has(slide.layout);

              if (!isImageLayout && !isCaptionBodyImage && !isBackgroundImage) {
                delete slide.imageSearch;
                delete slide.imageSearchUsed;
                delete slide.imageData;
                delete slide.imageCredit;
                delete slide.imageCreditUrl;
                if (slide.useImage) {
                  slide.useImage = false;
                }
                delete slide.imageIndex;
                delete slide.bodyUseImage;
                delete slide.backgroundImage;
                return;
              }

              if (isCaptionBodyImage) {
                // Never treat this as a user-image slide.
                if (slide.useImage) slide.useImage = false;
                delete slide.imageIndex;
              }

              if (isBackgroundImage) {
                // Never treat background images as user-image slides.
                if (slide.useImage) slide.useImage = false;
                delete slide.imageIndex;
              }

              // If using a user image, never include stock-photo keywords.
              if (slide.useImage && slide.imageIndex !== undefined) {
                delete slide.imageSearch;
              }
            });

            // Guardrail for image-text slides: keep the on-slide text short.
            // If it's too long, create a follow-up text-only slide with overflow bullets.
            const IMAGE_TEXT_LAYOUTS = new Set(['picture_with_caption', '1_picture_with_caption', 'picture_with_caption_reverse', '1_picture_with_caption_reverse']);
            const MAX_IMAGE_BULLETS = 4;
            const MAX_BULLET_CHARS = 140;

            const makeContinuationTitle = (title) => {
              const base = typeof title === 'string' ? title.trim() : '';
              if (!base) return 'Details';
              const suffix = ' (cont.)';
              if (base.length + suffix.length <= 45) return base + suffix;
              return base;
            };

            const stripImageFields = (s) => {
              const slide = { ...s };
              if (slide.useImage) slide.useImage = false;
              delete slide.imageIndex;
              delete slide.imageData;
              delete slide.imageCredit;
              delete slide.imageCreditUrl;
              delete slide.imageSearch;
              delete slide.imageSearchUsed;
              delete slide.bodyUseImage;
              return slide;
            };

            const splitOverflowBullets = (slides) => {
              const result = [];
              slides.forEach((slide) => {
                if (!slide || typeof slide !== 'object') {
                  result.push(slide);
                  return;
                }

                const isImageText = IMAGE_TEXT_LAYOUTS.has(slide.layout);
                if (!isImageText || !Array.isArray(slide.content)) {
                  result.push(slide);
                  return;
                }

                const bullets = slide.content.map(v => (typeof v === 'string' ? v.trim() : String(v).trim())).filter(Boolean);
                if (bullets.length === 0) {
                  result.push(slide);
                  return;
                }

                const kept = [];
                const overflow = [];
                bullets.forEach((b) => {
                  if (kept.length < MAX_IMAGE_BULLETS && b.length <= MAX_BULLET_CHARS) {
                    kept.push(b);
                  } else {
                    overflow.push(b);
                  }
                });

                // If we didn't actually overflow, keep as-is (but cap count).
                if (overflow.length === 0 && kept.length === bullets.length && bullets.length <= MAX_IMAGE_BULLETS) {
                  result.push(slide);
                  return;
                }

                // Update the image slide with the short bullets.
                const updated = { ...slide, content: kept.length > 0 ? kept : bullets.slice(0, MAX_IMAGE_BULLETS) };
                result.push(updated);

                if (overflow.length === 0) return;

                // Create one or more follow-up text-only slides.
                const chunkSize = 6;
                for (let i = 0; i < overflow.length; i += chunkSize) {
                  const chunk = overflow.slice(i, i + chunkSize);
                  const followUp = stripImageFields(updated);
                  followUp.layout = 'title_and_content';
                  followUp.title = makeContinuationTitle(updated.title);
                  followUp.content = chunk;
                  result.push(followUp);
                }
              });
              return result;
            };

            if (!expectedSlideCount) parsedResponse.slides = splitOverflowBullets(parsedResponse.slides);

            // If a slide's content looks like a big_number triplet (label, short number, context)
            // but the slide layout is not big_number, normalize it to big_number.
            // This prevents slides that *look* like big_number but render with the wrong template.
            const IMAGE_TEXT_LAYOUTS_FOR_BIG_NUMBER_FIX = new Set([
              'picture_with_caption',
              '1_picture_with_caption',
              'picture_with_caption_reverse',
              '1_picture_with_caption_reverse'
            ]);

            const isBigNumberTriplet = (content) => {
              if (!Array.isArray(content) || content.length !== 3) return false;
              const label = typeof content[0] === 'string' ? content[0].trim() : String(content[0] ?? '').trim();
              const numberText = typeof content[1] === 'string' ? content[1].trim() : String(content[1] ?? '').trim();
              const context = typeof content[2] === 'string' ? content[2].trim() : String(content[2] ?? '').trim();

              if (!label || !numberText || !context) return false;
              // Allow up to 8 chars to catch values like "1.2°C", "12.5km", "99.9%"
              if (numberText.length > 8) return false;
              // The number field must contain a numeric token (extract from unit-suffixed values too)
              if (!BIG_NUMBER_AUTOFIX_RE.test(numberText)) return false;
              // The number field must START with a numeric token (not just contain one buried in text)
              const firstToken = numberText.match(/^\$?[\d.,]+/);
              if (!firstToken) return false;

              // Keep this heuristic conservative: both label/context should be short-ish phrases.
              const labelWords = label.split(/\s+/).filter(Boolean).length;
              const contextWords = context.split(/\s+/).filter(Boolean).length;
              if (labelWords > 10) return false;
              if (contextWords > 16) return false;
              return true;
            };

            const stripImageFieldsInPlace = (slide) => {
              if (!slide || typeof slide !== 'object') return;
              if (slide.useImage) slide.useImage = false;
              delete slide.imageIndex;
              delete slide.imageData;
              delete slide.imageCredit;
              delete slide.imageCreditUrl;
              delete slide.imageSearch;
              delete slide.imageSearchUsed;
              delete slide.bodyUseImage;
              // Ensure background image flag doesn't linger on non-image slide
              if (slide.backgroundImage) slide.backgroundImage = false;
            };

            parsedResponse.slides.forEach((slide, idx) => {
              if (!slide || typeof slide !== 'object') return;

              // Skip special slides
              const title = typeof slide.title === 'string' ? slide.title.toLowerCase() : '';
              if (title.includes('sources') || title.includes('question')) return;
              if (slide.layout === 'title_slide' || slide.layout === 'title_only') return;
              if (slide.layout === 'big_number') return;
              if (exactOutline) return;

              if (!isBigNumberTriplet(slide.content)) return;

              // Prefer converting image-text layouts (the most common failure mode)
              // but allow conversion from any non-image layout as well.
              const wasImageText = IMAGE_TEXT_LAYOUTS_FOR_BIG_NUMBER_FIX.has(slide.layout);
              slide.layout = 'big_number';
              // Keep content as-is: [label, number, context]
              // Remove image fields if present; big_number templates generally don't support images.
              stripImageFieldsInPlace(slide);

              console.log(`[AI] 🔁 Normalized slide ${idx + 1} ("${slide.title}")${wasImageText ? ' (image-text)' : ''} to big_number: ${JSON.stringify(slide.content)}`);
            });

            // Convert title_and_content to 1_title_and_content if word count is low
            parsedResponse.slides.forEach((slide, idx) => {
              if (!exactOutline && slide.layout === 'title_and_content' && slide.content && Array.isArray(slide.content)) {
                // Calculate total word count and character count
                const totalWords = slide.content.reduce((sum, text) => {
                  return sum + (typeof text === 'string' ? text.split(/\s+/).length : 0);
                }, 0);
                const totalChars = slide.content.reduce((sum, text) => {
                  return sum + (typeof text === 'string' ? text.length : 0);
                }, 0);

                // Check if character count exceeds 700
                if (totalChars > 700 && !exactOutline) {
                  console.warn(`[AI] ⚠️  Slide ${idx + 1} ("${slide.title}"): title_and_content has ${totalChars} characters (exceeds 700 limit). Truncating content.`);
                  let charCount = 0;
                  const truncatedContent = [];
                  for (const text of slide.content) {
                    const textStr = typeof text === 'string' ? text : '';
                    if (charCount + textStr.length <= 700) {
                      truncatedContent.push(textStr);
                      charCount += textStr.length;
                    } else {
                      break;
                    }
                  }
                  slide.content = truncatedContent;
                }

                // Check if word count is less than 40 (very short) — convert to light variant
                if (totalWords < 40) {
                  const prevSlide = idx > 0 ? parsedResponse.slides[idx - 1] : null;
                  const nextSlide = idx < parsedResponse.slides.length - 1 ? parsedResponse.slides[idx + 1] : null;
                  
                  const hasLightBefore = prevSlide && prevSlide.layout === '1_title_and_content';
                  const hasLightAfter = nextSlide && nextSlide.layout === '1_title_and_content';

                  if (!hasLightBefore && !hasLightAfter) {
                    console.log(`[AI] 🔄 Converting slide ${idx + 1} ("${slide.title}") from title_and_content to 1_title_and_content (${totalWords} words)`);
                    slide.layout = '1_title_and_content';
                  }
                }
              }

              // Validate and auto-correct big_number slides
              // Format: content[0]=top title (3-8 words), content[1]=number (max 5 chars), content[2]=bottom context (4-10 words)
              if (!exactOutline && slide.layout === 'big_number' && slide.content && Array.isArray(slide.content)) {
                let isValid = slide.content.length === 3 && 
                              slide.content[1] && 
                              String(slide.content[1]).length <= 5 &&
                              BIG_NUMBER_AUTOFIX_RE.test(String(slide.content[1]));

                if (!isValid) {
                  // Try to auto-correct common formatting issues
                  let fixedContent = null;

                  if (slide.content.length === 1) {
                    // Single item - try to extract number and title from it
                    const text = String(slide.content[0]);
                    const match = text.match(BIG_NUMBER_AUTOFIX_RE);
                    if (match) {
                      // Extract number and use title as label
                      const number = match[0];
                      const remaining = text.replace(match[0], '').trim();
                      fixedContent = [slide.title || 'Metric', number, remaining || 'Data point'];
                    }
                  } else if (slide.content.length === 2) {
                    // Two items - check which one has the number
                    const item0 = String(slide.content[0]);
                    const item1 = String(slide.content[1]);
                    const match0 = item0.match(BIG_NUMBER_AUTOFIX_RE);
                    const match1 = item1.match(BIG_NUMBER_AUTOFIX_RE);

                    if (match0 && !match1) {
                      // Number in first item - reorder to [title, number, description]
                      fixedContent = [item1, match0[0], ''];
                    } else if (match1 && !match0) {
                      // Number in second item - good order already, add empty description
                      fixedContent = [item0, match1[0], ''];
                    } else if (match0 && match1) {
                      // Both have numbers - take shorter as number
                      const num0 = match0[0];
                      const num1 = match1[0];
                      if (num0.length <= num1.length && num0.length <= 5) {
                        fixedContent = [item1, num0, ''];
                      } else if (num1.length <= 5) {
                        fixedContent = [item0, num1, ''];
                      }
                    }
                  } else if (slide.content.length > 3) {
                    // More than 3 items - try to find number and consolidate
                    for (let i = 0; i < slide.content.length; i++) {
                      const item = String(slide.content[i]);
                      const match = item.match(BIG_NUMBER_AUTOFIX_RE);
                      if (match && match[0].length <= 5) {
                        const title = slide.content[i - 1] ? String(slide.content[i - 1]) : slide.title;
                        const description = slide.content[i + 1] ? String(slide.content[i + 1]) : '';
                        fixedContent = [title, match[0], description];
                        break;
                      }
                    }
                  }

                  if (fixedContent && fixedContent[1] && String(fixedContent[1]).length <= 5) {
                    console.log(`[AI] 🔧 Auto-corrected big_number slide ${idx + 1} ("${slide.title}"): ${JSON.stringify(slide.content)} → ${JSON.stringify(fixedContent)}`);
                    slide.content = fixedContent;
                    isValid = true;
                  } else {
                    console.warn(`[AI] ⚠️  Slide ${idx + 1} ("${slide.title}"): big_number has invalid content (should be [title, number (max 5 chars), context]). Converting to title_and_content.`);
                    console.warn(`     Original content:`, slide.content);
                    slide.layout = 'title_and_content';
                  }
                }
              }

              // Sanitize two_content slides - flatten column1/column2 objects with arrays
              if (!exactOutline && slide.layout === 'two_content' && slide.content && Array.isArray(slide.content)) {
                let needsFixing = false;
                const flattenedContent = [];

                slide.content.forEach(item => {
                  if (typeof item === 'object' && item !== null) {
                    // Check if it has column1 or column2 keys with array values
                    if ('column1' in item || 'column2' in item) {
                      needsFixing = true;
                      // Extract arrays from column1 and column2
                      if ('column1' in item && Array.isArray(item.column1)) {
                        flattenedContent.push(...item.column1);
                      } else if ('column1' in item) {
                        flattenedContent.push(String(item.column1));
                      }
                      if ('column2' in item && Array.isArray(item.column2)) {
                        flattenedContent.push(...item.column2);
                      } else if ('column2' in item) {
                        flattenedContent.push(String(item.column2));
                      }
                    }
                  }
                });

                if (needsFixing && flattenedContent.length > 0) {
                  console.log(`[AI] 🔄 Fixing two_content slide ${idx + 1} ("${slide.title}"): flattening column structure`);
                  slide.content = flattenedContent;
                }
              }
            });

            // Deduplicate slides that contain the same content rendered in multiple layout variants.
            // Prefer light variants (layout starting with "1_") when duplicates exist.
            const getSlideFingerprint = (slide) => {
              const title = typeof slide.title === 'string' ? slide.title : '';
              const content = Array.isArray(slide.content) ? slide.content : [];
              const allText = [title, ...content]
                .map(t => (typeof t === 'string' ? t : String(t)))
                .join(' ');

              const cleaned = allText
                .replace(/[\u2022•\-–—]/g, ' ')
                .replace(/\s+/g, ' ')
                .trim()
                .toLowerCase();

              const sentenceLike = cleaned
                .replace(/\n/g, ' ')
                .split(/[.!?]+/)
                .map(s => s.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim())
                .filter(s => s.length >= 8);

              const uniqueSentences = Array.from(new Set(sentenceLike)).sort();
              const titleKey = title.toLowerCase().replace(/\s+/g, ' ').trim();
              return `${titleKey}|${uniqueSentences.join('|')}`;
            };

            const preferLightDeduplicateSlides = (slides) => {
              const keepByFingerprint = new Map();
              const removedIndices = new Set();

              slides.forEach((slide, idx) => {
                if (!slide || typeof slide !== 'object') return;
                const fingerprint = getSlideFingerprint(slide);
                if (!fingerprint || fingerprint.endsWith('|')) return;

                const prevIdx = keepByFingerprint.get(fingerprint);
                if (prevIdx === undefined) {
                  keepByFingerprint.set(fingerprint, idx);
                  return;
                }

                const prev = slides[prevIdx];
                const prevIsLight = typeof prev?.layout === 'string' && prev.layout.startsWith('1_');
                const currIsLight = typeof slide.layout === 'string' && slide.layout.startsWith('1_');

                if (currIsLight && !prevIsLight) {
                  removedIndices.add(prevIdx);
                  keepByFingerprint.set(fingerprint, idx);
                } else {
                  removedIndices.add(idx);
                }
              });

              if (removedIndices.size === 0) return slides;
              console.log(`[AI] 🧹 Removed ${removedIndices.size} duplicate slide${removedIndices.size > 1 ? 's' : ''} (kept light variants when available)`);
              return slides.filter((_, idx) => !removedIndices.has(idx));
            };

          }

    

    if (!parsedResponse) {
      return res.status(500).json({ 
        error: 'Failed to generate presentation',
        details: 'AI provider failed to generate valid content.'
      });
    }

    console.log(`[AI] ✅ Successfully generated presentation using ${aiProvider} model (${usedModel})`);
    
    // CRITICAL: Validate user image references - AI sometimes hallucinates image indices
    const actualUserImageCount = Array.isArray(images) ? images.length : 0;
    if (actualUserImageCount === 0) {
      const clearedSlides = [];
      parsedResponse.slides.forEach((slide, idx) => {
        if (slide.useImage && slide.imageIndex !== undefined) {
          clearedSlides.push(slide.title || `Slide ${idx + 1}`);
          slide.useImage = false;
          delete slide.imageIndex;
        }
      });
      if (clearedSlides.length > 0) {
        console.log(`\x1b[33m[Images] ⚠️  Ignoring ${clearedSlides.length} hallucinated user image reference${clearedSlides.length > 1 ? 's' : ''}: ${clearedSlides.join(', ')}\x1b[0m`);
      }
    } else {
      // Enforce: each user image can be used at most once, and only with valid indices
      const imageLayouts = ['picture_with_caption', '1_picture_with_caption', 'picture_with_caption_reverse', '1_picture_with_caption_reverse', 'blank'];
      const imageLayoutsMap = {
        picture_with_caption: 'title_and_content',
        '1_picture_with_caption': '1_title_and_content',
        picture_with_caption_reverse: 'title_and_content',
        '1_picture_with_caption_reverse': '1_title_and_content',
        blank: 'title_and_content',
      };

      const usedIndices = new Set();

      parsedResponse.slides.forEach((slide, idx) => {
        if (!slide.useImage || slide.imageIndex === undefined) return;

        const index = slide.imageIndex;
        const title = (slide.title || `Slide ${idx + 1}`).toLowerCase();

        // Sources and Questions slides must never receive images
        const isSourcesOrQuestions = title.includes('source') || title.includes('reference') || title.includes('bibliograph')
          || title.includes('question') || title === 'q&a' || title === 'qa';
        if (!exactOutline && isSourcesOrQuestions) {
          slide.useImage = false;
          delete slide.imageIndex;
          return;
        }

        if (index < 0 || index >= actualUserImageCount) {
          console.log(`\x1b[33m[Images] ⚠️  Invalid imageIndex ${index} for slide "${title}" (only ${actualUserImageCount} image${actualUserImageCount > 1 ? 's' : ''} provided) - clearing\x1b[0m`);
          slide.useImage = false;
          delete slide.imageIndex;
        } else if (!exactOutline && usedIndices.has(index)) {
          console.log(`\x1b[33m[Images] ⚠️  Duplicate use of user image index ${index} on slide "${title}" - clearing to avoid repetition\x1b[0m`);
          slide.useImage = false;
          delete slide.imageIndex;
          if (imageLayouts.includes(slide.layout)) {
            slide.layout = imageLayoutsMap[slide.layout] || 'title_and_content';
          }
        } else {
          usedIndices.add(index);
        }
      });
    }

    // ── Preserve requested slide counts; only apply lightweight defaults otherwise ─────
    const IMAGE_LAYOUTS = new Set(['picture_with_caption', '1_picture_with_caption', 'picture_with_caption_reverse', '1_picture_with_caption_reverse', 'blank']);
    const CAPTION_BODY_IMAGE_LAYOUTS = new Set(['content_with_caption', '1_content_with_caption']);
    const BACKGROUND_IMAGE_LAYOUTS = new Set(['section_header']);

    const layoutFamily = (layout) => {
      if (typeof layout !== 'string') return '';
      return layout.startsWith('1_') ? layout.slice(2) : layout;
    };

    // Keep generated structure unchanged whenever the user specified a slide count.
    if (!expectedSlideCount && parsedResponse.slides && Array.isArray(parsedResponse.slides)) {
      parsedResponse.slides = enforceTitleSlideSubtitle(parsedResponse.slides);
      parsedResponse.slides = enforceQuoteSlideContent(parsedResponse.slides);
    }
    
    // Fetch images from Pexels for slides with imageSearch keywords
    if (process.env.PEXELS_API_KEY) {
      // Layouts that REQUIRE images (not just support them)
      const imageLayouts = ['picture_with_caption', '1_picture_with_caption', 'picture_with_caption_reverse', '1_picture_with_caption_reverse', 'blank'];
      const captionBodyImageLayouts = ['content_with_caption', '1_content_with_caption'];
      const backgroundImageLayouts = ['section_header'];

      // ── Embed user-uploaded images into slide.imageData ─────────────────────
      if (actualUserImageCount > 0) {
        // Embed only images explicitly selected for a slide by the model.
        parsedResponse.slides.forEach((slide, idx) => {
          if (!slide.useImage || slide.imageIndex === undefined) return;
          const index = slide.imageIndex;
          if (index >= 0 && index < actualUserImageCount) {
            slide.imageData = images[index];
            console.log(`\x1b[36m[Images] 📎 Embedded user image ${index} → slide ${idx + 1} ("${slide.title}")\x1b[0m`);
          }
        });

      }

      // Count user-uploaded images embedded into slides (for logging)
      const slidesWithUserImages = actualUserImageCount > 0
        ? parsedResponse.slides.filter(s => s.useImage && s.imageData).length
        : 0;
      if (slidesWithUserImages > 0) {
        console.log(`\x1b[36m[Images] 📁 Using ${slidesWithUserImages} user-uploaded image${slidesWithUserImages > 1 ? 's' : ''} (priority)\x1b[0m`);
      }

      // Auto-generate imageSearch for slides that need images but don't have keywords or user images
      const presentationTitle = parsedResponse.slides[0]?.title || '';
      let autoGeneratedCount = 0;
      
      parsedResponse.slides.forEach((slide) => {
        // Check if slide needs images but lacks proper imageSearch (empty string or missing)
        const needsStockImage = imageLayouts.includes(slide.layout)
          || (captionBodyImageLayouts.includes(slide.layout) && slide.bodyUseImage === true);

        const needsAutoGen = needsStockImage
          && !slide.useImage
          && (!slide.imageSearch || slide.imageSearch.trim() === '');
        
        if (!exactOutline && needsAutoGen) {
          // Generate imageSearch from presentation title + slide title
          const fallbackSearch = [presentationTitle, slide.title, Array.isArray(slide.content) ? slide.content[0] : '']
            .filter(Boolean)
            .join(' ')
            .substring(0, 200); // Limit length
          
          slide.imageSearch = fallbackSearch;
          autoGeneratedCount++;
          console.log(`  - Slide "${slide.title}" (${slide.layout}) → auto-generated: "${fallbackSearch}"`);
        }
      });
      
      if (autoGeneratedCount > 0) {
        console.log(`\x1b[33m[Images] ⚠️  AI forgot imageSearch for ${autoGeneratedCount} slide(s) - auto-generated from titles\x1b[0m`);
      }
      
      // Track used photo IDs to prevent duplicates
      const usedPhotoIds = new Set();
      
      // Find slides that need images (exclude those with user images) - single pass
      const slidesNeedingImages = [];
      parsedResponse.slides.forEach((slide, index) => {
        const needsStockImage = imageLayouts.includes(slide.layout)
          || (captionBodyImageLayouts.includes(slide.layout) && slide.bodyUseImage === true)
          || (backgroundImageLayouts.includes(slide.layout) && slide.backgroundImage === true);

        if (!slide.useImage && needsStockImage && slide.imageSearch && !slide.imageData) {
          slidesNeedingImages.push({ slide, index });
        }
      });
      
      if (slidesNeedingImages.length > 0) {
        // Group slides by search query to avoid duplicate API calls
        const queryGroups = {};
        slidesNeedingImages.forEach(({ slide, index }) => {
          const query = slide.imageSearch.toLowerCase().trim();
          if (!queryGroups[query]) {
            queryGroups[query] = [];
          }
          queryGroups[query].push({ slide, index });
        });
        
        const uniqueQueries = Object.keys(queryGroups);

        // Fetch images for unique queries in parallel
        const queryPromises = uniqueQueries.map(async (query) => {
          const slidesForQuery = queryGroups[query];
          const fetchedImages = [];
          
          try {
            // Fetch as many unique images as needed for this query
            for (let i = 0; i < slidesForQuery.length; i++) {
              const imageData = await searchImage(query, usedPhotoIds, { 
                orientation: 'landscape', 
                size: 'large' 
              });

              if (!imageData) break;

              // Download and convert to base64
              const base64Image = await downloadImageAsBase64(imageData.url);
              if (!base64Image) continue;

              // Mark this photo as used
              if (imageData.photoId) {
                usedPhotoIds.add(imageData.photoId);
              }

              fetchedImages.push({
                imageData: base64Image,
                credit: imageData.credit,
                creditUrl: imageData.creditUrl,
                searchQuery: imageData.searchQuery || query
              });
            }
          } catch (error) {
            console.error(`\x1b[31m[Images] ✗ Failed to fetch images for query "${query}": ${error.message}\x1b[0m`);
          }

          return { query, slidesForQuery, fetchedImages };
        });

        // Wait for all queries to complete
        const queryResults = await Promise.all(queryPromises);
        
        // Assign fetched images to slides
        let successCount = 0;
        queryResults.forEach(({ slidesForQuery, fetchedImages }) => {
          slidesForQuery.forEach(({ slide, index }, i) => {
            if (fetchedImages[i]) {
              const isCaptionBodyImage = captionBodyImageLayouts.includes(slide.layout) && slide.bodyUseImage === true;
              parsedResponse.slides[index] = {
                ...slide,
                ...(isCaptionBodyImage ? {} : { useImage: true }),
                imageData: fetchedImages[i].imageData,
                imageCredit: fetchedImages[i].credit,
                imageCreditUrl: fetchedImages[i].creditUrl,
                imageSearchUsed: fetchedImages[i].searchQuery
              };
              successCount++;
            }
          });
        });

        if (successCount > 0) {
          console.log(`\x1b[32m[Images] ✓ Added ${successCount} unique stock photo${successCount > 1 ? 's' : ''} (no duplicates)\x1b[0m`);
          // Log per-slide image assignments
          queryResults.forEach(({ query, slidesForQuery, fetchedImages }) => {
            slidesForQuery.forEach(({ slide, index }, i) => {
              if (fetchedImages[i]) {
                const credit = fetchedImages[i].credit || 'unknown';
                console.log(`\x1b[36m[Images]   Slide ${index + 1} (${slide.layout}): "${query}" → ${credit}\x1b[0m`);
              } else {
                console.log(`\x1b[33m[Images]   Slide ${index + 1} (${slide.layout}): "${query}" → ✗ no image found\x1b[0m`);
              }
            });
          });
        } else {
          console.log(`\x1b[33m[Images] ⚠️  No photos added (all ${slidesNeedingImages.length} requests failed)\x1b[0m`);
        }
      } else {
        // No slides needed images after auto-generation/user images
        console.log(`\x1b[36m[Images] ℹ️  No stock photos needed (slides use user images or text-only layouts)\x1b[0m`);
      }
      
      // Final safeguard: Detect and remove any duplicate imageData across all slides
      const seenImageData = new Map(); // imageData -> first slide index
      const duplicatesRemoved = [];
      
      parsedResponse.slides.forEach((slide, index) => {
        if (!slide || !slide.imageData) return;
        
        // Use a combination of start + middle + end + length for a more reliable hash
        // (first 100 chars are identical for all JPEGs due to shared JPEG header)
        const data = slide.imageData;
        const len = data.length;
        const imageHash = `${len}:${data.substring(0, 50)}:${data.substring(Math.floor(len / 2), Math.floor(len / 2) + 50)}:${data.substring(len - 50)}`;
        
        if (seenImageData.has(imageHash)) {
          const firstIndex = seenImageData.get(imageHash);
          console.log(`\x1b[33m[Images] ⚠️  Duplicate image detected on slide ${index + 1} (same as slide ${firstIndex + 1}) - removing\x1b[0m`);
          
          // Clear image data
          delete slide.imageData;
          delete slide.imageCredit;
          delete slide.imageCreditUrl;
          delete slide.imageSearchUsed;
          if (slide.useImage) slide.useImage = false;
          delete slide.imageIndex;
          
          duplicatesRemoved.push(index);
        } else {
          seenImageData.set(imageHash, index);
        }
      });
      
      if (duplicatesRemoved.length > 0) {
        console.log(`\x1b[33m[Images] ⚠️  Removed ${duplicatesRemoved.length} duplicate image(s) to ensure uniqueness\x1b[0m`);
      }
      
      // Replace image layouts with non-image alternatives if no image is available
      const imageLayoutsMap = {
        'picture_with_caption': 'title_and_content',
        '1_picture_with_caption': '1_title_and_content',
        'picture_with_caption_reverse': 'title_and_content',
        '1_picture_with_caption_reverse': '1_title_and_content',
        'blank': 'title_and_content'
      };
      
      let replacedCount = 0;
      parsedResponse.slides.forEach((slide) => {
        if (imageLayouts.includes(slide.layout) && !slide.useImage && !slide.imageData) {
          const oldLayout = slide.layout;
          slide.layout = imageLayoutsMap[oldLayout] || 'text_only';
          replacedCount++;
          
          // Remove imageSearch field since it's no longer needed
          delete slide.imageSearch;
          delete slide.imageSearchUsed;
        }
      });

      // Background images for section headers: if requested but not available, revert to text-only.
      let removedBgCount = 0;
      parsedResponse.slides.forEach((slide) => {
        if (!slide || typeof slide !== 'object') return;
        if (!backgroundImageLayouts.includes(slide.layout)) return;
        if (slide.backgroundImage !== true) return;

        if (!slide.imageData) {
          delete slide.backgroundImage;
          delete slide.imageSearch;
          delete slide.imageSearchUsed;
          delete slide.imageCredit;
          delete slide.imageCreditUrl;
          slide.useImage = false;
          removedBgCount++;
        }
      });

      if (removedBgCount > 0) {
        console.log(`\x1b[33m[Images] ⚠️  Removed background images from ${removedBgCount} section header(s) (no photo available)\x1b[0m`);
      }
    }

    // ── Slide-mix enforcement: function definitions ──────────────────────────
    // (IMAGE_LAYOUTS constants and enforcement calls are run before Pexels fetch)

    function stripAllImageFields(slide) {
      const s = { ...slide };
      s.useImage = false;
      delete s.imageIndex;
      delete s.imageData;
      delete s.imageCredit;
      delete s.imageCreditUrl;
      delete s.imageSearch;
      delete s.imageSearchUsed;
      delete s.bodyUseImage;
      delete s.backgroundImage;
      return s;
    };

    function captionBodyToBullets(content) {
      const list = Array.isArray(content) ? content : [];
      const caption = typeof list[0] === 'string' ? list[0].trim() : '';
      const body = typeof list[1] === 'string' ? list[1] : '';
      const bodyLines = body
        .split(/\n+/)
        .map(l => l.replace(/^\s*[•\-–—]\s*/u, '').trim())
        .filter(Boolean);
      const bullets = [caption, ...bodyLines].filter(Boolean);
      return bullets.length > 0 ? bullets : [''];
    };

    function isTextOnlySlide(slide) {
      if (!slide || typeof slide !== 'object') return true;
      if (slide.backgroundImage === true && BACKGROUND_IMAGE_LAYOUTS.has(slide.layout) && slide.imageData) return false;
      if (CAPTION_BODY_IMAGE_LAYOUTS.has(slide.layout) && slide.bodyUseImage === true && slide.imageData) return false;
      if (IMAGE_LAYOUTS.has(slide.layout) && slide.imageData) return false;
      // If some other layout has imageData, treat it as image (defensive)
      if (slide.imageData) return false;
      return true;
    };

    function convertImageSlideToText(slide) {
      const family = layoutFamily(slide.layout);
      const base = stripAllImageFields(slide);

      // Keep title; adapt content shape minimally.
      if (family === 'blank') {
        base.layout = 'title_only';
        base.content = [];
        return base;
      }

      if (family === 'content_with_caption') {
        base.layout = 'title_and_content';
        base.content = captionBodyToBullets(slide.content).slice(0, 6);
        return base;
      }

      base.layout = 'title_and_content';
      if (!Array.isArray(base.content)) {
        base.content = [];
      }
      return base;
    };

    function enforceMinimumTextOnlyRatio(slides, minRatio = 0.30) {
      const total = slides.length;
      if (total === 0) return slides;
      const minText = Math.ceil(total * minRatio);

      const textOnlyCount = () => slides.reduce((n, s) => n + (isTextOnlySlide(s) ? 1 : 0), 0);
      let currentText = textOnlyCount();
      if (currentText >= minText) return slides;

      // Prefer converting regular image layouts first; avoid disabling title/section backgrounds unless necessary.
      const candidates = [];
      slides.forEach((slide, idx) => {
        if (!slide || typeof slide !== 'object') return;
        if (isTextOnlySlide(slide)) return;

        const family = layoutFamily(slide.layout);
        const isBg = slide.backgroundImage === true && BACKGROUND_IMAGE_LAYOUTS.has(slide.layout);
        const isRegularImage = ['picture_with_caption', 'picture_with_caption_reverse', 'blank'].includes(family);
        const isCaptionBodyImage = family === 'content_with_caption' && slide.bodyUseImage === true;

        // Priority: regular image slides first, then caption-body image, then backgrounds.
        const priority = isRegularImage ? 0 : isCaptionBodyImage ? 1 : isBg ? 2 : 3;
        candidates.push({ idx, priority });
      });

      candidates.sort((a, b) => a.priority - b.priority || a.idx - b.idx);

      for (const { idx } of candidates) {
        if (currentText >= minText) break;
        const slide = slides[idx];
        slides[idx] = convertImageSlideToText(slide);
        currentText = textOnlyCount();
      }

      if (currentText < minText) {
        console.log(`\x1b[33m[Mix] ⚠️  Could not reach ${Math.round(minRatio * 100)}% text-only (have ${currentText}/${total})\x1b[0m`);
      } else {
        console.log(`\x1b[36m[Mix] ℹ️  Ensured ≥${Math.round(minRatio * 100)}% text-only slides (${currentText}/${total})\x1b[0m`);
      }
      return slides;
    };

    function enforceNoMoreThanTwoSameTypeInRow(slides) {
      let fixes = 0;
      const NBSP = '\u00A0';

      const toCaptionSlide = (slide) => {
        const base = stripAllImageFields(slide);
        const original = Array.isArray(slide.content) ? slide.content.map(String) : [];
        const caption = (original[0] || base.title || '').trim() || NBSP;
        const rest = original.slice(1).map(s => s.trim()).filter(Boolean);
        const body = rest.length ? rest.map(t => `• ${t}`).join('\n') : NBSP;
        base.layout = slide.layout?.startsWith('1_') ? '1_content_with_caption' : 'content_with_caption';
        base.content = [caption, body];
        return base;
      };

      for (let i = 2; i < slides.length; i++) {
        const a = slides[i - 2];
        const b = slides[i - 1];
        const c = slides[i];
        const fa = layoutFamily(a?.layout);
        const fb = layoutFamily(b?.layout);
        const fc = layoutFamily(c?.layout);
        if (!fa || !fb || !fc) continue;
        if (fa === fb && fb === fc) {
          // Break the run by switching the 3rd slide to a different family.
          if (!c || typeof c !== 'object') continue;

          if (!isTextOnlySlide(c)) {
            slides[i] = convertImageSlideToText(c);
            fixes++;
            continue;
          }

          if (fc === 'title_and_content') {
            slides[i] = toCaptionSlide(c);
            fixes++;
            continue;
          }

          // Default: convert to title_and_content (safe fallback)
          const base = stripAllImageFields(c);
          base.layout = c.layout?.startsWith('1_') ? '1_title_and_content' : 'title_and_content';
          if (!Array.isArray(base.content)) base.content = [];
          slides[i] = base;
          fixes++;
        }
      }

      if (fixes > 0) {
        console.log(`\x1b[36m[Mix] ℹ️  Broke ${fixes} run(s) of 3+ same slide type\x1b[0m`);
      }
      return slides;
    };

    function enforceNoMoreThanThreeDarkInRow(slides) {
      let fixes = 0;
      // Layouts that have light variants (1_)
      const hasLightVariant = new Set(['title_and_content', 'content_with_caption', 'picture_with_caption', 'picture_with_caption_reverse', 'two_content', 'comparison']);
      
      const isDark = (s) => s?.layout && !s.layout.startsWith('1_');
      
      // Multiple passes until no more violations
      for (let pass = 0; pass < 20; pass++) {
        let foundViolation = false;
        
        // Count consecutive dark slides at each position
        let darkCount = 0;
        for (let i = 0; i < slides.length; i++) {
          if (isDark(slides[i])) {
            darkCount++;
          } else {
            darkCount = 0;
          }
          
          // When we hit 4 consecutive dark slides, fix it
          if (darkCount >= 4) {
            // Look backwards from current position to find best slide to convert
            // Try the slide 2 positions back first (creates pattern: D, D, L, D)
            let converted = false;
            
            // Preferred: convert slide at i-1 (3rd dark in run)
            for (const offset of [1, 2, 0, 3]) {
              const target = i - offset;
              if (target < 0 || target >= slides.length) continue;
              if (!isDark(slides[target])) continue;
              
              const base = layoutFamily(slides[target].layout);
              if (hasLightVariant.has(base)) {
                slides[target] = { ...slides[target], layout: `1_${slides[target].layout}` };
                fixes++;
                converted = true;
                foundViolation = true;
                break;
              }
            }
            
            if (converted) {
              // Restart counting from current position
              darkCount = isDark(slides[i]) ? 1 : 0;
              // Recount: how many dark slides directly before i?
              let recount = 0;
              for (let j = i; j >= 0 && isDark(slides[j]); j--) {
                recount++;
              }
              darkCount = isDark(slides[i]) ? recount : 0;
            }
          }
        }
        
        if (!foundViolation) break;
      }
      
      if (fixes > 0) {
        console.log(`\x1b[36m[Mix] ℹ️  Converted ${fixes} dark slide(s) to light to prevent 4+ dark in a row\x1b[0m`);
      }
      return slides;
    };

    function enforceQuoteSlideContent(slides) {
      // Quote slides must only have [quote text, "— Author"] — no extra content
      // Also remove quote slides that appear to be fabricated (no "—" author attribution)
      // Remove quote slides with empty/meaningless quote text
      let removed = 0;
      let fixed = 0;
      const result = slides.filter((slide) => {
        if (slide?.layout !== 'quote') return true;
        const content = slide.content || [];
        // Must have exactly 2 items: quote text and author attribution
        if (content.length < 2) {
          removed++;
          return false; // Remove malformed quote slides
        }
        const quoteText = String(content[0] || '').trim();
        const author = String(content[1] || '').trim();
        
        // Quote text must not be empty and must be at least 10 chars (avoid placeholders)
        if (!quoteText || quoteText.length < 10) {
          removed++;
          return false; // Remove empty or placeholder quotes
        }
        
        // Author line must contain "—" or "-" attribution marker
        if (!author.includes('—') && !author.includes('-') && !author.includes('–')) {
          removed++;
          return false; // Remove fabricated quotes without real attribution
        }
        
        // Trim to exactly 2 items if more were given
        if (content.length > 2) {
          slide.content = [String(content[0]), String(content[1])];
          fixed++;
        }
        return true;
      });

      if (removed > 0) {
        console.log(`\x1b[36m[Validation] ℹ️  Removed ${removed} malformed/fabricated quote slide(s)\x1b[0m`);
      }
      if (fixed > 0) {
        console.log(`\x1b[36m[Validation] ℹ️  Trimmed ${fixed} quote slide(s) to 2 content items\x1b[0m`);
      }
      return result;
    };

    function enforceTitleSlideSubtitle(slides) {
      // Ensure the title slide (first slide) always has a subtitle in content[0]
      if (!slides.length) return slides;
      const first = slides[0];
      if (first.layout === 'title_slide') {
        if (!Array.isArray(first.content) || !first.content[0] || String(first.content[0]).trim() === '') {
          first.content = [`A comprehensive overview of ${first.title || 'this topic'}`];
          console.log(`\x1b[36m[Validation] ℹ️  Injected missing subtitle into title slide\x1b[0m`);
        }
      }
      return slides;
    };

    function enforceOnlyOneQuestionsAndSources(slides) {
      // Ensure there's only one Questions slide and one Sources slide (remove duplicates)
      let questionsCount = 0;
      let sourcesCount = 0;
      let fixed = 0;
      
      const slidesToRemove = new Set();
      
      for (let i = 0; i < slides.length; i++) {
        const title = slides[i]?.title?.toLowerCase() || '';
        const isQuestions = title.includes('question') || title === 'q&a' || title === 'qa';
        const isSources = title.includes('source') || title.includes('reference') || title.includes('bibliograph');
        
        if (isQuestions) {
          questionsCount++;
          if (questionsCount > 1) {
            // Keep first Questions slide, remove duplicates
            slidesToRemove.add(i);
            fixed++;
          }
        } else if (isSources) {
          sourcesCount++;
          if (sourcesCount > 1) {
            // Keep first Sources slide, remove duplicates
            slidesToRemove.add(i);
            fixed++;
          }
        }
      }
      
      // Remove duplicate slides (iterate backwards to maintain indices)
      for (let i = slides.length - 1; i >= 0; i--) {
        if (slidesToRemove.has(i)) {
          slides.splice(i, 1);
        }
      }
      
      if (fixed > 0) {
        console.log(`\x1b[36m[Validation] ℹ️  Removed ${fixed} duplicate Questions/Sources slide(s) - keeping only 1 of each\x1b[0m`);
      }
      return slides;
    };

    function enforceQuestionsAndSourcesLayouts(slides) {
      // Ensure Questions is title_only and Sources is title_and_content
      // Also avoid content_with_caption on purple/red templates (incomplete mappings)
      let fixes = 0;
      let imagesRemoved = 0;
      
      for (let i = 0; i < slides.length; i++) {
        const slide = slides[i];
        const title = slide?.title?.toLowerCase() || '';
        
        // Force Questions to be title_only
        if (title.includes('question') || title === 'q&a' || title === 'qa') {
          if (slide.layout !== 'title_only') {
            slide.layout = 'title_only';
            slide.content = [];
            fixes++;
          }
          // Always remove ALL image fields from Questions slide
          if (slide.imageSearch || slide.useImage || slide.imageIndex !== undefined || slide.imageData) {
            imagesRemoved++;
          }
          slide.useImage = false;
          delete slide.imageIndex;
          delete slide.imageSearch;
          delete slide.imageSearchUsed;
          delete slide.imageData;
          delete slide.imageCredit;
          delete slide.imageCreditUrl;
          delete slide.bodyUseImage;
          delete slide.backgroundImage;
        }
        // Force Sources to be title_and_content (standard dark version, not 1_ light version)
        else if (title.includes('source') || title.includes('reference') || title.includes('bibliograph')) {
          const needsLayoutFix = slide.layout !== 'title_and_content';
          if (needsLayoutFix) {
            slide.layout = 'title_and_content';
            // Preserve existing content if it's an array, otherwise initialize empty
            if (!Array.isArray(slide.content)) slide.content = [];
            fixes++;
          }
          // Always remove ALL image fields from Sources slide (regardless of layout change)
          if (slide.imageSearch || slide.useImage || slide.imageIndex !== undefined || slide.imageData) {
            imagesRemoved++;
          }
          slide.useImage = false;
          delete slide.imageIndex;
          delete slide.imageSearch;
          delete slide.imageSearchUsed;
          delete slide.imageData;
          delete slide.imageCredit;
          delete slide.imageCreditUrl;
          delete slide.bodyUseImage;
          delete slide.backgroundImage;
        }
      }
      
      if (fixes > 0) {
        console.log(`\x1b[36m[Validation] ℹ️  Fixed ${fixes} slide layout(s) for Questions/Sources\x1b[0m`);
      }
      if (imagesRemoved > 0) {
        console.log(`\x1b[36m[Validation] ℹ️  Removed images from ${imagesRemoved} Questions/Sources slide(s)\x1b[0m`);
      }
      return slides;
    };

    function enforceBigNumberAndQuotePresence(slides) {
      // Ensure at least 1 big_number and 1 quote layout exists for diversity
      // Skip if presentation is very short (< 6 slides)
      if (slides.length < 6) return slides;
      
      let hasBigNumber = false;
      let hasQuote = false;
      
      for (const slide of slides) {
        if (slide.layout === 'big_number') hasBigNumber = true;
        if (slide.layout === 'quote') hasQuote = true;
      }
      
      // If missing big_number or quote, try to convert some title_and_content slides
      // (pick ones that aren't Questions/Sources and aren't too short)
      let converted = 0;
      
      if (!hasBigNumber) {
        // Find a title_and_content slide with numbered content and convert to big_number
        for (let i = slides.length - 2; i > 0; i--) { // avoid Questions/Sources
          const slide = slides[i];
          if (slide.layout === 'title_and_content' || slide.layout === '1_title_and_content') {
            // Skip slides that are conceptually wrong as big_number (summary, conclusion, intro, etc.)
            const titleLower = (slide.title || '').toLowerCase();
            const isConclusionSlide = titleLower.includes('summary') || titleLower.includes('conclusion')
              || titleLower.includes('conclusion') || titleLower.includes('overview')
              || titleLower.includes('introduction') || titleLower.includes('agenda')
              || titleLower.includes('takeaway') || titleLower.includes('recap');
            if (isConclusionSlide) continue;
            const content = slide.content || [];
            if (content.length === 0) continue;

            // Find which content item contains the number
            let numberIdx = content.findIndex(c => DIVERSITY_NUMBER_RE.test(String(c)));
            if (numberIdx === -1) continue;

            const numberItem = String(content[numberIdx]);
            const numberMatch = numberItem.match(DIVERSITY_EXTRACT_NUMBER_RE);
            if (!numberMatch) continue;

            // Only use this as big_number if the extracted number is <= 5 chars
            const extractedNumber = numberMatch[0];
            if (extractedNumber.length > 5) continue;

            slide.layout = 'big_number';
            // big_number format: [label, number, description]
            if (content.length >= 3 && numberIdx === 1) {
              // Content is already in [label, number, description] form — keep as-is
              slide.content = content.slice(0, 3).map(String);
            } else {
              // Restructure: label before number, number, rest as description
              const label = content.slice(0, numberIdx).join(' ') || slide.title;
              const description = content.slice(numberIdx + 1).join(' ').slice(0, 60).trim();
              slide.content = [label, extractedNumber, description];
            }
            console.log(`[AI] 🔄 Injected big_number slide from title_and_content #${i + 1} ("${slide.title}"): [${slide.content[0]}, ${slide.content[1]}, ${slide.content[2]}]`);
            converted++;
            hasBigNumber = true;
            break;
          }
        }
      }
      
      if (!hasQuote) {
        // Only inject a quote if there's a clear attributed statement in the content
        // (do not fabricate — skip silently)
      }
      
      if (converted > 0) {
        console.log(`\x1b[36m[Mix] ℹ️  Injected ${converted} big_number/quote slide(s) for visual diversity\x1b[0m`);
      }
      return slides;
    };

    function enforceMinimumImageRatio(slides) {
      const total = slides.length;
      if (total === 0) return slides;

      const IMAGE_SLIDE_LAYOUTS = new Set([
        'picture_with_caption', '1_picture_with_caption',
        'picture_with_caption_reverse', '1_picture_with_caption_reverse',
        'blank',
      ]);

      const isImageSlide = (s) => {
        if (!s) return false;
        if (IMAGE_SLIDE_LAYOUTS.has(s.layout)) return true;
        if (s.backgroundImage === true && BACKGROUND_IMAGE_LAYOUTS.has(s.layout)) return true;
        return false;
      };

      const countImages = () => slides.filter(isImageSlide).length;

      const minImages = Math.max(5, Math.ceil(total * 0.50));
      let current = countImages();
      if (current >= minImages) return slides;

      // Convert eligible text-only title_and_content / 1_title_and_content slides to picture_with_caption
      // Pick slides that are not Questions/Sources, not the title slide, not big_number/quote
      const skipLayouts = new Set(['title_slide', 'title_only', 'big_number', 'quote', 'section_header', '1_section_header', 'two_content', '1_two_content', 'comparison', '1_comparison']);
      let converted = 0;

      for (let i = 1; i < slides.length - 2 && current < minImages; i++) {
        const slide = slides[i];
        if (!slide) continue;
        if (isImageSlide(slide)) continue;
        if (skipLayouts.has(slide.layout)) continue;

        const title = slide.title?.toLowerCase() || '';
        if (title.includes('question') || title.includes('source') || title.includes('reference')) continue;

        // Convert to picture_with_caption with imageSearch derived from title
        const isLight = slide.layout?.startsWith('1_');
        slide.layout = isLight ? '1_picture_with_caption' : 'picture_with_caption';
        if (!slide.imageSearch) {
          // Generate search keyword from slide title
          slide.imageSearch = (slide.title || 'business professional').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
        }
        converted++;
        current = countImages();
      }

      if (converted > 0) {
        console.log(`\x1b[36m[Mix] ℹ️  Converted ${converted} text slide(s) to image layouts — now ${current}/${total} image slides\x1b[0m`);
      } else if (current < minImages) {
        console.log(`\x1b[33m[Mix] ⚠️  Could not reach min image ratio — have ${current}/${total} image slides (target: ${minImages})\x1b[0m`);
      }
      return slides;
    };

    // Convert short content_with_caption slides to title_and_content
    function convertShortCaptionSlides(slides) {
      let conversions = 0;
      for (let i = 0; i < slides.length; i++) {
        const slide = slides[i];
        if (!slide) continue;
        
        const isCaption = slide.layout === 'content_with_caption' || slide.layout === '1_content_with_caption';
        if (!isCaption) continue;
        
        const content = slide.content || [];
        if (content.length !== 2) continue;
        
        const caption = String(content[0] || '');
        const body = String(content[1] || '');
        const combined = caption + body;
        
        // If combined text is short (< 120 chars), convert to title_and_content
        if (combined.length < 120) {
          const isLight = slide.layout.startsWith('1_');
          
          // Split body into bullet points if it contains line breaks or bullets
          let bulletPoints = [];
          if (body.includes('\n') || body.includes('•')) {
            bulletPoints = body
              .split(/\n+/)
              .map(line => line.trim().replace(/^[•\-\*]\s*/, ''))
              .filter(line => line.length > 0);
          } else {
            bulletPoints = [body];
          }
          
          // Add caption as first bullet if it's substantial
          if (caption.length > 5) {
            bulletPoints.unshift(caption);
          }
          
          slides[i] = {
            ...slide,
            layout: isLight ? '1_title_and_content' : 'title_and_content',
            content: bulletPoints,
          };
          
          // Remove bodyUseImage if it exists (not applicable to title_and_content)
          delete slides[i].bodyUseImage;
          
          conversions++;
        }
      }
      if (conversions > 0) {
        console.log(`\x1b[36m[Mix] ℹ️  Converted ${conversions} short caption slide(s) to title_and_content\x1b[0m`);
      }
      return slides;
    };

    // Promote text-only slides with very short content to image layouts
    function promoteShortTextSlides(slides) {
      const MIN_CONTENT_LENGTH = 120;
      const skipLayouts = new Set(['title_slide', 'title_only', 'big_number', 'quote', 'section_header', '1_section_header', 'blank']);
      const imageLayoutFamilies = new Set(['picture_with_caption', 'picture_with_caption_reverse', 'blank']);
      let promoted = 0;

      for (let i = 0; i < slides.length; i++) {
        const slide = slides[i];
        if (!slide) continue;
        if (skipLayouts.has(slide.layout)) continue;
        const family = layoutFamily(slide.layout);
        if (imageLayoutFamilies.has(family)) continue; // already an image layout
        if (family === 'content_with_caption') continue; // handled by convertShortCaptionSlides

        const title = slide.title?.toLowerCase() || '';
        if (title.includes('question') || title.includes('source') || title.includes('reference')) continue;

        const contentText = Array.isArray(slide.content) ? slide.content.join(' ') : '';
        const totalLength = (slide.title || '').length + contentText.length;

        if (totalLength < MIN_CONTENT_LENGTH) {
          const isLight = slide.layout?.startsWith('1_');
          slide.layout = isLight ? '1_picture_with_caption' : 'picture_with_caption';
          if (!slide.imageSearch) {
            slide.imageSearch = (slide.title || 'business professional')
              .toLowerCase()
              .replace(/[^a-z0-9 ]/g, '')
              .trim();
          }
          promoted++;
          console.log(`\x1b[36m[Mix]   Promoted "${slide.title}" (${totalLength} chars) → picture_with_caption\x1b[0m`);
        }
      }

      if (promoted > 0) {
        console.log(`\x1b[36m[Mix] ℹ️  Promoted ${promoted} short text slide(s) to image layouts (< ${MIN_CONTENT_LENGTH} chars)\x1b[0m`);
      }
      return slides;
    };

    // Alternate image layouts across 3 families so no two consecutive slides use the same type.
    // Rotation order: picture_with_caption → picture_with_caption_reverse → content_with_caption
    // Light (1_) prefix is preserved per slide.
    function enforceImageLayoutAlternation(slides) {
      const FAMILIES = [
        'picture_with_caption',
        'picture_with_caption_reverse',
        'content_with_caption',
      ];
      const NBSP = '\u00A0';

      let imageIdx = 0;
      let fixed = 0;

      for (let i = 0; i < slides.length; i++) {
        const slide = slides[i];
        if (!slide) continue;
        const family = layoutFamily(slide.layout);
        if (!FAMILIES.includes(family)) continue;

        const isLight = slide.layout.startsWith('1_');
        const targetFamily = FAMILIES[imageIdx % FAMILIES.length];
        const targetLayout = isLight ? `1_${targetFamily}` : targetFamily;

        if (slide.layout !== targetLayout) {
          slide.layout = targetLayout;
          fixed++;

          // When converting TO content_with_caption: ensure bodyUseImage and correct content shape
          if (targetFamily === 'content_with_caption') {
            slide.bodyUseImage = true;
            // content_with_caption expects [caption, body]; use title as caption if needed
            if (!Array.isArray(slide.content) || slide.content.length === 0) {
              slide.content = [slide.title || NBSP, NBSP];
            } else if (slide.content.length === 1) {
              slide.content = [slide.content[0] || NBSP, NBSP];
            }
          }

          // When converting FROM content_with_caption to a picture layout: clear bodyUseImage
          if (family === 'content_with_caption' && targetFamily !== 'content_with_caption') {
            delete slide.bodyUseImage;
            // Flatten content back to a bullet list (drop caption/body structure)
            if (Array.isArray(slide.content) && slide.content.length >= 2) {
              const caption = String(slide.content[0] || '').trim();
              const body = String(slide.content[1] || '').trim();
              slide.content = [caption, body].filter(Boolean);
            }
          }
        }
        imageIdx++;
      }

      if (fixed > 0) {
        console.log(`\x1b[36m[Mix] ℹ️  Alternated ${fixed} image slide(s) across picture_with_caption / picture_with_caption_reverse / content_with_caption families\x1b[0m`);
      }
      return slides;
    };

    presentationData.slideCount = parsedResponse.slides?.length || 0;
    
    // Generate filename from first slide title
    let filename = 'presentation.pptx';
    let filenameEncoded = 'presentation.pptx';
    if (parsedResponse.slides && parsedResponse.slides.length > 0) {
      const firstSlideTitle = parsedResponse.slides[0]?.title || '';
      if (firstSlideTitle) {
        // Sanitize: remove or replace problematic chars, limit length
        const sanitized = firstSlideTitle
          .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')  // Remove filesystem-invalid chars
          .replace(/\s+/g, '_')                    // Replace spaces with underscores
          .replace(/_{2,}/g, '_')                  // Collapse multiple underscores
          .trim()
          .substring(0, 100);                      // Max 100 chars
        
        if (sanitized && sanitized.length > 0) {
          // ASCII-safe filename for Content-Disposition "filename=" (replace non-ASCII with '_')
          const asciiSafe = sanitized.replace(/[^\x00-\x7F]/g, '_').replace(/_{2,}/g, '_');
          filename = asciiSafe ? `${asciiSafe}.pptx` : 'presentation.pptx';
          
          // RFC 5987 encoding for international characters (full Unicode support)
          filenameEncoded = encodeURIComponent(sanitized).replace(/['()]/g, escape).replace(/\*/g, '%2A') + '.pptx';
          console.log(`[Filename] Generated: "${filename}" from title: "${firstSlideTitle.substring(0, 50)}..."`);
        } else {
          console.log(`[Filename] ⚠️  Title sanitized to empty string from: "${firstSlideTitle.substring(0, 50)}..." - using default`);
        }
      } else {
        console.log(`[Filename] ⚠️  First slide has no title - using default filename`);
      }
    }
    presentationData.filename = filename;
    presentationData.filenameEncoded = filenameEncoded;
    
    // Success logging
    const inputDetails = [];
    if (presentationData.textPreview) inputDetails.push(`Text: "${presentationData.textPreview}"`);
    if (presentationData.fileName) inputDetails.push(`Doc: ${presentationData.fileName}`);
    if (presentationData.imageNames) {
      // imageNames is already a joined string, not an array
      inputDetails.push(`Images: ${presentationData.imageNames}`);
    }
    
    console.log(`\x1b[32m✅ SUCCESS\x1b[0m | User: ${installationId || 'untracked'} | Model: ${usedModel} | Slides: ${presentationData.slideCount} | Input: ${presentationData.types.join('+')}`);
    
    // Track success statistics (exclude developer installations)
    await trackPresentationStats('success', installationId);
    
    // ── Generate PPTX via Python subprocess ──────────
    const templateId  = req.body.templateId && typeof req.body.templateId === 'string'
      ? sanitizeString(req.body.templateId, 100)
      : 'presentation_generator_v1';

    const isKnownTemplate = AVAILABLE_TEMPLATES.some(t => t.id === templateId);
    if (!isKnownTemplate) {
      return res.status(400).json({ error: `Unknown templateId: "${templateId}"` });
    }

    const pythonPayload = {
      templateId,
      slides: parsedResponse.slides
    };

    const t0 = Date.now();

    let pptxBuffer;
    try {
      pptxBuffer = await generatePptxFromTemplate(pythonPayload);
    } catch (pyErr) {
      console.error('[Template] ❌ Python subprocess failed:', pyErr.message);
      if (res.headersSent) return;
      return res.status(500).json({ error: 'Template generation failed', message: pyErr.message });
    }

    const elapsed = Date.now() - t0;
    console.log(`[Template] ✅ PPTX generated in ${elapsed}ms, size=${pptxBuffer.length} bytes`);

    if (res.headersSent) return;

    // Count the generation only now, so failed attempts never use up the user's limit.
    if (shouldTrack) {
      installationCheck = await trackAndIncrementUser(installationId, presentationData, true, usesExtra);
    }

    // ── File is ready ─────────────────────────────────────────────────────
    // From here on the presentation has been generated successfully. Any
    // failure in setting headers, saving to MongoDB, etc. must NOT prevent the
    // user from receiving their file, so everything below is best-effort.
    try {
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');

      // Use both ASCII filename and RFC 5987 filename* for better compatibility
      const asciiFilename = presentationData.filename || 'presentation.pptx';
      const encodedFilename = presentationData.filenameEncoded || 'presentation.pptx';
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${asciiFilename}"; filename*=UTF-8''${encodedFilename}`
      );
      if (shouldTrack) {
        res.setHeader('X-Hourly-Left',  String(installationCheck.hourlyLeft));
        res.setHeader('X-Monthly-Left', String(installationCheck.monthlyLeft));
      }

      // Save presentation metadata to MongoDB (best-effort)
      if (presentationsCollection) {
        try {
          // Build attached files list from document + image names
          const attachedFiles = [];
          if (fileName) attachedFiles.push({ name: fileName });
          if (Array.isArray(imageNames)) {
            imageNames.forEach(name => attachedFiles.push({ name }));
          }

          const record = {
            fileName: sanitizeString(presentationData.filename || asciiFilename, 500),
            themeId: sanitizeString(templateId, 50),
            slideCount: presentationData.slideCount || 0,
            installationId: installationId || 'anonymous',
            fileSize: pptxBuffer.length,
            inputText: text ? sanitizeString(text, 1000) : undefined,
            attachedFiles: attachedFiles.length > 0 ? attachedFiles : undefined,
            createdAt: new Date(),
          };
          const insertResult = await presentationsCollection.insertOne(record);
          res.setHeader('X-Presentation-Id', String(insertResult.insertedId));
          console.log(`[Presentations] Saved: ${record.fileName} (${record.fileSize} bytes)`);
        } catch (saveErr) {
          console.error('[Presentations] Failed to save:', saveErr.message);
        }
      }
    } catch (postErr) {
      // Header-setting or other post-generation work failed — log and still
      // deliver the file the user already paid (a quota slot) for.
      console.error('[Generate] Post-generation step failed, sending file anyway:', postErr.message);
    }

    return res.status(200).send(pptxBuffer);

  } catch (error) {
    console.error(`\x1b[31m❌ FAILED\x1b[0m | User: ${installationId || 'untracked'} | Error: ${error.message}`);
    if (error.code === 'MODEL_NON_JSON') {
      console.error(`[AI] Non-JSON model reply: ${error.preview}`);
    }
    
    // Track failure statistics (exclude developer installations)
    await trackPresentationStats('failure', installationId);
    
    if (res.headersSent) {
      console.warn('[Warning] Response already sent (likely timeout), skipping error response');
      return;
    }

    if (error.message?.includes('API key')) {
      return res.status(500).json({ error: 'Server configuration error', message: 'Please contact support' });
    }

    if (error.code === 'MODEL_NON_JSON') {
      return res.status(502).json({
        error: 'The AI could not turn this content into a presentation. Try rephrasing or changing the input.',
      });
    }

    return res.status(500).json({
      error: 'Failed to generate presentation',
      message: sanitizeErrorMessage(error),
    });
  }
});

// ─── Template generation helpers ─────────────────────────────────────────────

/**
 * Call ppt-templates/generate.py as a subprocess.
 * Passes the payload as JSON on stdin, reads binary .pptx from stdout.
 * @param {object} payload  - { templateId, slides[] }
 * @returns {Promise<Buffer>} - raw .pptx bytes
 */
function generatePptxFromTemplate(payload) {
  return new Promise((resolve, reject) => {
    const input = JSON.stringify(payload);
    const timeoutHandle = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error('Python subprocess timed out after 30s'));
    }, PYTHON_GENERATE_TIMEOUT_MS);

    const child = spawn(PYTHON_BIN, [PYTHON_GENERATE_SCRIPT]);

    const chunks = [];
    let stderr = '';

    child.stdout.on('data', (chunk) => chunks.push(chunk));
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });

    child.on('close', (code) => {
      clearTimeout(timeoutHandle);
      if (stderr) {
        console.log('[Python]', stderr.trim());
      }
      if (code !== 0) {
        return reject(new Error(`Python subprocess failed (exit ${code}): ${stderr}`));
      }
      resolve(Buffer.concat(chunks));
    });

    child.on('error', (err) => {
      clearTimeout(timeoutHandle);
      reject(new Error(`Python subprocess error: ${err.message}`));
    });

    // Prevent EPIPE crash if child exits before we finish writing
    child.stdin.on('error', () => {});
    child.stdin.write(input);
    child.stdin.end();
  });
}

// GET /api/templates — returns the list of available templates
app.get('/api/templates', (req, res) => {
  return res.status(200).json({ templates: AVAILABLE_TEMPLATES });
});

// ─── User behaviour analytics ────────────────────────────────────────────────

// Dedicated forms
const UNINSTALL_FEEDBACK_URL = process.env.UNINSTALL_FEEDBACK_URL || 'https://forms.gle/aCfo48TFPcuQ2KXA7';
const FEEDBACK_FORM_URL = process.env.FEEDBACK_FORM_URL || 'https://forms.gle/ujT2zx8TPPmKqBo26';

// Records a single behaviour event. Best-effort: never throws to the caller.
async function recordUserEvent(installationId, event, metadata = {}) {
  if (!eventsCollection) return;
  if (!validateInstallationId(installationId)) return;
  if (!ALLOWED_EVENTS.has(event)) return;

  const safeMeta = sanitizeEventMetadata(metadata);

  const createdAt = new Date();

  try {
    await eventsCollection.insertOne({
      installationId,
      event,
      metadata: safeMeta,
      createdAt,
    });

    // Persist monthly unique install/uninstall markers for 6-month history.
    if (
      installMonthlyCollection &&
      (event === 'installed' || event === 'uninstalled')
    ) {
      const year = createdAt.getUTCFullYear();
      const month = createdAt.getUTCMonth();
      const monthStart = new Date(Date.UTC(year, month, 1));
      const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;

      // Keep each monthly marker for six full months plus the current month.
      const expiresAt = new Date(Date.UTC(year, month + 7, 1));

      await installMonthlyCollection.updateOne(
        { monthKey, event, installationId },
        {
          $setOnInsert: {
            monthKey,
            monthStart,
            event,
            installationId,
            createdAt,
            expiresAt,
          },
        },
        { upsert: true }
      );
    }
  } catch (err) {
    console.warn('[Events] Failed to record event:', err.message);
  }
}

// POST /api/events — extension reports a user behaviour event
app.post('/api/events', async (req, res) => {
  try {
    const installationId = req.headers['x-installation-id'];
    const { event, metadata } = req.body || {};

    if (!validateInstallationId(installationId)) {
      return res.status(400).json({ error: 'Invalid installation id' });
    }
    if (!event || typeof event !== 'string' || !ALLOWED_EVENTS.has(event)) {
      return res.status(400).json({ error: 'Invalid event' });
    }

    await recordUserEvent(installationId, event, metadata);
    return res.status(202).json({ success: true });
  } catch (error) {
    console.error('[Events] Error:', error.message);
    return res.status(500).json({ error: 'Failed to record event' });
  }
});

// GET /api/uninstall — Chrome opens this when the extension is removed.
// Records the uninstall moment, then redirects the user to the feedback form.
app.get('/api/uninstall', async (req, res) => {
  try {
    const installationId = req.query.id;
    if (validateInstallationId(installationId)) {
      await recordUserEvent(installationId, 'uninstalled', {});
    }
  } catch (error) {
    console.error('[Uninstall] Error:', error.message);
  }
  return res.redirect(302, UNINSTALL_FEEDBACK_URL);
});

// GET /api/feedback-form — dedicated feedback form redirect.
app.get('/api/feedback-form', (_req, res) => {
  return res.redirect(302, FEEDBACK_FORM_URL);
});

app.listen(PORT, () => {
  console.log(`Preza Backend running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`API endpoint: http://localhost:${PORT}/api/generate`);
});
