# Backend Setup Guide - Free Vercel Deployment

## Why Use a Backend?

Your Gemini API key must be kept secret on a server, not in the extension. Users will call your backend, which calls Gemini API with your key.

## Quick Setup with Vercel (Free)

### Step 1: Create Backend Folder

```bash
mkdir backend
cd backend
npm init -y
npm install express cors dotenv @google/generative-ai
```

### Step 2: Create API Endpoint

Create `backend/api/generate.js`:

```javascript
import { GoogleGenerativeAI } from '@google/generative-ai';

// Rate limiting (simple in-memory, use Redis for production)
const rateLimits = new Map();

function checkRateLimit(identifier) {
  const now = Date.now();
  const limit = rateLimits.get(identifier) || [];
  
  // Remove requests older than 1 hour
  const recentRequests = limit.filter(time => now - time < 3600000);
  
  // Allow max 5 requests per hour per user
  if (recentRequests.length >= 5) {
    return false;
  }
  
  recentRequests.push(now);
  rateLimits.set(identifier, recentRequests);
  return true;
}

export default async function handler(req, res) {
  // CORS headers for Chrome Extension
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Rate limiting by IP
  const identifier = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
  if (!checkRateLimit(identifier)) {
    return res.status(429).json({ 
      error: 'Rate limit exceeded. Please try again in an hour.' 
    });
  }

  try {
    const { text, images } = req.body;

    if (!text || text.length > 50000) {
      return res.status(400).json({ error: 'Invalid input' });
    }

    // Your API key from environment variable (stored on Vercel)
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    // Call Gemini API (your existing logic)
    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text }] }]
    });

    const response = await result.response;
    return res.status(200).json({ 
      success: true, 
      data: response.text() 
    });

  } catch (error) {
    console.error('Error:', error);
    return res.status(500).json({ 
      error: 'Failed to generate presentation' 
    });
  }
}
```

### Step 3: Deploy to Vercel

```bash
# Install Vercel CLI
npm i -g vercel

# Login to Vercel
vercel login

# Deploy (from backend folder)
vercel

# Add environment variable
vercel env add GEMINI_API_KEY
# Paste your API key when prompted
```

### Step 4: Update Extension

Update your extension to call the backend instead of Gemini directly:

```typescript
// In geminiClient.ts
const BACKEND_URL = 'https://your-app.vercel.app/api/generate';

async generateSlidesFromText(text: string) {
  const response = await fetch(BACKEND_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text })
  });
  
  if (!response.ok) {
    throw new Error('Failed to generate presentation');
  }
  
  return await response.json();
}
```

## Cost Management Strategy

### Phase 1: Free (0-100 users)
- Use Gemini free tier (1500 req/day)
- Vercel free tier (unlimited serverless invocations)
- Strict rate limiting (5 req/hour per user)
- **Total cost: $0/month**

### Phase 2: Growth (100-1000 users)
- Monitor Gemini API usage
- May need to pay for Gemini (~$0.01 per request)
- Consider adding user accounts
- **Estimated cost: $50-200/month**

### Phase 3: Scale
- Add user authentication
- Implement freemium model:
  - Free: 3 presentations/day with ads
  - Premium: Unlimited for $5/month
- Use revenue to cover API costs

## Security Checklist

- ✅ API key stored as Vercel environment variable (never in code)
- ✅ Rate limiting implemented
- ✅ Input validation (max text length)
- ✅ CORS configured for your extension only (in production)
- ✅ Error handling (don't expose API key in errors)
- ✅ Logging for monitoring abuse

## Monitoring

Set up monitoring with Vercel Analytics (free):
- Track request volume
- Monitor errors
- Set up alerts for unusual activity

## When to Migrate

If daily requests exceed 1000, consider:
1. Adding user authentication
2. Implementing paid tiers
3. Switching to your own infrastructure
4. Caching common requests

## Vercel Free Tier Limits

- ✅ Unlimited serverless function invocations
- ✅ 100GB bandwidth/month
- ✅ Automatic HTTPS
- ✅ Global CDN
- ❌ Function timeout: 10 seconds (upgrade for longer)

This should handle hundreds of users for FREE! 🎉
