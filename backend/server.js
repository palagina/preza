import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';
import { getSystemPrompt, getUserPrompt } from './prompts.js';
import { MongoClient } from 'mongodb';

dotenv.config();

// Validate required environment variables
const requiredEnvVars = ['MONGODB_URI', 'GEMINI_API_KEY'];
const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);

if (missingEnvVars.length > 0) {
  console.error('❌ Missing required environment variables:', missingEnvVars.join(', '));
  console.error('Please set these variables in your .env file');
  process.exit(1);
}

if (process.env.NODE_ENV === 'production') {
  // mongodb+srv:// automatically enables TLS, only warn for mongodb:// without TLS
  if (process.env.MONGODB_URI.startsWith('mongodb://') && 
      !process.env.MONGODB_URI.includes('tls=true') && 
      !process.env.MONGODB_URI.includes('ssl=true')) {
    console.warn('⚠️  WARNING: MongoDB TLS not enabled in production');
  }
}

console.log('✅ Environment variables validated');

// Secure MongoDB connection options
const mongoOptions = {
  maxPoolSize: 10,
  minPoolSize: 2,
  maxIdleTimeMS: 30000,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
  family: 4, // Use IPv4
  tls: process.env.NODE_ENV === 'production',
  tlsAllowInvalidCertificates: false,
  retryWrites: true,
  retryReads: true
};

const mongoClient = new MongoClient(process.env.MONGODB_URI, mongoOptions);
let usersCollection;

async function connectMongo() {
  try {
    await mongoClient.connect();
    const db = mongoClient.db('preza');
    usersCollection = db.collection('users');
    
    // Create unique index on installationId to prevent duplicates
    await usersCollection.createIndex({ installationId: 1 }, { unique: true });
    
    // Verify connection
    await db.admin().ping();
    console.log('Connected to MongoDB with secure options');
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    process.exit(1);
  }
}

connectMongo().catch(console.error);

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('Closing MongoDB connection...');
  await mongoClient.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('Closing MongoDB connection...');
  await mongoClient.close();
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
      styleSrc: ["'self'", "'unsafe-inline'"],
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

// Initialize OpenAI for content moderation
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'sk-dummy-key-for-free-moderation'
});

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
  'jknpnodnikhjihaejobkgmnfnghejeik'
];

app.use(cors({
  origin: function (origin, callback) {
    // No origin (e.g., Postman, curl) - only allow in development
    if (!origin) {
      if (process.env.NODE_ENV === 'production') {
        console.warn('CORS blocked: No origin header in production');
        return callback(new Error('Not allowed by CORS'));
      }
      return callback(null, true);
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
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));

// HTTPS redirect middleware (production only)
if (process.env.NODE_ENV === 'production') {
  app.use((req, res, next) => {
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

// Request timeout middleware (30 seconds)
app.use((req, res, next) => {
  req.setTimeout(30000, () => {
    console.error(`[${req.id}] Request timeout`);
    res.status(408).json({ error: 'Request timeout' });
  });
  res.setTimeout(30000, () => {
    console.error(`[${req.id}] Response timeout`);
    res.status(408).json({ error: 'Response timeout' });
  });
  next();
});

// Rate limit configuration
const LIMITS = {
  hourly: 5,
  monthly: 15,
  perIP: {
    hourly: 5,
    daily: 15,
  }
};

// In-memory rate limiting for IP
const rateLimits = {
  byIP: new Map(),
};

// Memory cleanup: Remove old entries every 30 minutes
setInterval(() => {
  const now = Date.now();
  const oneDay = 86400000;
  
  // Clean up IP rate limits
  for (const [ip, limits] of rateLimits.byIP.entries()) {
    limits.hourly = limits.hourly?.filter(time => now - time < 3600000) || [];
    limits.daily = limits.daily?.filter(time => now - time < oneDay) || [];
    
    // Remove entry if no recent activity
    if (limits.hourly.length === 0 && limits.daily.length === 0) {
      rateLimits.byIP.delete(ip);
    }
  }
  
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
  
  console.log('[Memory Cleanup] Rate limit maps cleaned:', {
    ipLimits: rateLimits.byIP.size,
    reviewAttempts: reviewBonusAttempts.size,
    limitsEndpoint: limitsEndpointRateLimit.size
  });
}, 30 * 60 * 1000); // Every 30 minutes

// Input validation helpers
function validateInstallationId(id) {
  if (!id || typeof id !== 'string') return false;
  // Must be alphanumeric with optional colons and hyphens (UUID format)
  const validPattern = /^[a-zA-Z0-9:-]+$/;
  if (!validPattern.test(id)) return false;
  // Prevent MongoDB operators
  if (id.includes('$') || id.includes('.')) return false;
  if (id.length < 10 || id.length > 200) return false;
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
  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'sk-dummy-key-for-free-moderation') {
    console.log('⚠️ Moderation disabled (no valid OpenAI API key)');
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
  if (!installationId) {
    return res.status(400).json({ error: 'Missing installation ID' });
  }
  if (!validateInstallationId(installationId)) {
    return res.status(400).json({ error: 'Invalid installation ID format' });
  }
  try {
    const now = new Date();
    const oneHour = 3600000;
    const oneMonth = 30 * 24 * 60 * 60 * 1000;
    
    // Use findOneAndUpdate with upsert to create or get user
    const result = await usersCollection.findOneAndUpdate(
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
    
    const user = result.value;
    
    if (!user.hourlyUsed && !user.monthlyUsed) {
      return res.json({
        hourlyUsed: 0,
        monthlyUsed: 0,
        hourlyLeft: LIMITS.hourly,
        monthlyLeft: LIMITS.monthly,
        lastHourlyReset: now,
        lastMonthlyReset: now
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
    
    res.json({
      hourlyUsed,
      monthlyUsed,
      hourlyLeft: Math.max(0, LIMITS.hourly - hourlyUsed),
      monthlyLeft: Math.max(0, LIMITS.monthly - monthlyUsed),
      lastHourlyReset,
      lastMonthlyReset,
      nextHourlyReset: new Date(lastHourlyReset.getTime() + oneHour),
      nextMonthlyReset: new Date(lastMonthlyReset.getTime() + oneMonth),
      rated: user.rated || false
    });
  } catch (err) {
    console.error('Error fetching limits:', err.message);
    res.status(500).json({ error: 'Failed to fetch limits', message: sanitizeErrorMessage(err) });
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
    const result = await usersCollection.findOneAndUpdate(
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
    
    const user = result.value;
    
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
    
    // Grant the bonus
    await usersCollection.updateOne(
      { installationId },
      {
        $set: { rated: true, hourlyUsed: 0, lastHourlyReset: now, ratedAt: now },
        $inc: { monthlyUsed: -5 }
      }
    );
    
    const updatedUser = await usersCollection.findOne({ installationId });
    const monthlyLeft = Math.max(0, LIMITS.monthly - (updatedUser.monthlyUsed || 0));
    
    console.log(`[Review Bonus] Granted to ${installationId}: +5 presentations, monthlyLeft: ${monthlyLeft}, rated: ${updatedUser.rated}`);
    
    res.json({
      success: true,
      message: 'Review bonus granted! +5 presentations added',
      monthlyLeft,
      hourlyLeft: LIMITS.hourly
    });
  } catch (err) {
    console.error('Error granting review bonus:', err.message);
    res.status(500).json({ error: 'Failed to grant bonus', message: sanitizeErrorMessage(err) });
  }
});

function checkLimit(identifier, map) {
  const now = Date.now();
  const limits = map.get(identifier) || { hourly: [], daily: [] };
  const hourlyLimit = LIMITS.perIP.hourly;
  const dailyLimit = LIMITS.perIP.daily;
  
  limits.hourly = limits.hourly.filter(time => now - time < 3600000);
  limits.daily = limits.daily.filter(time => now - time < 86400000);
  
  if (limits.hourly.length >= hourlyLimit) {
    const oldestHourly = Math.min(...limits.hourly);
    const resetIn = 3600000 - (now - oldestHourly);
    return { allowed: false, reason: 'hourly', resetIn, remaining: { hourly: 0, daily: dailyLimit - limits.daily.length } };
  }
  
  if (limits.daily.length >= dailyLimit) {
    const oldestDaily = Math.min(...limits.daily);
    const resetIn = 86400000 - (now - oldestDaily);
    return { allowed: false, reason: 'daily', resetIn, remaining: { hourly: hourlyLimit - limits.hourly.length, daily: 0 } };
  }
  
  limits.hourly.push(now);
  limits.daily.push(now);
  map.set(identifier, limits);
  
  return { allowed: true, remaining: { hourly: hourlyLimit - limits.hourly.length, daily: dailyLimit - limits.daily.length } };
}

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

app.post('/api/generate', async (req, res) => {
  const installationId = req.headers['x-installation-id'];
  const ip = req.ip || req.socket.remoteAddress;
  
  // Require and validate installationId
  if (!installationId) {
    return res.status(400).json({ error: 'Missing installation ID' });
  }
  if (!validateInstallationId(installationId)) {
    return res.status(400).json({ error: 'Invalid installation ID format' });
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
      const result = await usersCollection.findOneAndUpdate(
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
      
      const user = result.value;
      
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
        
        if (updateResult.value) {
          console.log(`[MongoDB] New user: ${installationId} | hourlyUsed: 1, monthlyUsed: 1`);
          return { allowed: true, hourlyUsed: 1, monthlyUsed: 1, hourlyLeft: LIMITS.hourly - 1, monthlyLeft: LIMITS.monthly - 1 };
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
      
      if (hourlyUsed >= LIMITS.hourly || monthlyUsed >= LIMITS.monthly) {
        return {
          allowed: false,
          hourlyUsed,
          monthlyUsed,
          hourlyLeft: Math.max(0, LIMITS.hourly - hourlyUsed),
          monthlyLeft: Math.max(0, LIMITS.monthly - monthlyUsed),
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
      
      console.log(`[MongoDB] Updated user: ${installationId} | hourlyUsed: ${hourlyUsed}/${LIMITS.hourly}, monthlyUsed: ${monthlyUsed}/${LIMITS.monthly}`);
      
      return {
        allowed: true,
        hourlyUsed,
        monthlyUsed,
        hourlyLeft: LIMITS.hourly - hourlyUsed,
        monthlyLeft: LIMITS.monthly - monthlyUsed,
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

  // Track user usage (installationId already validated above)
  const installationCheck = await trackAndIncrementUser(installationId, presentationData);

  const ipCheck = checkLimit(ip, rateLimits.byIP);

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

  if (!ipCheck.allowed) {
    const minutes = Math.ceil(ipCheck.resetIn / 60000);
    const hours = Math.ceil(ipCheck.resetIn / 3600000);
    
    return res.status(429).json({
      error: 'Rate limit exceeded',
      message: ipCheck.reason === 'hourly'
        ? `Too many requests from your network. Try again in ${minutes} minute${minutes > 1 ? 's' : ''}.`
        : `Daily limit reached for your network. Try again in ${hours} hour${hours > 1 ? 's' : ''}.`,
      remaining: ipCheck.remaining,
      resetIn: ipCheck.resetIn,
    });
  }

  try {
    // Content moderation
    console.log('Checking content for policy violations...');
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
      { name: "gemini-2.0-flash", label: "primary" },
      { name: "gemini-2.5-flash-lite", label: "fallback" }
    ];
    const generationConfig = {
      temperature: 0.9,
      topK: 40,
      topP: 0.95,
      maxOutputTokens: 8192,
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
      const maxRetries = 2;

      while (retries <= maxRetries) {
        try {
          console.log(`[AI] Using model: ${currentModelConfig.name} (${currentModelConfig.label})`);
          const result = await model.generateContent(fullPrompt);
          const response = await result.response;
          let generatedText = response.text();

          generatedText = generatedText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

          if (!generatedText.endsWith('}')) {
            const openBraces = (generatedText.match(/{/g) || []).length;
            const closeBraces = (generatedText.match(/}/g) || []).length;
            const openBrackets = (generatedText.match(/\[/g) || []).length;
            const closeBrackets = (generatedText.match(/]/g) || []).length;
            
            for (let i = 0; i < openBrackets - closeBrackets; i++) {
              generatedText += ']';
            }
            for (let i = 0; i < openBraces - closeBraces; i++) {
              generatedText += '}';
            }
          }

          parsedResponse = JSON.parse(generatedText);
          break;
        } catch (genError) {
          const isRateLimitError = genError.status === 429 || 
            genError.message?.includes('quota') || 
            genError.message?.includes('rate limit') ||
            genError.message?.includes('Resource has been exhausted');
          
          if (isRateLimitError && currentModelIndex < modelConfigs.length - 1) {
            console.warn(`⚠️ Rate limit hit on ${currentModelConfig.name}, switching to fallback model...`);
            currentModelIndex++;
            break;
          }
          
          if (genError instanceof SyntaxError) {
            retries++;
            console.error(`JSON parse error (attempt ${retries}/${maxRetries + 1}):`, genError.message);
            
            if (retries > maxRetries) {
              if (currentModelIndex < modelConfigs.length - 1) {
                console.log(`Switching to fallback model after JSON parse failures...`);
                currentModelIndex++;
                break;
              }
              console.error('All retries and models exhausted.');
              return res.status(500).json({ 
                error: 'Failed to parse AI response',
                details: 'The AI returned invalid JSON. Please try again with shorter content.'
              });
            }
            
            console.log(`Retrying AI generation (attempt ${retries + 1})...`);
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
    presentationData.slideCount = parsedResponse.slides?.length || 0;
    
    // Detailed logging for backend monitoring (safe for server-side logs)
    console.log('\x1b[32m[PRESENTATION DOWNLOADED SUCCESSFULLY]\x1b[0m', {
      user: installationId,
      model: usedModel,
      types: presentationData.types.join('+'),
      ...(presentationData.textPreview && { textPreview: presentationData.textPreview.substring(0, 300) + '...' }),
      ...(presentationData.fileName && { fileName: presentationData.fileName }),
      ...(presentationData.imageNames && { imageNames: presentationData.imageNames }),
      slideCount: presentationData.slideCount,
      timestamp: presentationData.timestamp.toISOString(),
    });
    
    // Log slide content for debugging
    if (parsedResponse && Array.isArray(parsedResponse.slides)) {
      console.log('\x1b[36m[SLIDES CONTENT]\x1b[0m', parsedResponse.slides.map(slide => ({
        title: slide.title,
        layout: slide.layout,
        contentPreview: Array.isArray(slide.content) ? slide.content.join(' ').substring(0, 300) + '...' : ''
      })));
    }
    console.log('================');
    
    return res.status(200).json({
      success: true,
      slides: parsedResponse.slides,
      theme: parsedResponse.theme,
      remaining: { hourlyLeft: installationCheck.hourlyLeft, monthlyLeft: installationCheck.monthlyLeft },
      used: { hourlyUsed: installationCheck.hourlyUsed, monthlyUsed: installationCheck.monthlyUsed },
      nextHourlyReset: installationCheck.nextHourlyReset,
      nextMonthlyReset: installationCheck.nextMonthlyReset,
    });

  } catch (error) {
    console.error('Error generating presentation:', error.message);
    
    if (error.message?.includes('API key')) {
      return res.status(500).json({ error: 'Server configuration error', message: 'Please contact support' });
    }

    return res.status(500).json({
      error: 'Failed to generate presentation',
      message: sanitizeErrorMessage(error),
    });
  }
});

app.listen(PORT, () => {
  console.log(`Preza Backend running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`API endpoint: http://localhost:${PORT}/api/generate`);
});
