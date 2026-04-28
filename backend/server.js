import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';
import { getSystemPrompt, getUserPrompt } from './prompts.js';
import { MongoClient } from 'mongodb';
import { searchImage, downloadImageAsBase64 } from './imageService.js';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

// Shared regexes (hoisted to avoid re-allocating inside hot loops)
// Big number auto-fix: capture a short metric token (digits/%, currency, K/M/B abbreviations)
const BIG_NUMBER_AUTOFIX_RE = /(\$?[\d,]+(?:\.\d+)?%?|\d+%|\$\d+[BMK]?|[\d.]+[BMK])/;
// Diversity enforcement: detect and extract candidate metric tokens from text slides
const DIVERSITY_NUMBER_RE = /\d+%|\$\d+|\d+\$|[\d,]+(?:\.\d+)?[KMB]?%?|\d+ (billion|million|thousand|users|customers|companies|year|years|percent)/i;
const DIVERSITY_EXTRACT_NUMBER_RE = /\$?[\d,]+(?:\.\d+)?[KMB]?%?|\d+%|[\d.]+[BMK]/;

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

          // CRITICAL: Validate and sanitize content arrays to ensure they contain only strings
          if (parsedResponse.slides && Array.isArray(parsedResponse.slides)) {
            const LAYOUT_ALIASES = {
              picture: 'picture_with_caption',
              '1_picture': '1_picture_with_caption',
              picture_reverse: 'image_reverse',
              '1_picture_reverse': '1_image_reverse',
              reverse_picture_with_caption: 'image_reverse',
              '1_reverse_picture_with_caption': '1_image_reverse',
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
                // If Gemini returns only one string, treat it as CAPTION text (left)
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

            parsedResponse.slides.forEach((slide) => {
              if (slide.layout === 'content_with_caption' || slide.layout === '1_content_with_caption') {
                normalizeCaptionedContent(slide);
              }
            });

            // Ensure image fields only appear on image layouts.
            // This keeps non-image layouts strictly text-only even if the model adds imageSearch/useImage.
            const IMAGE_LAYOUTS = new Set(['picture_with_caption', '1_picture_with_caption', 'image_reverse', '1_image_reverse', 'blank']);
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
            const IMAGE_TEXT_LAYOUTS = new Set(['picture_with_caption', '1_picture_with_caption', 'image_reverse', '1_image_reverse']);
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

            parsedResponse.slides = splitOverflowBullets(parsedResponse.slides);

            // If a slide's content looks like a big_number triplet (label, short number, context)
            // but the slide layout is not big_number, normalize it to big_number.
            // This prevents slides that *look* like big_number but render with the wrong template.
            const IMAGE_TEXT_LAYOUTS_FOR_BIG_NUMBER_FIX = new Set([
              'picture_with_caption',
              '1_picture_with_caption',
              'image_reverse',
              '1_image_reverse'
            ]);

            const isBigNumberTriplet = (content) => {
              if (!Array.isArray(content) || content.length !== 3) return false;
              const label = typeof content[0] === 'string' ? content[0].trim() : String(content[0] ?? '').trim();
              const numberText = typeof content[1] === 'string' ? content[1].trim() : String(content[1] ?? '').trim();
              const context = typeof content[2] === 'string' ? content[2].trim() : String(content[2] ?? '').trim();

              if (!label || !numberText || !context) return false;
              if (numberText.length > 5) return false;
              if (!BIG_NUMBER_AUTOFIX_RE.test(numberText)) return false;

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
              if (slide.layout === 'title_and_content' && slide.content && Array.isArray(slide.content)) {
                // Calculate total word count and character count
                const totalWords = slide.content.reduce((sum, text) => {
                  return sum + (typeof text === 'string' ? text.split(/\s+/).length : 0);
                }, 0);
                const totalChars = slide.content.reduce((sum, text) => {
                  return sum + (typeof text === 'string' ? text.length : 0);
                }, 0);

                // Check if character count exceeds 700
                if (totalChars > 700) {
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
              if (slide.layout === 'big_number' && slide.content && Array.isArray(slide.content)) {
                let isValid = slide.content.length === 3 && 
                              slide.content[1] && 
                              String(slide.content[1]).length <= 5;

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
              if (slide.layout === 'two_content' && slide.content && Array.isArray(slide.content)) {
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

            parsedResponse.slides = preferLightDeduplicateSlides(parsedResponse.slides);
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
      const imageLayouts = ['picture_with_caption', '1_picture_with_caption', 'image_reverse', '1_image_reverse', 'blank'];
      const imageLayoutsMap = {
        picture_with_caption: 'title_and_content',
        '1_picture_with_caption': '1_title_and_content',
        image_reverse: 'title_and_content',
        '1_image_reverse': '1_title_and_content',
        blank: 'title_and_content',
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
            slide.layout = imageLayoutsMap[slide.layout] || 'title_and_content';
          }
        } else {
          usedIndices.add(index);
        }
      });
    }

    // ── Early enforcement: Max 3 text-only slides in a row ──────────────────
    // This runs BEFORE Pexels fetching so new imageSearch keywords can be processed.
    const IMAGE_LAYOUTS_EARLY = new Set(['picture_with_caption', '1_picture_with_caption', 'image_reverse', '1_image_reverse', 'blank']);
    const CAPTION_BODY_IMAGE_LAYOUTS_EARLY = new Set(['content_with_caption', '1_content_with_caption']);
    const BACKGROUND_IMAGE_LAYOUTS_EARLY = new Set(['section_header']);
    
    const layoutFamilyEarly = (layout) => {
      if (typeof layout !== 'string') return '';
      return layout.startsWith('1_') ? layout.slice(2) : layout;
    };
    
    const isTextOnlySlideEarly = (slide) => {
      if (!slide || typeof slide !== 'object') return true;
      if (slide.backgroundImage === true && BACKGROUND_IMAGE_LAYOUTS_EARLY.has(slide.layout) && slide.imageData) return false;
      if (CAPTION_BODY_IMAGE_LAYOUTS_EARLY.has(slide.layout) && slide.bodyUseImage === true && slide.imageData) return false;
      if (IMAGE_LAYOUTS_EARLY.has(slide.layout) && slide.imageData) return false;
      if (slide.imageData) return false;
      return true;
    };
    
    const enforceMaxTwoTextOnlyInRowEarly = (slides) => {
      let fixes = 0;
      for (let i = 2; i < slides.length; i++) {
        const a = slides[i - 2];
        const b = slides[i - 1];
        const c = slides[i];
        
        // Three consecutive text-only slides → convert 3rd to image layout
        if (isTextOnlySlideEarly(a) && isTextOnlySlideEarly(b) && isTextOnlySlideEarly(c)) {
          if (!c || typeof c !== 'object') continue;
          
          // Convert to picture_with_caption layout (most versatile image layout)
          const converted = { ...c };
          converted.layout = c.layout?.startsWith('1_') ? '1_picture_with_caption' : 'picture_with_caption';
          
          // Keep title, convert content to caption bullets
          if (Array.isArray(c.content) && c.content.length > 0) {
            const bullets = c.content.slice(0, 3).filter(Boolean);
            converted.content = bullets.length > 0 ? bullets : [c.title || ''];
          } else {
            converted.content = [c.title || ''];
          }
          
          // Mark for Pexels image search
          converted.imageSearch = c.title || 'business presentation';
          delete converted.imageData;
          delete converted.useImage;
          delete converted.imageIndex;
          
          slides[i] = converted;
          fixes++;
        }
      }
      if (fixes > 0) {
        console.log(`\x1b[36m[Mix] ℹ️  Converted ${fixes} slide(s) to image layouts (max 2 text-only in a row)\x1b[0m`);
      }
      return slides;
    };

    if (parsedResponse.slides && Array.isArray(parsedResponse.slides)) {
      parsedResponse.slides = enforceMaxTwoTextOnlyInRowEarly(parsedResponse.slides);
    }
    
    // Fetch images from Pexels for slides with imageSearch keywords
    if (process.env.PEXELS_API_KEY) {
      // Layouts that REQUIRE images (not just support them)
      const imageLayouts = ['picture_with_caption', '1_picture_with_caption', 'image_reverse', '1_image_reverse', 'blank'];
      const captionBodyImageLayouts = ['content_with_caption', '1_content_with_caption'];
      const backgroundImageLayouts = ['section_header'];

      // Auto-enable background photos for section headers (not main title).
      // If we fail to fetch a photo, we revert them back to text-only later.
      parsedResponse.slides.forEach((slide, idx) => {
        if (!slide || typeof slide !== 'object') return;
        if (!backgroundImageLayouts.includes(slide.layout)) return;

        // Only enable when the slide has a real title; keep it optional but on by default.
        const hasTitle = typeof slide.title === 'string' && slide.title.trim().length > 0;
        if (!hasTitle) return;

        // Section headers are eligible (skip first slide which is title_slide).
        // Allow the model to explicitly disable by setting backgroundImage=false.
        if (slide.backgroundImage === false) return;
        if (idx === 0) return; // Never enable for first slide (title_slide)
        slide.backgroundImage = true;
      });
      
      // Count user-uploaded images that are already assigned to slides (PRIORITY)
      const slidesWithUserImages = actualUserImageCount > 0
        ? parsedResponse.slides.filter(s => s.useImage && s.imageIndex !== undefined).length
        : 0;
      if (slidesWithUserImages > 0) {
        console.log(`\x1b[36m[Images] 📁 Using ${slidesWithUserImages} user-uploaded image${slidesWithUserImages > 1 ? 's' : ''} (priority)\x1b[0m`);
      }

      // If the model produced too few image layouts, promote eligible text slides to picture_with_caption
      // so we can fetch more stock photos and make the deck more visual.
      const shouldPromoteForMorePhotos = false;
      if (shouldPromoteForMorePhotos) {
        console.log(`\x1b[36m[Images] ℹ️  Slide promotion disabled (images only on explicit image layouts)\x1b[0m`);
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
        
        if (needsAutoGen) {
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
        'image_reverse': 'title_and_content',
        '1_image_reverse': '1_title_and_content',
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

    // ── Slide-mix enforcement ───────────────────────────────────────────────
    // Requirements:
    // - No more than 2 slides of the same type in a row (treat 1_ variants as same type)
    // - No more than 2 light slides or 2 dark slides in a row
    // - At least 30% of slides must be text-only (even if we prefer image-heavy decks)

    const IMAGE_LAYOUTS = new Set(['picture_with_caption', '1_picture_with_caption', 'image_reverse', '1_image_reverse', 'blank']);
    const CAPTION_BODY_IMAGE_LAYOUTS = new Set(['content_with_caption', '1_content_with_caption']);
    const BACKGROUND_IMAGE_LAYOUTS = new Set(['section_header']);

    const layoutFamily = (layout) => {
      if (typeof layout !== 'string') return '';
      return layout.startsWith('1_') ? layout.slice(2) : layout;
    };

    const stripAllImageFields = (slide) => {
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

    const captionBodyToBullets = (content) => {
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

    const isTextOnlySlide = (slide) => {
      if (!slide || typeof slide !== 'object') return true;
      if (slide.backgroundImage === true && BACKGROUND_IMAGE_LAYOUTS.has(slide.layout) && slide.imageData) return false;
      if (CAPTION_BODY_IMAGE_LAYOUTS.has(slide.layout) && slide.bodyUseImage === true && slide.imageData) return false;
      if (IMAGE_LAYOUTS.has(slide.layout) && slide.imageData) return false;
      // If some other layout has imageData, treat it as image (defensive)
      if (slide.imageData) return false;
      return true;
    };

    const convertImageSlideToText = (slide) => {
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

    const enforceMinimumTextOnlyRatio = (slides, minRatio = 0.30) => {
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
        const isRegularImage = ['picture_with_caption', 'image_reverse', 'blank'].includes(family);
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

    const enforceNoMoreThanTwoSameTypeInRow = (slides) => {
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

    const removeImagesFromQuestionsAndSources = (slides) => {
      // Questions and Sources slides should never have images
      let fixed = 0;
      for (let i = 0; i < slides.length; i++) {
        const slide = slides[i];
        const title = slide?.title?.toLowerCase() || '';
        
        // Detect Questions or Sources slide by title
        const isQuestions = title.includes('question') || title === 'q&a' || title === 'qa';
        const isSources = title.includes('source') || title.includes('reference') || title.includes('bibliograph');
        
        if (isQuestions || isSources) {
          // Remove any image fields
          if (slide.imageSearch || slide.useImage) {
            delete slide.imageSearch;
            delete slide.useImage;
            fixed++;
          }
        }
      }
      if (fixed > 0) {
        console.log(`\x1b[36m[Validation] ℹ️  Removed images from ${fixed} Questions/Sources slide(s)\x1b[0m`);
      }
      return slides;
    };

    const enforceNoMoreThanThreeDarkInRow = (slides) => {
      let fixes = 0;
      // Layouts that have light variants (1_)
      const hasLightVariant = new Set(['title_and_content', 'content_with_caption', 'picture_with_caption', 'image_reverse', 'two_content', 'comparison']);
      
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

    const enforceQuoteSlideContent = (slides) => {
      // Quote slides must only have [quote text, "— Author"] — no extra content
      // Also remove quote slides that appear to be fabricated (no "—" author attribution)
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
        const author = String(content[1] || '');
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

    const enforceTitleSlideSubtitle = (slides) => {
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

    const enforceOnlyOneQuestionsAndSources = (slides) => {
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

    const enforceQuestionsAndSourcesLayouts = (slides) => {
      // Ensure Questions is title_only and Sources is title_and_content
      // Also avoid content_with_caption on purple/red templates (incomplete mappings)
      let fixes = 0;
      
      for (let i = 0; i < slides.length; i++) {
        const slide = slides[i];
        const title = slide?.title?.toLowerCase() || '';
        
        // Force Questions to be title_only
        if (title.includes('question') || title === 'q&a' || title === 'qa') {
          if (slide.layout !== 'title_only') {
            slide.layout = 'title_only';
            slide.content = [];
            slide.imageSearch = undefined;
            slide.useImage = undefined;
            fixes++;
          }
        }
        // Force Sources to be title_and_content
        else if (title.includes('source') || title.includes('reference') || title.includes('bibliograph')) {
          if (slide.layout !== 'title_and_content' && slide.layout !== '1_title_and_content') {
            slide.layout = 'title_and_content';
            if (!Array.isArray(slide.content)) slide.content = [];
            slide.imageSearch = undefined;
            slide.useImage = undefined;
            fixes++;
          }
        }
      }
      
      if (fixes > 0) {
        console.log(`\x1b[36m[Validation] ℹ️  Fixed ${fixes} slide layout(s) for Questions/Sources/template compatibility\x1b[0m`);
      }
      return slides;
    };

    const enforceBigNumberAndQuotePresence = (slides) => {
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

    const enforceMinimumImageRatio = (slides) => {
      const total = slides.length;
      if (total === 0) return slides;

      const IMAGE_SLIDE_LAYOUTS = new Set([
        'picture_with_caption', '1_picture_with_caption',
        'image_reverse', '1_image_reverse',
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
      const skipLayouts = new Set(['title_slide', 'title_only', 'big_number', 'quote', 'section_header', '1_section_header']);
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
    const convertShortCaptionSlides = (slides) => {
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
        
        // If combined text is short (< 300 chars), convert to title_and_content
        if (combined.length < 300) {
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

    if (parsedResponse.slides && Array.isArray(parsedResponse.slides)) {
      parsedResponse.slides = enforceTitleSlideSubtitle(parsedResponse.slides);
      parsedResponse.slides = enforceQuoteSlideContent(parsedResponse.slides);
      parsedResponse.slides = enforceOnlyOneQuestionsAndSources(parsedResponse.slides);
      parsedResponse.slides = enforceQuestionsAndSourcesLayouts(parsedResponse.slides);
      parsedResponse.slides = enforceBigNumberAndQuotePresence(parsedResponse.slides);
      parsedResponse.slides = enforceMinimumImageRatio(parsedResponse.slides);
      parsedResponse.slides = convertShortCaptionSlides(parsedResponse.slides);
      parsedResponse.slides = removeImagesFromQuestionsAndSources(parsedResponse.slides);
      parsedResponse.slides = enforceMinimumTextOnlyRatio(parsedResponse.slides, 0.30);
      parsedResponse.slides = enforceNoMoreThanTwoSameTypeInRow(parsedResponse.slides);
      parsedResponse.slides = enforceNoMoreThanThreeDarkInRow(parsedResponse.slides);
    }
    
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
          filename = `${sanitized}.pptx`;
          // RFC 5987 encoding for international characters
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
    
    // Display statistics
    const stats = await getStats();
    console.log('\x1b[35m📈 Stats:\x1b[0m');
    stats.last7days.forEach(d => {
      const date = new Date(d.date);
      console.log(`  ${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}: \x1b[32m${d.success}✓\x1b[0m/${d.failure}✗`);
    });
    console.log('─'.repeat(80) + '\n');
    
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

    console.log(`[Template] 🐍 Calling Python subprocess for template "${templateId}" with ${pythonPayload.slides.length} slides`);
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
    return res.status(200).send(pptxBuffer);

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

function makeSafeDownloadBasenames(title) {
  const raw = typeof title === 'string' ? title : '';

  // Remove control chars and characters forbidden in common filesystems.
  // Keep Unicode letters and most punctuation; collapse whitespace.
  const cleaned = raw
    .replace(/[\x00-\x1F\x7F]/g, '')
    .replace(/[<>:"/\\|?*]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.\s]+$/g, '');

  const utf8BaseName = (cleaned || 'presentation').slice(0, 120);

  // ASCII fallback for older user agents
  const asciiBaseName = utf8BaseName
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || 'presentation';

  return {
    asciiBaseName,
    utf8BaseNameEncoded: encodeRFC5987ValueChars(utf8BaseName)
  };
}

function encodeRFC5987ValueChars(str) {
  return encodeURIComponent(str)
    .replace(/['()]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())
    .replace(/\*/g, '%2A');
}

// ─── Template generation helpers ─────────────────────────────────────────────

const PPT_TEMPLATES_DIR = path.resolve(__dirname, 'ppt-templates');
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

// Template catalogue — extend as more templates are added
const AVAILABLE_TEMPLATES = [
  {
    id: 'navy',
    name: 'Sapphire Night',
    description: 'Deep navy elegance for corporate excellence and timeless authority',
  },
  {
    id: 'emerald',
    name: 'Jade Garden',
    description: 'Fresh emerald green theme that energizes innovation and growth',
  },
  {
    id: 'executive_gold',
    name: 'Golden Lotus',
    description: 'Luxurious gold accents radiating prestige and premium quality',
  },
  {
    id: 'executive_green',
    name: 'Verdant Peace',
    description: 'Refined green sophistication for visionary business leaders',
  },
  {
    id: 'purple',
    name: 'Orchid Twilight',
    description: 'Bold royal purple commanding attention and creative vision',
  },
  {
    id: 'red',
    name: 'Rose Passion',
    description: 'Striking scarlet energy that ignites passion and decisive action',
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
