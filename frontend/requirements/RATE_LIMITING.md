# User Rate Limiting Implementation

## Recommended Setup: Installation ID + IP Fallback

This provides good protection without requiring user login.

### Frontend Changes

#### 1. Update geminiClient.ts

```typescript
// src/lib/geminiClient.ts
export class GeminiClient {
  private apiKey: string;
  private backendUrl: string = 'https://your-app.vercel.app/api/generate'; // Update with your URL

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  private async getInstallationId(): Promise<string> {
    return new Promise((resolve) => {
      chrome.storage.local.get(['installationId'], (result) => {
        if (result.installationId) {
          resolve(result.installationId);
        } else {
          const newId = crypto.randomUUID();
          chrome.storage.local.set({ installationId: newId });
          resolve(newId);
        }
      });
    });
  }

  async generateSlidesFromText(
    text: string,
    images?: string[]
  ): Promise<GeminiResponse> {
    const installationId = await this.getInstallationId();

    const response = await fetch(this.backendUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Installation-ID': installationId,
      },
      body: JSON.stringify({
        text,
        images,
        hasImages: !!images && images.length > 0,
        imageCount: images?.length || 0,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      
      // Handle rate limit errors with user-friendly message
      if (response.status === 429) {
        throw new Error(error.message || 'Rate limit exceeded. Please try again later.');
      }
      
      throw new Error(error.error || 'Failed to generate presentation');
    }

    const data = await response.json();
    return data;
  }
}
```

### Backend Implementation

#### backend/api/generate.js

```javascript
import { GoogleGenerativeAI } from '@google/generative-ai';

// In-memory rate limiting (use Redis/database for production)
const rateLimits = {
  byInstallation: new Map(),
  byIP: new Map(),
};

// Configuration
const LIMITS = {
  hourly: 5,      // 5 presentations per hour
  daily: 20,      // 20 presentations per day
};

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
  
  // Check limits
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

export default async function handler(req, res) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Installation-ID');
  
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Clean old entries periodically
  if (Math.random() < 0.1) { // 10% of requests
    cleanOldEntries(rateLimits.byInstallation);
    cleanOldEntries(rateLimits.byIP);
  }

  // Get identifiers
  const installationId = req.headers['x-installation-id'];
  const ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

  // Check rate limits (check both, use most restrictive)
  const installationCheck = installationId 
    ? checkLimit(installationId, rateLimits.byInstallation)
    : { allowed: true };
  
  const ipCheck = checkLimit(ip, rateLimits.byIP);

  // If either limit is exceeded, deny
  if (!installationCheck.allowed) {
    const hours = Math.ceil(installationCheck.resetIn / 3600000);
    const minutes = Math.ceil(installationCheck.resetIn / 60000);
    
    return res.status(429).json({
      error: 'Rate limit exceeded',
      message: installationCheck.reason === 'hourly'
        ? `You've reached the hourly limit (${LIMITS.hourly} presentations). Try again in ${minutes} minutes.`
        : `You've reached the daily limit (${LIMITS.daily} presentations). Try again in ${hours} hours.`,
      remaining: installationCheck.remaining,
      resetIn: installationCheck.resetIn,
    });
  }

  if (!ipCheck.allowed) {
    const hours = Math.ceil(ipCheck.resetIn / 3600000);
    const minutes = Math.ceil(ipCheck.resetIn / 60000);
    
    return res.status(429).json({
      error: 'Rate limit exceeded',
      message: ipCheck.reason === 'hourly'
        ? `Too many requests from your network. Try again in ${minutes} minutes.`
        : `Daily limit reached for your network. Try again in ${hours} hours.`,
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

    // Call Gemini API
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    // Your existing Gemini prompt logic here
    const result = await model.generateContent({
      contents: [{ 
        role: "user", 
        parts: [{ text: `Generate presentation JSON from: ${text}` }] 
      }]
    });

    const response = await result.response;
    const generatedText = response.text();

    return res.status(200).json({
      success: true,
      data: JSON.parse(generatedText),
      remaining: Math.min(installationCheck.remaining, ipCheck.remaining),
    });

  } catch (error) {
    console.error('Error generating presentation:', error);
    return res.status(500).json({
      error: 'Failed to generate presentation',
      message: error.message,
    });
  }
}
```

### User Experience Enhancements

#### Show remaining presentations to users:

```typescript
// In App.tsx, show limits
const [limits, setLimits] = useState({ hourly: 5, daily: 20 });

// After successful generation, update from response
if (response.remaining) {
  setLimits(response.remaining);
}

// Display in UI
<p className="text-sm text-gray-600">
  Remaining: {limits.hourly}/5 this hour, {limits.daily}/20 today
</p>
```

## Summary

**Limits:**
- ✅ 5 presentations per hour per user
- ✅ 20 presentations per day per user
- ✅ Tracked by both installation ID and IP

**Protection:**
- ✅ Prevents abuse
- ✅ No login required
- ✅ User-friendly error messages
- ✅ Shows remaining quota

**Cost Estimate:**
- 100 users × 20 presentations/day = 2,000 requests/day
- Within Gemini free tier (1,500/day) initially
- May need $20-50/month if growing beyond that

This keeps it simple for users while protecting your API key! 🎯
