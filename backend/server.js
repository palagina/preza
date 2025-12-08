import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';
import { getSystemPrompt, getUserPrompt } from './prompts.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Security headers
app.use(helmet({
  contentSecurityPolicy: false, // Disable for API
  crossOriginEmbedderPolicy: false
}));

// Initialize OpenAI for content moderation
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'sk-dummy-key-for-free-moderation'
});

// Middleware
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'https://preza.onrender.com',
  'https://preza-frontend.onrender.com',
  'chrome-extension://jknpnodnikhjihaejobkgmnfnghejeik'
];

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps, curl, or Postman)
    if (!origin) return callback(null, true);
    
    // Check if origin matches allowed patterns
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else if (origin && origin.startsWith('chrome-extension://')) {
      // Allow any chrome extension for development
      callback(null, true);
    } else {
      console.error('CORS blocked origin:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));
app.use(express.json({ limit: '50mb' }));

// Add request ID for logging
app.use((req, res, next) => {
  req.id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  next();
});

// In-memory rate limiting (use Redis for production scaling)
const rateLimits = {
  byInstallation: new Map(),
  byIP: new Map(),
  adminAttempts: new Map(), // Track failed admin auth attempts
};

// Rate limit configuration
const LIMITS = {
  hourly: 5,
  monthly: 15,
  perIP: {
    hourly: 10,
    daily: 15,
  }
};

// Content moderation function
async function moderateContent(text) {
  // Skip moderation if no valid API key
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
    if (error.status === 429) {
      console.error('⚠️ OpenAI rate limit exceeded. Consider upgrading your OpenAI account or reducing moderation calls.');
    } else if (error.status === 401) {
      console.error('⚠️ OpenAI API key is invalid or expired. Please check your OPENAI_API_KEY.');
    }
    return { 
      safe: true, 
      flagged: false, 
      error: 'Moderation check failed, proceeding with caution' 
    };
  }
}

// Rate limiting utilities
function cleanOldEntries(map) {
  const now = Date.now();
  for (const [key, value] of map.entries()) {
    value.hourly = value.hourly.filter(time => now - time < 3600000);
    value.daily = value.daily.filter(time => now - time < 86400000);
    value.monthly = value.monthly.filter(time => now - time < 2592000000);
    
    if (value.hourly.length === 0 && value.daily.length === 0 && value.monthly.length === 0) {
      map.delete(key);
    }
  }
}

function checkLimit(identifier, map, isIP = false) {
  const now = Date.now();
  const limits = map.get(identifier) || { hourly: [], daily: [], monthly: [] };
  
  const hourlyLimit = isIP ? LIMITS.perIP.hourly : LIMITS.hourly;
  const dailyLimit = isIP ? LIMITS.perIP.daily : null;
  const monthlyLimit = isIP ? null : LIMITS.monthly;
  
  limits.hourly = limits.hourly.filter(time => now - time < 3600000);
  limits.daily = limits.daily.filter(time => now - time < 86400000);
  limits.monthly = limits.monthly.filter(time => now - time < 2592000000);
  
  if (limits.hourly.length >= hourlyLimit) {
    const oldestHourly = Math.min(...limits.hourly);
    const resetIn = 3600000 - (now - oldestHourly);
    return {
      allowed: false,
      reason: 'hourly',
      resetIn,
      remaining: { 
        hourly: 0, 
        daily: dailyLimit ? dailyLimit - limits.daily.length : null,
        monthly: monthlyLimit ? monthlyLimit - limits.monthly.length : null
      }
    };
  }
  
  if (dailyLimit && limits.daily.length >= dailyLimit) {
    const oldestDaily = Math.min(...limits.daily);
    const resetIn = 86400000 - (now - oldestDaily);
    return {
      allowed: false,
      reason: 'daily',
      resetIn,
      remaining: { 
        hourly: hourlyLimit - limits.hourly.length, 
        daily: 0,
        monthly: null
      }
    };
  }
  
  if (monthlyLimit && limits.monthly.length >= monthlyLimit) {
    const oldestMonthly = Math.min(...limits.monthly);
    const resetIn = 2592000000 - (now - oldestMonthly);
    return {
      allowed: false,
      reason: 'monthly',
      resetIn,
      remaining: { 
        hourly: hourlyLimit - limits.hourly.length, 
        daily: null,
        monthly: 0
      }
    };
  }
  
  limits.hourly.push(now);
  if (dailyLimit) limits.daily.push(now);
  if (monthlyLimit) limits.monthly.push(now);
  map.set(identifier, limits);
  
  const oldestHourly = limits.hourly.length > 0 ? Math.min(...limits.hourly) : now;
  const oldestMonthly = limits.monthly.length > 0 ? Math.min(...limits.monthly) : now;
  
  return {
    allowed: true,
    remaining: {
      hourly: hourlyLimit - limits.hourly.length,
      daily: dailyLimit ? dailyLimit - limits.daily.length : null,
      monthly: monthlyLimit ? monthlyLimit - limits.monthly.length : null
    },
    nextReset: {
      hourly: oldestHourly + 3600000,
      monthly: monthlyLimit ? oldestMonthly + 2592000000 : null
    }
  };
}

app.get('/', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'Preza Backend API',
    version: '1.0.0'
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'healthy' });
});

// Admin authentication middleware
function authenticateAdmin(req, res, next) {
  const adminKey = req.body?.adminKey || req.headers['x-admin-key'];
  const ip = req.ip || req.socket.remoteAddress;
  
  // Check for brute force attempts
  const now = Date.now();
  const attempts = rateLimits.adminAttempts.get(ip) || [];
  const recentAttempts = attempts.filter(time => now - time < 3600000); // Last hour
  
  if (recentAttempts.length >= 5) {
    console.warn(`🚨 Too many failed admin attempts from IP: ${ip}`);
    return res.status(429).json({ 
      error: 'Too many failed attempts. Try again in 1 hour.' 
    });
  }
  
  if (!process.env.ADMIN_KEY) {
    console.error('⚠️ ADMIN_KEY not configured in environment');
    return res.status(500).json({ error: 'Admin functionality not configured' });
  }
  
  if (!adminKey || adminKey !== process.env.ADMIN_KEY) {
    // Record failed attempt
    recentAttempts.push(now);
    rateLimits.adminAttempts.set(ip, recentAttempts);
    console.warn(`❌ Unauthorized admin access attempt from IP: ${ip}`);
    return res.status(403).json({ error: 'Unauthorized' });
  }
  
  // Clear failed attempts on successful auth
  rateLimits.adminAttempts.delete(ip);
  console.log(`✅ Admin authenticated from IP: ${ip}`);
  next();
}

// Admin endpoint to reset limits for a user
app.post('/api/admin/reset-limit', authenticateAdmin, (req, res) => {
  const { installationId } = req.body;
  
  if (!installationId) {
    return res.status(400).json({ error: 'installationId required' });
  }
  
  // Remove the user's rate limit data
  rateLimits.byInstallation.delete(installationId);
  
  console.log(`📝 Admin reset limit for user: ${installationId}`);
  
  res.json({ 
    success: true, 
    message: `Limit reset for user ${installationId}`,
    newLimits: {
      hourly: LIMITS.hourly,
      monthly: LIMITS.monthly
    }
  });
});

// Admin endpoint to view all rate limits
app.get('/api/admin/limits', authenticateAdmin, (req, res) => {
  const users = Array.from(rateLimits.byInstallation.entries()).map(([id, limits]) => ({
    installationId: id,
    hourly: limits.hourly.length,
    monthly: limits.monthly.length,
    oldestRequest: limits.monthly.length > 0 ? new Date(Math.min(...limits.monthly)).toISOString() : null
  }));
  
  res.json({ 
    totalUsers: users.length,
    users 
  });
});

app.post('/api/generate', async (req, res) => {
  if (Math.random() < 0.1) {
    cleanOldEntries(rateLimits.byInstallation);
    cleanOldEntries(rateLimits.byIP);
  }

  const installationId = req.headers['x-installation-id'];
  const ip = req.ip || req.socket.remoteAddress;

  const installationCheck = installationId 
    ? checkLimit(installationId, rateLimits.byInstallation, false)
    : { allowed: true, remaining: { hourly: LIMITS.hourly, daily: null, monthly: LIMITS.monthly } };
  
  const ipCheck = checkLimit(ip, rateLimits.byIP, true);
  
  if (!installationCheck.allowed) {
    const minutes = Math.ceil(installationCheck.resetIn / 60000);
    const hours = Math.ceil(installationCheck.resetIn / 3600000);
    const days = Math.ceil(installationCheck.resetIn / 86400000);
    
    return res.status(429).json({
      error: 'Rate limit exceeded',
      message: installationCheck.reason === 'hourly'
        ? `You've reached your hourly limit (${LIMITS.hourly} presentations). Try again in ${minutes} minute${minutes > 1 ? 's' : ''}.`
        : `You've reached your monthly limit (${LIMITS.monthly} presentations). Try again in ${days} day${days > 1 ? 's' : ''}.`,
      remaining: installationCheck.remaining,
      resetIn: installationCheck.resetIn,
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
    const { text, images, hasImages, imageCount } = req.body;

    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Invalid input: text is required' });
    }

    if (text.length > 100000) {
      return res.status(400).json({ error: 'Text too long (max 100,000 characters)' });
    }

    console.log('Checking content for policy violations...');
    const moderationResult = await moderateContent(text);
    
    if (moderationResult.error) {
      console.log('⚠️ Moderation skipped:', moderationResult.error);
    } else if (!moderationResult.safe) {
      console.warn('Content flagged:', moderationResult.reason);
      return res.status(400).json({
        error: 'Content Policy Violation',
        message: 'Your content appears to violate our acceptable use policy. Please ensure your content is appropriate and does not contain harmful, illegal, or offensive material.',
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
    const model = genAI.getGenerativeModel({ 
      model: "gemini-2.0-flash",
      generationConfig: {
        temperature: 0.9,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 8192,
      },
    });

    const config = { hasImages: hasImages || false, imageCount: imageCount || 0 };
    const systemPrompt = getSystemPrompt(config);
    const userPrompt = getUserPrompt(text, config);
    const fullPrompt = `${systemPrompt}\n\n${userPrompt}`;

    const result = await model.generateContent(fullPrompt);
    const response = await result.response;
    let generatedText = response.text();

    generatedText = generatedText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

    let parsedResponse;
    try {
      parsedResponse = JSON.parse(generatedText);
    } catch (parseError) {
      console.error('JSON parse error:', parseError);
      console.error('Generated text:', generatedText);
      return res.status(500).json({ 
        error: 'Failed to parse AI response',
        details: 'The AI returned invalid JSON'
      });
    }

    // Log only the user input (text or file name)
    let inputSummary = '';
    if (typeof text === 'string' && text.length < 1000) {
      inputSummary = text;
    } else if (req.body.fileName) {
      inputSummary = `[file upload] ${req.body.fileName}`;
    } else if (typeof text === 'string') {
      inputSummary = text.slice(0, 1000) + (text.length > 1000 ? '...' : '');
    } else {
      inputSummary = '[unknown input]';
    }
    // Green log for successful presentation download
    console.log('\x1b[32m[PRESENTATION DOWNLOADED SUCCESSFULLY]\x1b[0m', {
      user: installationId || ip,
      input: inputSummary,
      slideCount: parsedResponse.slides?.length,
      timestamp: new Date().toISOString(),
    });
    // Log the full content of slides
    if (parsedResponse && Array.isArray(parsedResponse.slides)) {
      console.log('\x1b[36m[SLIDES CONTENT]\x1b[0m', parsedResponse.slides.map(slide => slide.content));
    }
    console.log('================');
    
    return res.status(200).json({
      success: true,
      slides: parsedResponse.slides,
      theme: parsedResponse.theme,
      remaining: {
        hourly: Math.min(installationCheck.remaining.hourly, ipCheck.remaining.hourly),
        monthly: installationCheck.remaining.monthly,
      },
      nextReset: installationCheck.nextReset || { hourly: Date.now() + 3600000, monthly: Date.now() + 2592000000 },
    });

  } catch (error) {
    console.error('Error generating presentation:', error);
    
    if (error.message?.includes('API key')) {
      return res.status(500).json({
        error: 'API configuration error',
        message: 'Please contact support'
      });
    }

    return res.status(500).json({
      error: 'Failed to generate presentation',
      message: error.message || 'An unexpected error occurred',
    });
  }
});

app.listen(PORT, () => {
  console.log(`Preza Backend running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`API endpoint: http://localhost:${PORT}/api/generate`);
});
