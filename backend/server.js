import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';
import { getSystemPrompt, getUserPrompt } from './prompts.js';
import { MongoClient } from 'mongodb';
import { searchImage, downloadImageAsBase64 } from './imageService.js';
import { execFile } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

// Monetize placeholders (set real values later)
const MONETIZE_ENABLED = process.env.MONETIZE_ENABLED === 'true';
const MONETIZE_PROJECT_PUBLIC_KEY = process.env.MONETIZE_PROJECT_PUBLIC_KEY || '';
const MONETIZE_PAYWALL_ID = process.env.MONETIZE_PAYWALL_ID || '';
const MONETIZE_PAID_OFFER_ID = process.env.MONETIZE_PAID_OFFER_ID || '';
const MONETIZE_WEBHOOK_SECRET = process.env.MONETIZE_WEBHOOK_SECRET || '';

// Validate required environment variables
const requiredEnvVars = ['GEMINI_API_KEY'];
const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);

if (missingEnvVars.length > 0) {
  console.error('❌ Missing required environment variables:', missingEnvVars.join(', '));
  console.error('Please set these variables in your .env file');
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

// Secure MongoDB connection options
// Explicit TLS configuration for mongodb+srv://
const mongoOptions = {
  maxPoolSize: 10,
  minPoolSize: 2,
  maxIdleTimeMS: 30000,
  serverSelectionTimeoutMS: 10000, // Increased timeout
  socketTimeoutMS: 45000,
  retryWrites: true,
  retryReads: true,
  // Explicit TLS/SSL settings for production
  tls: true,
  tlsAllowInvalidCertificates: false,
  tlsAllowInvalidHostnames: false,
};

const mongoClient = process.env.MONGODB_URI ? new MongoClient(process.env.MONGODB_URI, mongoOptions) : null;
let usersCollection;
let statsCollection;
let presentationsCollection;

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

// Security headers - properly configured
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https://generativelanguage.googleapis.com", "https://api.openai.com"],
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

// Initialize OpenAI for content moderation (only if key is configured)
const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

// Middleware
const allowedOrigins = [
  'http://localhost',
  'http://localhost:5173',
  'http://localhost:3000',
  'https://preza.onrender.com',
  'https://preza-frontend.onrender.com',
  'chrome-extension://jknpnodnikhjihaejobkgmnfnghejeik'
];

// Whitelist specific Chrome extension IDs only
const ALLOWED_EXTENSION_IDS = [
  'jknpnodnikhjihaejobkgmnfnghejeik', // Published extension
  'ippjkcojdbaanoljoeomlllhonbmapnp'  // Local dev extension
];

app.use(cors({
  origin: function (origin, callback) {
    // No origin (e.g., health checks, curl) - only allow safe read-only methods
    // Mutation endpoints require a recognised browser origin
    if (!origin) {
      return callback(null, false);
    }
    
    // Check against allowed origins (exact match required)
    if (allowedOrigins.includes(origin)) {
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
  methods: ['GET', 'POST', 'PATCH', 'OPTIONS']
}));
// JSON body parser with size limit (20MB)
app.use(express.json({ limit: '20mb' }));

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

// Request timeout middleware (120 seconds for AI generation)
app.use((req, res, next) => {
  const timeout = 120000; // 2 minutes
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

// JSON repair utility - fixes common AI-generated JSON errors
function attemptJSONRepair(jsonString) {
  try {
    // Step 1: Remove any non-JSON text before/after
    const start = jsonString.indexOf('{');
    const end = jsonString.lastIndexOf('}');
    if (start === -1 || end === -1 || start >= end) {
      throw new Error('No valid JSON object found');
    }
    jsonString = jsonString.substring(start, end + 1);

    // Step 2: Fix common escape issues - replace unescaped quotes and newlines
    // Find string values and escape problematic characters
    let repaired = '';
    let inString = false;
    let escapeNext = false;
    
    for (let i = 0; i < jsonString.length; i++) {
      const char = jsonString[i];
      const prevChar = i > 0 ? jsonString[i - 1] : '';
      
      if (escapeNext) {
        repaired += char;
        escapeNext = false;
        continue;
      }
      
      if (char === '\\') {
        repaired += char;
        escapeNext = true;
        continue;
      }
      
      if (char === '"' && prevChar !== '\\') {
        inString = !inString;
        repaired += char;
        continue;
      }
      
      if (inString) {
        // Inside a string - escape problematic characters
        if (char === '\n') {
          repaired += '\\n';
        } else if (char === '\r') {
          repaired += '\\r';
        } else if (char === '\t') {
          repaired += '\\t';
        } else {
          repaired += char;
        }
      } else {
        repaired += char;
      }
    }
    
    jsonString = repaired;

    // Step 3: If still in a string at the end (unterminated), close it
    if (inString) {
      console.log('[JSON Repair] Detected unterminated string, closing it');
      jsonString += '"';
    }

    // Step 4: Remove trailing commas BEFORE adding closing brackets
    // This is critical - must happen before we add brackets/braces
    jsonString = jsonString.replace(/,(\s*[}\]])/g, '$1');
    
    // Step 5: Add missing closing brackets/braces
    const openBraces = (jsonString.match(/{/g) || []).length;
    const closeBraces = (jsonString.match(/}/g) || []).length;
    const openBrackets = (jsonString.match(/\[/g) || []).length;
    const closeBrackets = (jsonString.match(/]/g) || []).length;
    
    if (openBrackets > closeBrackets) {
      console.log(`[JSON Repair] Adding ${openBrackets - closeBrackets} closing brackets`);
    }
    if (openBraces > closeBraces) {
      console.log(`[JSON Repair] Adding ${openBraces - closeBraces} closing braces`);
    }
    
    for (let i = 0; i < openBrackets - closeBrackets; i++) {
      jsonString += ']';
    }
    for (let i = 0; i < openBraces - closeBraces; i++) {
      jsonString += '}';
    }

    // Step 6: Final pass - remove any remaining trailing commas
    jsonString = jsonString.replace(/,(\s*[}\]])/g, '$1');

    return jsonString;
  } catch (error) {
    console.error('[JSON Repair] Failed to repair JSON:', error.message);
    return jsonString; // Return original if repair fails
  }
}

// Rate limit configuration
const isProduction = process.env.NODE_ENV === 'production';
const LIMITS = {
  hourly: isProduction ? 10 : 100,
  monthly: isProduction ? 20 : 1000
};

// Statistics tracking for presentations
const presentationStats = [];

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

// Input validation helpers
function validateInstallationId(id) {
  if (!id || typeof id !== 'string') return false;
  // Must be alphanumeric with optional colons, hyphens, and underscores (UUID format)
  const validPattern = /^[a-zA-Z0-9:_-]+$/;
  if (!validPattern.test(id)) {
    console.warn(`[Validation] Invalid ID format (pattern): "${id}"`);
    return false;
  }
  // Prevent MongoDB operators
  if (id.includes('$') || id.includes('.')) return false;
  // Relaxed length check (was 10)
  if (id.length < 5 || id.length > 200) {
    console.warn(`[Validation] Invalid ID format (length): "${id}"`);
    return false;
  }
  return true;
}

function validateText(text) {
  if (!text || typeof text !== 'string') {
    return { valid: false, error: 'Text is required and must be a string' };
  }
  if (text.length < 10) {
    return { valid: false, error: 'Text too short (minimum 10 characters)' };
  }
  if (text.length > 100000) {
    return { valid: false, error: 'Text too long (maximum 100,000 characters)' };
  }
  // Check for suspicious patterns
  if (text.includes('<script>') || text.includes('javascript:')) {
    return { valid: false, error: 'Text contains unsafe content' };
  }
  return { valid: true };
}

function validateImages(images) {
  if (!images) return { valid: true };
  if (!Array.isArray(images)) {
    return { valid: false, error: 'Images must be an array' };
  }
  if (images.length > 50) {
    return { valid: false, error: 'Too many images (maximum 50)' };
  }
  for (const img of images) {
    if (typeof img !== 'string') {
      return { valid: false, error: 'Each image must be a string' };
    }
    // Validate base64 format
    if (!img.startsWith('data:image/')) {
      return { valid: false, error: 'Invalid image format' };
    }
    // Check size (rough estimate: base64 is ~1.33x original)
    if (img.length > 15000000) { // ~11MB actual
      return { valid: false, error: 'Image too large (maximum ~10MB per image)' };
    }
  }
  return { valid: true };
}

function sanitizeString(str, maxLength = 1000) {
  if (!str || typeof str !== 'string') return '';
  // Remove potential XSS/injection attempts
  const cleaned = str
    .replace(/[<>"'`]/g, '') // Remove HTML/script chars
    .replace(/\$|\.|\{|\}/g, '') // Remove MongoDB operators
    .substring(0, maxLength)
    .trim();
  return cleaned;
}

function sanitizeErrorMessage(err) {
  // Only return safe error messages in production
  if (process.env.NODE_ENV === 'production') {
    return 'An internal error occurred. Please try again later.';
  }
  return err.message || 'Unknown error';
}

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

// Paywall bootstrap endpoint (safe to call before full integration)
app.get('/api/paywall/bootstrap', async (req, res) => {
  const installationId = req.headers['x-installation-id'];
  const validInstallationId = installationId && validateInstallationId(installationId);

  const hasMonetizeConfig = Boolean(
    MONETIZE_PROJECT_PUBLIC_KEY && MONETIZE_PAYWALL_ID && MONETIZE_PAID_OFFER_ID
  );
  const paywallEnabled = MONETIZE_ENABLED && hasMonetizeConfig;

  res.json({
    provider: 'monetize',
    enabled: paywallEnabled,
    configured: hasMonetizeConfig,
    reason: paywallEnabled
      ? null
      : (!MONETIZE_ENABLED ? 'feature_disabled' : 'missing_config'),
    projectPublicKey: paywallEnabled ? MONETIZE_PROJECT_PUBLIC_KEY : '',
    paywallId: paywallEnabled ? MONETIZE_PAYWALL_ID : '',
    paidOfferId: paywallEnabled ? MONETIZE_PAID_OFFER_ID : '',
    policy: {
      usOnly: true,
      legacyAlwaysFree: true,
      removeHourlyLimit: true
    },
    session: {
      hasInstallationId: Boolean(validInstallationId),
      installIdType: validInstallationId
        ? String(installationId).split(':')[0]
        : 'unknown'
    },
    readiness: {
      hasWebhookSecret: Boolean(MONETIZE_WEBHOOK_SECRET)
    }
  });
});

// Monetize Webhook Endpoint (Receives subscription events)
app.post('/api/webhooks/monetize', async (req, res) => {
  try {
    const payload = req.body;
    
    // 1. Verify Webhook Signature here (Recommended)
    // const signature = req.headers['x-monetize-signature'];
    // if (!verifySignature(JSON.stringify(payload), signature, MONETIZE_WEBHOOK_SECRET)) {
    //   throw new Error("Invalid signature");
    // }

    console.log('[Webhook] Received Monetize event:', payload.type || payload.event);

    if (!payload) return res.status(400).send('No payload attached');
    if (!usersCollection) return res.status(503).send('Database unavailable');

    // Expected Monetize structure (adjust keys depending on exact SDK docs)
    const eventType = payload.event || payload.type;
    const data = payload.data || payload;
    
    // Map customer/metadata backwards to our frontend token
    // For Option A, you MUST pass "installationId" to Monetize during checkout (via metadata or customFields)
    const installationId = data.metadata?.installationId || data.customFields?.installationId || data.customerId;

    if (!installationId) {
      console.warn('[Webhook] Missing installationId in payload, skipping user update.');
      return res.status(200).send('OK'); 
    }

    if (['subscription.created', 'subscription.renewed', 'payment.success'].includes(eventType)) {
      if (data.offerId === MONETIZE_PAID_OFFER_ID || data.planId === MONETIZE_PAID_OFFER_ID) {
        
        await usersCollection.updateOne(
          { installationId },
          { 
            $set: { 
              plan: 'paid',
              subscriptionStatus: 'active',
              lastMonthlyReset: new Date(),
              monthlyUsed: 0,
              hourlyUsed: 0
            }
          }
        );
        console.log(`[Webhook] User ${installationId} explicitly upgraded to paid.`);
      }
    } else if (['subscription.canceled', 'subscription.expired', 'payment.failed'].includes(eventType)) {
      
      await usersCollection.updateOne(
        { installationId },
        { 
          $set: { 
            plan: 'free',
            subscriptionStatus: 'canceled'
          }
        }
      );
      console.log(`[Webhook] User ${installationId} downgraded to free.`);
    }

    res.status(200).send('Webhook processed');
  } catch (error) {
    console.error('[Webhook] Monetize parsing error:', error.message);
    res.status(500).send('Webhook error');
  }
});

// Endpoint to get current limits for a user
app.get('/api/limits', async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress;
  if (!checkLimitsEndpointRateLimit(ip)) {
    return res.status(429).json({ error: 'Too many requests' });
  }
  
  const installationId = req.headers['x-installation-id'];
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
      tracked: false
    });
  }
  
  try {
    const oneHour = 3600000;
    const oneMonth = 30 * 24 * 60 * 60 * 1000;
    
    // Use findOneAndUpdate with upsert to create or get user
    const user = await usersCollection.findOneAndUpdate(
      { installationId },
      {
        $setOnInsert: {
          installationId,
          hourlyUsed: 0,
          monthlyUsed: 0,
          lastHourlyReset: now,
          lastMonthlyReset: now,
          createdAt: now
        }
      },
      { upsert: true, returnDocument: 'after' }
    );
    
    if (!user.hourlyUsed && !user.monthlyUsed) {
      return res.json({
        hourlyUsed: 0,
        monthlyUsed: 0,
        hourlyLeft: user.plan === 'paid' ? 100 : LIMITS.hourly,
        monthlyLeft: user.plan === 'paid' ? 50 : LIMITS.monthly,
        lastHourlyReset: now,
        lastMonthlyReset: now,
        tracked: true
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

    const currentHourlyLimit = user.plan === 'paid' ? 100 : LIMITS.hourly;
    const currentMonthlyLimit = user.plan === 'paid' ? 50 : LIMITS.monthly;
    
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
      tracked: true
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

// Statistics endpoint (admin only)
app.get('/api/stats', async (req, res) => {
  const adminKey = req.headers['x-admin-key'];
  if (!adminKey || adminKey !== process.env.ADMIN_KEY) {
    return res.status(403).json({ error: 'Unauthorized - Admin access required' });
  }

  const stats = await getStats();
  res.json({
    ...stats,
    timestamp: new Date().toISOString(),
    successRateToday: stats.today.total > 0 
      ? ((stats.today.success / stats.today.total) * 100).toFixed(1) + '%'
      : 'N/A',
    successRateYesterday: stats.yesterday.total > 0
      ? ((stats.yesterday.success / stats.yesterday.total) * 100).toFixed(1) + '%'
      : 'N/A'
  });
});

app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'Preza Backend API', version: '1.0.0' });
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
    const { fileName, themeId, slideCount } = req.body;
    
    if (!fileName) {
      return res.status(400).json({ error: 'Missing required field: fileName' });
    }
    
    if (!presentationsCollection) {
      return res.status(503).json({ error: 'Database not available' });
    }
    
    // Insert presentation metadata only — no PPT file contents stored
    const presentation = {
      fileName: sanitizeString(fileName, 500),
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

app.post('/api/generate', async (req, res) => {
  const installationId = req.headers['x-installation-id'];
  const ip = req.ip || req.socket.remoteAddress;
  
  // Check if we should track this user
  const shouldTrack = installationId && validateInstallationId(installationId);
  
  console.log('\n' + '─'.repeat(80));
  console.log('🔵 NEW REQUEST');
  
  if (!shouldTrack) {
    console.log(`[No Tracking] Request from IP ${ip} without valid installation ID`);
  }

  // MongoDB-based user tracking
  async function trackAndIncrementUser(installationId, presentationData) {
    const now = new Date();
    const oneHour = 3600000;
    const oneMonth = 30 * 24 * 60 * 60 * 1000;
    
    try {
      if (!usersCollection) throw new Error('MongoDB not connected');
      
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
            presentations: []
          }
        },
        { upsert: true, returnDocument: 'after' }
      );
      
      // Determine current limits based on plan
      const userPlan = user.plan || 'free';
      const maxHourly = userPlan === 'paid' ? 100 : LIMITS.hourly;
      const maxMonthly = userPlan === 'paid' ? 50 : LIMITS.monthly;

      // If this is a brand new user (first request), use atomic operation
      if (!user.lastRequest) {
        const updateResult = await usersCollection.findOneAndUpdate(
          { installationId, lastRequest: { $exists: false } }, // Only update if still new
          {
            $set: { hourlyUsed: 1, monthlyUsed: 1, lastRequest: now },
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
      
      if (hourlyUsed >= maxHourly || monthlyUsed >= maxMonthly) {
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
      monthlyUsed += 1;
      
      await usersCollection.updateOne(
        { installationId },
        {
          $set: { hourlyUsed, monthlyUsed, lastHourlyReset, lastMonthlyReset, lastRequest: now },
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
  if (shouldTrack) {
    installationCheck = await trackAndIncrementUser(installationId, presentationData);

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

    if (!process.env.GEMINI_API_KEY) {
      console.error('GEMINI_API_KEY not configured');
      return res.status(500).json({ error: 'Server configuration error' });
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const modelConfigs = [
      { name: "gemini-2.5-flash-lite", label: "primary" },
      { name: "gemini-2.5-flash", label: "fallback" }
    ];
    const generationConfig = {
      temperature: 0.9,
      topK: 40,
      topP: 0.95,
      maxOutputTokens: 8192,
    };

    // Helper function for exponential backoff delay
    const exponentialDelay = (retryCount) => {
      const baseDelay = 2000; // 2 seconds
      const maxDelay = 16000; // 16 seconds
      const delay = Math.min(baseDelay * Math.pow(2, retryCount), maxDelay);
      return new Promise(resolve => setTimeout(resolve, delay));
    };

    // Extract themeId from request if provided (for development mode)
    const requestedThemeId = req.body.themeId && typeof req.body.themeId === 'string' 
      ? sanitizeString(req.body.themeId, 50) 
      : undefined;

    if (requestedThemeId) {
      console.log(`[Dev Mode] Client requested theme: "${requestedThemeId}"`);
    }

    const config = { hasImages: hasImages || false, imageCount: imageCount || 0 };
    const systemPrompt = getSystemPrompt(config);
    const userPrompt = getUserPrompt(text, config);
    const fullPrompt = `${systemPrompt}\n\n${userPrompt}`;

    let parsedResponse;
    let currentModelIndex = 0;

    while (currentModelIndex < modelConfigs.length) {
      const currentModelConfig = modelConfigs[currentModelIndex];
      const model = genAI.getGenerativeModel({ 
        model: currentModelConfig.name,
        generationConfig,
      });
      
      let retries = 0;
      const maxRetries = 3; // Increased from 2 to 3

      while (retries <= maxRetries) {
        try {
          console.log(`[AI] 🎯 Attempting to generate with ${currentModelConfig.label} model (${currentModelConfig.name}) - attempt ${retries + 1}/${maxRetries + 1}`);
          const result = await model.generateContent(fullPrompt);
          const response = await result.response;
          let generatedText = response.text();

          // Remove markdown code blocks
          generatedText = generatedText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

          // Attempt to repair common JSON errors
          generatedText = attemptJSONRepair(generatedText);

          console.log('\n[AI] 📄 Raw JSON Response (after cleanup):');
          console.log(generatedText);
          console.log('\n');

          parsedResponse = JSON.parse(generatedText);

          console.log('[AI] ✅ Parsed JSON Response:');
          console.log(JSON.stringify(parsedResponse, null, 2));
          console.log('\n');

          // Use frontend-selected theme (always provided from dropdown)
          parsedResponse.themeId = requestedThemeId || 'botanical';

          // CRITICAL: Validate and sanitize content arrays to ensure they contain only strings
          if (parsedResponse.slides && Array.isArray(parsedResponse.slides)) {
            parsedResponse.slides.forEach((slide, idx) => {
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

            // Convert bullet_points to bullet_points_half if word count is low
            parsedResponse.slides.forEach((slide, idx) => {
              if (slide.layout === 'bullet_points' && slide.content && Array.isArray(slide.content)) {
                // Calculate total word count and character count
                const totalWords = slide.content.reduce((sum, text) => {
                  return sum + (typeof text === 'string' ? text.split(/\s+/).length : 0);
                }, 0);
                const totalChars = slide.content.reduce((sum, text) => {
                  return sum + (typeof text === 'string' ? text.length : 0);
                }, 0);

                // Check if character count exceeds 700
                if (totalChars > 700) {
                  console.warn(`[AI] ⚠️  Slide ${idx + 1} ("${slide.title}"): bullet_points has ${totalChars} characters (exceeds 700 limit). Truncating content.`);
                  // Truncate content to fit within 600-700 character limit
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

                // Check if word count is less than 40 (very short bullets)
                if (totalWords < 40) {
                  // Check if there's a bullet_points_half slide immediately before or after
                  const prevSlide = idx > 0 ? parsedResponse.slides[idx - 1] : null;
                  const nextSlide = idx < parsedResponse.slides.length - 1 ? parsedResponse.slides[idx + 1] : null;
                  
                  const hasBulletPointsHalfBefore = prevSlide && prevSlide.layout === 'bullet_points_half';
                  const hasBulletPointsHalfAfter = nextSlide && nextSlide.layout === 'bullet_points_half';

                  // Only convert if no bullet_points_half slides adjacent
                  if (!hasBulletPointsHalfBefore && !hasBulletPointsHalfAfter) {
                    console.log(`[AI] 🔄 Converting slide ${idx + 1} ("${slide.title}") from bullet_points to bullet_points_half (${totalWords} words)`);
                    slide.layout = 'bullet_points_half';
                  }
                }
              }

              // Validate big_number slides - must have exactly 3 content items
              if (slide.layout === 'big_number' && slide.content && Array.isArray(slide.content)) {
                if (slide.content.length !== 3 || 
                    (slide.content[0] && slide.content[0].length > 5) ||
                    (slide.content[1] && slide.content[1].split(/\s+/).length < 2 || slide.content[1].split(/\s+/).length > 6) ||
                    (slide.content[2] && slide.content[2].split(/\s+/).length < 3 || slide.content[2].split(/\s+/).length > 8)) {
                  console.warn(`[AI] ⚠️  Slide ${idx + 1} ("${slide.title}"): big_number has invalid content (should be [number (max 5 chars), title (3-6 words), subtitle (4-8 words)]). Converting to bullet_points_half.`);
                  console.warn(`     Current content:`, slide.content);
                  slide.layout = 'bullet_points_half';
                }
              }

              // Sanitize two_column slides - flatten column1/column2 objects with arrays
              if (slide.layout === 'two_column' && slide.content && Array.isArray(slide.content)) {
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
                  console.log(`[AI] 🔄 Fixing two_column slide ${idx + 1} ("${slide.title}"): flattening column structure`);
                  slide.content = flattenedContent;
                }
              }
            });
          }

          console.log(`[AI] ✨ Generation successful with ${currentModelConfig.label} model on attempt ${retries + 1}`);
          break;
        } catch (genError) {
          const isRateLimitError = genError.status === 429 || 
            genError.message?.includes('quota') || 
            genError.message?.includes('rate limit') ||
            genError.message?.includes('Resource has been exhausted');
          
          if (isRateLimitError && currentModelIndex < modelConfigs.length - 1) {
            console.warn(`⚠️ Rate limit hit on ${currentModelConfig.label}, switching to fallback model...`);
            currentModelIndex++;
            break;
          }
          
          // Handle 503 Service Unavailable (model overloaded)
          const isServiceUnavailable = genError.status === 503 || 
            genError.message?.includes('503') ||
            genError.message?.includes('overloaded') ||
            genError.message?.includes('Service Unavailable');
          
          if (isServiceUnavailable) {
            retries++;
            console.error(`❌ Model overloaded (503) on ${currentModelConfig.label}: ${genError.message}`);
            
            if (retries <= maxRetries) {
              const delay = Math.min(2000 * Math.pow(2, retries - 1), 16000);
              console.log(`⏳ Waiting ${delay / 1000}s before retry ${retries}/${maxRetries}...`);
              await exponentialDelay(retries - 1);
              continue;
            } else {
              // Exhausted retries on current model, try fallback
              if (currentModelIndex < modelConfigs.length - 1) {
                console.log(`🔄 Switching to ${modelConfigs[currentModelIndex + 1].label} model after 503 errors...`);
                currentModelIndex++;
                break;
              } else {
                // All models exhausted
                console.error('❌ All models exhausted due to 503 errors');
                return res.status(503).json({ 
                  error: 'AI service temporarily overloaded',
                  message: 'All AI models are currently overloaded. Please try again in a few moments.'
                });
              }
            }
          }
          
          if (genError instanceof SyntaxError) {
            retries++;
            console.error(`[AI] ❌ JSON parse error on ${currentModelConfig.label} model (attempt ${retries}/${maxRetries + 1}):`, genError.message);
            
            if (retries > maxRetries) {
              if (currentModelIndex < modelConfigs.length - 1) {
                console.log(`[AI] 🔄 Switching to ${modelConfigs[currentModelIndex + 1].label} model after JSON parse failures...`);
                currentModelIndex++;
                break;
              }
              console.error('[AI] ❌ All retries and models exhausted.');
              return res.status(500).json({ 
                error: 'Failed to parse AI response',
                details: 'The AI returned invalid JSON. Please try again with shorter content.'
              });
            }
            
            console.log(`[AI] 🔄 Retrying AI generation (attempt ${retries + 1})...`);
            continue;
          }
          
          throw genError;
        }
      }
      
      if (parsedResponse) break;
    }

    if (!parsedResponse) {
      return res.status(500).json({ 
        error: 'Failed to generate presentation',
        details: 'All AI models failed to generate valid content.'
      });
    }

    const usedModel = modelConfigs[currentModelIndex].name;
    const usedModelLabel = modelConfigs[currentModelIndex].label;
    console.log(`[AI] ✅ Successfully generated presentation using ${usedModelLabel} model (${usedModel})`);
    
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
      const imageLayouts = ['image_text', 'image_full'];
      const imageLayoutsMap = {
        image_text: 'bullet_points',
        image_full: 'bullet_points',
      };

      const usedIndices = new Set();

      parsedResponse.slides.forEach((slide, idx) => {
        if (!slide.useImage || slide.imageIndex === undefined) return;

        const index = slide.imageIndex;
        const title = slide.title || `Slide ${idx + 1}`;

        if (index < 0 || index >= actualUserImageCount) {
          console.log(`\x1b[33m[Images] ⚠️  Invalid imageIndex ${index} for slide "${title}" (only ${actualUserImageCount} image${actualUserImageCount > 1 ? 's' : ''} provided) - clearing\x1b[0m`);
          slide.useImage = false;
          delete slide.imageIndex;
        } else if (usedIndices.has(index)) {
          console.log(`\x1b[33m[Images] ⚠️  Duplicate use of user image index ${index} on slide "${title}" - clearing to avoid repetition\x1b[0m`);
          slide.useImage = false;
          delete slide.imageIndex;
          if (imageLayouts.includes(slide.layout)) {
            slide.layout = imageLayoutsMap[slide.layout] || 'bullet_points';
          }
        } else {
          usedIndices.add(index);
        }
      });
    }
    
    // Fetch images from Pexels for slides with imageSearch keywords
    if (process.env.PEXELS_API_KEY) {
      // Layouts that REQUIRE images (not just support them)
      const imageLayouts = ['image_text', 'image_full'];
      
      // Count user-uploaded images that are already assigned to slides (PRIORITY)
      const slidesWithUserImages = actualUserImageCount > 0
        ? parsedResponse.slides.filter(s => s.useImage && s.imageIndex !== undefined).length
        : 0;
      if (slidesWithUserImages > 0) {
        console.log(`\x1b[36m[Images] 📁 Using ${slidesWithUserImages} user-uploaded image${slidesWithUserImages > 1 ? 's' : ''} (priority)\x1b[0m`);
      }
      
      // Auto-generate imageSearch for slides that need images but don't have keywords or user images
      const presentationTitle = parsedResponse.slides[0]?.title || '';
      let autoGeneratedCount = 0;
      
      parsedResponse.slides.forEach((slide) => {
        // Check if slide needs images but lacks proper imageSearch (empty string or missing)
        const needsAutoGen = imageLayouts.includes(slide.layout) 
          && !slide.useImage 
          && (!slide.imageSearch || slide.imageSearch.trim() === '');
        
        if (needsAutoGen) {
          // Generate imageSearch from presentation title + slide title
          const fallbackSearch = [presentationTitle, slide.title]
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
        if (!slide.useImage && imageLayouts.includes(slide.layout) && slide.imageSearch) {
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
              parsedResponse.slides[index] = {
                ...slide,
                useImage: true,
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
        } else {
          console.log(`\x1b[33m[Images] ⚠️  No photos added (all ${slidesNeedingImages.length} requests failed)\x1b[0m`);
        }
      } else {
        // No slides needed images after auto-generation/user images
        console.log(`\x1b[36m[Images] ℹ️  No stock photos needed (slides use user images or text-only layouts)\x1b[0m`);
      }
      
      // Replace image layouts with non-image alternatives if no image is available
      const imageLayoutsMap = {
        'image_text': 'bullet_points',
        'image_full': 'bullet_points'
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
    }
    
    presentationData.slideCount = parsedResponse.slides?.length || 0;
    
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
    
    // Display statistics
    const stats = await getStats();
    console.log('\x1b[35m📈 Stats:\x1b[0m');
    stats.last7days.forEach(d => {
      const date = new Date(d.date);
      console.log(`  ${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}: \x1b[32m${d.success}✓\x1b[0m/${d.failure}✗`);
    });
    console.log('─'.repeat(80) + '\n');
    
    // ── Template mode: call Python subprocess and return binary PPTX ──────────
    const requestMode = req.body.mode;
    const templateId  = req.body.templateId && typeof req.body.templateId === 'string'
      ? sanitizeString(req.body.templateId, 100)
      : null;

    if (requestMode === 'template' && templateId) {
      const isKnownTemplate = AVAILABLE_TEMPLATES.some(t => t.id === templateId);
      if (!isKnownTemplate) {
        return res.status(400).json({ error: `Unknown templateId: "${templateId}"` });
      }

      const pythonPayload = {
        templateId,
        slides: parsedResponse.slides
      };

      console.log(`[Template] 🐍 Calling Python subprocess for template "${templateId}" with ${pythonPayload.slides.length} slides`);
      const t0 = Date.now();

      let pptxBuffer;
      try {
        pptxBuffer = await generatePptxFromTemplate(pythonPayload);
      } catch (pyErr) {
        console.error('[Template] ❌ Python subprocess failed:', pyErr.message);
        // Fall through to legacy JSON response so the frontend can still render
        console.warn('[Template] ⚠️  Falling back to legacy JSON response');

        const legacyResponse = {
          success: true,
          slides: parsedResponse.slides,
          theme: parsedResponse.theme,
          themeId: parsedResponse.themeId,
          templateFallback: true
        };
        if (shouldTrack) {
          legacyResponse.remaining = { hourlyLeft: installationCheck.hourlyLeft, monthlyLeft: installationCheck.monthlyLeft };
          legacyResponse.used = { hourlyUsed: installationCheck.hourlyUsed, monthlyUsed: installationCheck.monthlyUsed };
          legacyResponse.nextHourlyReset = installationCheck.nextHourlyReset;
          legacyResponse.nextMonthlyReset = installationCheck.nextMonthlyReset;
        }
        if (res.headersSent) return;
        return res.status(200).json(legacyResponse);
      }

      const elapsed = Date.now() - t0;
      console.log(`[Template] ✅ PPTX generated in ${elapsed}ms, size=${pptxBuffer.length} bytes`);

      const presentationTitle = parsedResponse.slides[0]?.title || 'presentation';
      const safeFilename = presentationTitle
        .replace(/[^a-zA-Z0-9\s\-_]/g, '')
        .trim()
        .replace(/\s+/g, '_')
        .substring(0, 80) || 'presentation';

      if (res.headersSent) return;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
      res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}.pptx"`);
      if (shouldTrack) {
        res.setHeader('X-Hourly-Left',  String(installationCheck.hourlyLeft));
        res.setHeader('X-Monthly-Left', String(installationCheck.monthlyLeft));
      }
      return res.status(200).send(pptxBuffer);
    }

    // ── Legacy mode: return JSON for frontend PptxGenJS rendering ────────────
    const response = {
      success: true,
      slides: parsedResponse.slides,
      theme: parsedResponse.theme,
      themeId: parsedResponse.themeId,
    };
    
    // Only include usage data if we tracked this user
    if (shouldTrack) {
      response.remaining = { hourlyLeft: installationCheck.hourlyLeft, monthlyLeft: installationCheck.monthlyLeft };
      response.used = { hourlyUsed: installationCheck.hourlyUsed, monthlyUsed: installationCheck.monthlyUsed };
      response.nextHourlyReset = installationCheck.nextHourlyReset;
      response.nextMonthlyReset = installationCheck.nextMonthlyReset;
    }
    
    if (res.headersSent) {
      console.warn('[Warning] Response already sent (likely timeout), skipping success response');
      return;
    }
    return res.status(200).json(response);

  } catch (error) {
    console.error(`\x1b[31m❌ FAILED\x1b[0m | User: ${installationId || 'untracked'} | Error: ${error.message}`);
    
    // Track failure statistics (exclude developer installations)
    await trackPresentationStats('failure', installationId);
    
    // Display statistics after failure
    const stats = await getStats();
    console.log('\x1b[35m📈 Stats:\x1b[0m');
    stats.last7days.forEach(d => {
      const date = new Date(d.date);
      console.log(`  ${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}: \x1b[32m${d.success}✓\x1b[0m/${d.failure}✗`);
    });
    console.log('─'.repeat(80) + '\n');
    
    if (res.headersSent) {
      console.warn('[Warning] Response already sent (likely timeout), skipping error response');
      return;
    }

    if (error.message?.includes('API key')) {
      return res.status(500).json({ error: 'Server configuration error', message: 'Please contact support' });
    }

    return res.status(500).json({
      error: 'Failed to generate presentation',
      message: sanitizeErrorMessage(error),
    });
  }
});

// ─── Template generation helpers ─────────────────────────────────────────────

const PPT_TEMPLATES_DIR = path.resolve(__dirname, '..', 'ppt-templates');
const PYTHON_GENERATE_SCRIPT = path.join(PPT_TEMPLATES_DIR, 'generate.py');
const PYTHON_BIN = process.env.PYTHON_BIN || 'python3';
const PYTHON_GENERATE_TIMEOUT_MS = 30000; // 30 seconds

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

    const child = execFile(
      PYTHON_BIN,
      [PYTHON_GENERATE_SCRIPT],
      { maxBuffer: 50 * 1024 * 1024 }, // 50MB – generous for large PPTX
      (err, stdout, stderr) => {
        clearTimeout(timeoutHandle);
        if (stderr) {
          console.log('[Python]', stderr.trim());
        }
        if (err) {
          return reject(new Error(`Python subprocess failed (exit ${err.code}): ${stderr || err.message}`));
        }
        resolve(Buffer.from(stdout, 'binary'));
      }
    );

    child.stdin.write(input);
    child.stdin.end();
  });
}

// Template catalogue — extend as more templates are added
const AVAILABLE_TEMPLATES = [
  {
    id: 'presentation_generator_v1',
    name: 'Default',
    description: 'Clean professional template'
  }
];

// GET /api/templates — returns the list of available templates
app.get('/api/templates', (req, res) => {
  return res.status(200).json({ templates: AVAILABLE_TEMPLATES });
});

app.listen(PORT, () => {
  console.log(`Preza Backend running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`API endpoint: http://localhost:${PORT}/api/generate`);
});
