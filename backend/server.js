import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize OpenAI for content moderation
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'sk-dummy-key-for-free-moderation'
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// In-memory rate limiting (use Redis for production scaling)
const rateLimits = {
  byInstallation: new Map(),
  byIP: new Map(),
};

// Rate limit configuration
const LIMITS = {
  hourly: 5,      // 5 presentations per hour
  daily: 20,      // 20 presentations per day
};

// Content moderation function
async function moderateContent(text) {
  try {
    // OpenAI Moderation API is FREE and doesn't require a paid account
    const moderation = await openai.moderations.create({
      input: text.substring(0, 32000) // API limit
    });

    const results = moderation.results[0];
    
    // Check if content is flagged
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
    console.error('Moderation API error:', error);
    // If moderation fails, allow content (fail-open) but log it
    return { 
      safe: true, 
      flagged: false, 
      error: 'Moderation check failed, proceeding with caution' 
    };
  }
}

// Gemini prompt system
function getSystemPrompt(config) {
  const { hasImages, imageCount } = config;

  return `You are a professional presentation designer. Create a visually stunning, engaging presentation${hasImages ? ' incorporating the provided images' : ''}.

Output a JSON object with this EXACT structure:
{
  "theme": {
    "primaryColor": "#HEXCOLOR",
    "secondaryColor": "#HEXCOLOR",
    "accentColor": "#HEXCOLOR",
    "textColor": "#HEXCOLOR"
  },
  "slides": [
    {
      "title": "Slide Title",
      "layout": "title_slide" | "bullet_points" | "two_column" | "quote" | "big_number" | "image_text" | "image_full" | "conclusion" | "questions",
      "content": ["Point 1", "Point 2"],
      "useImage": true,
      "imageIndex": 0,
      "emphasis": "title" | "content" | "balanced",
      "speakerNotes": "Detailed notes"
    }
  ]
}

CRITICAL REQUIREMENTS:
- Return ONLY valid JSON. No markdown blocks. No explanations. No additional text.
- ENSURE EXCELLENT CONTRAST: If primaryColor/secondaryColor are dark, textColor must be light (white/light gray). If backgrounds are light, textColor must be dark (black/dark gray).
- Text must be easily readable on all slide backgrounds.
- Follow WCAG AAA contrast guidelines (contrast ratio of at least 7:1 for normal text).`;
}

function getUserPrompt(text, config) {
  const { hasImages, imageCount } = config;
  return `Create a visually engaging presentation from this content:\n\n${text}${hasImages ? `\n\nYou have ${imageCount} images to incorporate.` : ''}`;
}

function cleanOldEntries(map) {
  const now = Date.now();
  for (const [key, value] of map.entries()) {
    value.hourly = value.hourly.filter(time => now - time < 3600000);
    value.daily = value.daily.filter(time => now - time < 86400000);
    
    if (value.hourly.length === 0 && value.daily.length === 0) {
      map.delete(key);
    }
  }
}

function checkLimit(identifier, map) {
  const now = Date.now();
  const limits = map.get(identifier) || { hourly: [], daily: [] };
  
  // Clean old requests
  limits.hourly = limits.hourly.filter(time => now - time < 3600000);
  limits.daily = limits.daily.filter(time => now - time < 86400000);
  
  // Check hourly limit
  if (limits.hourly.length >= LIMITS.hourly) {
    const oldestHourly = Math.min(...limits.hourly);
    const resetIn = 3600000 - (now - oldestHourly);
    return {
      allowed: false,
      reason: 'hourly',
      resetIn,
      remaining: { hourly: 0, daily: LIMITS.daily - limits.daily.length }
    };
  }
  
  // Check daily limit
  if (limits.daily.length >= LIMITS.daily) {
    const oldestDaily = Math.min(...limits.daily);
    const resetIn = 86400000 - (now - oldestDaily);
    return {
      allowed: false,
      reason: 'daily',
      resetIn,
      remaining: { hourly: LIMITS.hourly - limits.hourly.length, daily: 0 }
    };
  }
  
  // Add new request
  limits.hourly.push(now);
  limits.daily.push(now);
  map.set(identifier, limits);
  
  return {
    allowed: true,
    remaining: {
      hourly: LIMITS.hourly - limits.hourly.length,
      daily: LIMITS.daily - limits.daily.length
    }
  };
}

// Health check endpoint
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

// Main API endpoint
app.post('/api/generate', async (req, res) => {
  // Clean old entries periodically (10% of requests)
  if (Math.random() < 0.1) {
    cleanOldEntries(rateLimits.byInstallation);
    cleanOldEntries(rateLimits.byIP);
  }

  // Get identifiers
  const installationId = req.headers['x-installation-id'];
  const ip = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || req.socket.remoteAddress;

  // Check rate limits
  const installationCheck = installationId 
    ? checkLimit(installationId, rateLimits.byInstallation)
    : { allowed: true, remaining: { hourly: LIMITS.hourly, daily: LIMITS.daily } };
  
  const ipCheck = checkLimit(ip, rateLimits.byIP);

  // If either limit is exceeded, deny
  if (!installationCheck.allowed) {
    const minutes = Math.ceil(installationCheck.resetIn / 60000);
    const hours = Math.ceil(installationCheck.resetIn / 3600000);
    
    return res.status(429).json({
      error: 'Rate limit exceeded',
      message: installationCheck.reason === 'hourly'
        ? `You've reached the hourly limit (${LIMITS.hourly} presentations). Try again in ${minutes} minute${minutes > 1 ? 's' : ''}.`
        : `You've reached the daily limit (${LIMITS.daily} presentations). Try again in ${hours} hour${hours > 1 ? 's' : ''}.`,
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

    // Validation
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Invalid input: text is required' });
    }

    if (text.length > 100000) {
      return res.status(400).json({ error: 'Text too long (max 100,000 characters)' });
    }

    // CONTENT MODERATION CHECK
    console.log('🛡️ Checking content for policy violations...');
    const moderationResult = await moderateContent(text);
    
    if (!moderationResult.safe) {
      console.warn('⚠️ Content flagged:', moderationResult.reason);
      return res.status(400).json({
        error: 'Content Policy Violation',
        message: 'Your content appears to violate our acceptable use policy. Please ensure your content is appropriate and does not contain harmful, illegal, or offensive material.',
        details: moderationResult.categories
      });
    }

    console.log('✅ Content passed moderation');

    if (!process.env.GEMINI_API_KEY) {
      console.error('GEMINI_API_KEY not configured');
      return res.status(500).json({ error: 'Server configuration error' });
    }

    // Initialize Gemini
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ 
      model: "gemini-2.5-pro",
      generationConfig: {
        temperature: 0.9,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 8192,
      },
    });

    // Build prompt
    const config = { hasImages: hasImages || false, imageCount: imageCount || 0 };
    const systemPrompt = getSystemPrompt(config);
    const userPrompt = getUserPrompt(text, config);
    const fullPrompt = `${systemPrompt}\n\n${userPrompt}`;

    // Call Gemini API
    const result = await model.generateContent(fullPrompt);
    const response = await result.response;
    let generatedText = response.text();

    // Clean response (remove markdown if present)
    generatedText = generatedText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

    // Parse JSON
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

    // Return success with remaining limits
    return res.status(200).json({
      success: true,
      slides: parsedResponse.slides,
      theme: parsedResponse.theme,
      remaining: {
        hourly: Math.min(installationCheck.remaining.hourly, ipCheck.remaining.hourly),
        daily: Math.min(installationCheck.remaining.daily, ipCheck.remaining.daily),
      },
    });

  } catch (error) {
    console.error('Error generating presentation:', error);
    
    // Handle specific Gemini errors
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

// Start server
app.listen(PORT, () => {
  console.log(`✅ Preza Backend running on port ${PORT}`);
  console.log(`🔗 Health check: http://localhost:${PORT}/health`);
  console.log(`🚀 API endpoint: http://localhost:${PORT}/api/generate`);
});
