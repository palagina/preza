# Preza - Deployment Guide

Complete guide for deploying Preza Chrome Extension to the Chrome Web Store with backend on Vercel.

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Prerequisites](#prerequisites)
- [Backend Deployment](#backend-deployment)
- [Frontend Build](#frontend-build)
- [Chrome Web Store Submission](#chrome-web-store-submission)
- [Testing](#testing)
- [Monitoring](#monitoring)

## Architecture Overview

Preza uses a two-part architecture:

1. **Frontend (Chrome Extension)**
   - Runs in user's browser
   - Parses documents and images
   - Sends content to backend for AI processing
   - Generates PowerPoint files locally

2. **Backend (Vercel Serverless)**
   - Hosts Gemini API key securely
   - Implements rate limiting (5/hour, 20/day per user)
   - Tracks usage by Installation ID + IP
   - Returns presentation structure to frontend

## Prerequisites

### Required Accounts
- [x] Google Account (for Gemini API)
- [x] Vercel Account (free tier)
- [x] Google Developer Account ($5 one-time fee for Chrome Web Store)

### Required Tools
- Node.js 18+ and npm
- Vercel CLI: `npm install -g vercel`

### API Keys
- Gemini API key: https://aistudio.google.com/app/apikey

## Backend Deployment

### Step 1: Configure Backend

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` and add your Gemini API key:
```
GEMINI_API_KEY=your_actual_gemini_api_key_here
```

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Test Locally

```bash
npm run dev
```

The backend will be available at `http://localhost:3000`. Test with:

```bash
curl -X POST http://localhost:3000/api/generate \
  -H "Content-Type: application/json" \
  -H "X-Installation-ID: test-123" \
  -d '{"text": "Create a presentation about cats", "hasImages": false, "imageCount": 0}'
```

### Step 4: Deploy to Vercel

```bash
vercel login
vercel
```

Follow the prompts:
- **Set up and deploy?** Y
- **Which scope?** Select your account
- **Link to existing project?** N
- **Project name?** preza-backend (or your choice)
- **Directory?** ./ (current directory)
- **Override settings?** N

### Step 5: Add Environment Variables

```bash
vercel env add GEMINI_API_KEY
```

- **Environment value?** your_gemini_api_key_here
- **Which environments?** Production, Preview, Development (select all)

### Step 6: Deploy to Production

```bash
npm run deploy
```

Note your production URL (e.g., `https://preza-backend.vercel.app`).

## Frontend Build

### Step 1: Configure Frontend

```bash
cd .. # Return to root directory
cp .env.example .env
```

Edit `.env` and add your backend URL:
```
VITE_BACKEND_URL=https://your-backend-url.vercel.app
```

**IMPORTANT**: Remove any `VITE_GEMINI_API_KEY` from `.env` - it's no longer needed!

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Build Extension

```bash
npm run build
```

This creates a production-ready extension in the `dist` folder.

### Step 4: Test Build Locally

1. Open Chrome and go to `chrome://extensions/`
2. Enable "Developer mode" (top right toggle)
3. Click "Load unpacked"
4. Select the `dist` folder
5. Test the extension thoroughly

### Step 5: Create ZIP for Chrome Web Store

```bash
cd dist
zip -r ../preza-extension.zip .
cd ..
```

## Chrome Web Store Submission

### Step 1: Create Developer Account

1. Go to [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)
2. Pay the $5 one-time registration fee
3. Complete your developer profile

### Step 2: Prepare Store Assets

Create the following assets:

- **Icon 128x128**: `public/icons/icon128.png`
- **Screenshots** (1280x800 or 640x400):
  - Main interface screenshot
  - Presentation generation demo
  - Generated PowerPoint example
- **Promotional tile** (440x280, optional)
- **Store description** (see template below)

#### Store Description Template

**Short Description** (132 characters max):
```
Transform documents, images, and text into professional PowerPoint presentations using AI
```

**Full Description**:
```
Preza - Document to Presentation Converter

Instantly transform your documents, images, and text into stunning PowerPoint presentations powered by Google Gemini AI.

✨ KEY FEATURES:
• Support for PDF, DOCX, and image files (JPG, PNG, GIF, WebP)
• Intelligent slide layout selection (title, bullets, quotes, images, etc.)
• Professional design with AI-generated color themes
• Multi-language support (English, Russian, Spanish, German, French, Chinese, Japanese)
• Completely offline presentation generation - your files never leave your device

🎯 HOW IT WORKS:
1. Upload your documents or paste text
2. Let AI analyze and structure your content
3. Download your presentation in seconds

🔒 PRIVACY & SECURITY:
• All presentation generation happens locally in your browser
• Only text content is sent to our secure backend for AI analysis
• Images remain on your device
• No data storage or tracking

⚡ RATE LIMITS:
• 5 presentations per hour
• 20 presentations per day
• Fair usage to ensure quality service for all users

📱 PERFECT FOR:
• Students creating study presentations
• Professionals transforming reports into slides
• Teachers developing lesson materials
• Anyone who needs quick, beautiful presentations

🌍 LANGUAGES:
English, Русский, Español, Deutsch, Français, 中文, 日本語

Get started now and transform the way you create presentations!
```

### Step 3: Submit Extension

1. Go to [Developer Dashboard](https://chrome.google.com/webstore/devconsole)
2. Click "New Item"
3. Upload `preza-extension.zip`
4. Fill in all required fields:
   - **Name**: Preza - Document to Presentation Converter
   - **Summary**: Transform documents into PowerPoint presentations using AI
   - **Category**: Productivity
   - **Language**: English (and add other languages if you have translations)
5. Upload screenshots and promotional images
6. Add privacy policy URL (see Privacy Policy section below)
7. Complete justification for permissions:
   - `storage`: "Store user preferences and installation ID for rate limiting"
   - `sidePanel`: "Provide dedicated workspace for file uploads and generation"
8. Submit for review

### Privacy Policy

You need to host a privacy policy. Here's a template:

**Privacy Policy for Preza**

**Effective Date**: [Current Date]

**Data Collection**:
- We collect an anonymous installation ID to implement fair usage rate limiting
- We temporarily process text content through our secure backend for AI analysis
- We DO NOT store any of your documents or generated presentations

**Data Usage**:
- Installation ID: Used solely for rate limiting (5 presentations/hour, 20/day)
- Text content: Sent to Google Gemini API for presentation structure generation
- Images: Never sent to our servers; processed locally in your browser

**Third-Party Services**:
- Google Gemini API: Processes text to generate presentation structures
- Vercel: Hosts our secure backend infrastructure

**Data Storage**:
- We DO NOT store any user data
- All presentation generation happens in your browser
- Text sent for AI processing is not logged or stored

**Contact**:
[Your Contact Email]

Host this on a public URL (GitHub Pages, your website, etc.) and add the URL to the Chrome Web Store listing.

## Testing

### Pre-Deployment Checklist

Backend:
- [ ] Backend deployed to Vercel
- [ ] Environment variables set
- [ ] Test API endpoint with curl
- [ ] Verify rate limiting works
- [ ] Check CORS headers

Frontend:
- [ ] Build completes without errors
- [ ] VITE_BACKEND_URL is set correctly
- [ ] No VITE_GEMINI_API_KEY in production .env
- [ ] Load unpacked extension works
- [ ] Test with PDF, DOCX, and images
- [ ] Test rate limiting (make 6+ requests)
- [ ] Verify all 7 languages work
- [ ] Check presentation generation
- [ ] Test download functionality

### Post-Deployment Testing

After Chrome Web Store approval:
- [ ] Install from Chrome Web Store
- [ ] Test on fresh browser profile
- [ ] Verify rate limiting
- [ ] Check all features
- [ ] Monitor Vercel logs for errors

## Monitoring

### Vercel Dashboard

Monitor your backend:
1. Go to https://vercel.com/dashboard
2. Select your project
3. View:
   - **Deployments**: Check deployment status
   - **Functions**: Monitor serverless function performance
   - **Logs**: Debug errors
   - **Analytics**: Track usage (paid feature)

### Chrome Web Store Dashboard

Track extension metrics:
1. Go to [Developer Dashboard](https://chrome.google.com/webstore/devconsole)
2. Select your extension
3. View:
   - **Stats**: Installations, impressions, users
   - **Reviews**: User feedback
   - **Crash Reports**: Extension errors

### Rate Limit Monitoring

To monitor rate limit usage, check Vercel function logs for:
- `429` status codes (rate limit exceeded)
- Installation IDs hitting limits
- Patterns of abuse

### Gemini API Usage

Monitor API usage:
1. Go to [Google AI Studio](https://aistudio.google.com/)
2. Check your quota usage
3. Free tier: 1,500 requests/day

If you exceed free tier, consider:
- Upgrading to paid tier
- Reducing rate limits
- Implementing waitlists

## Troubleshooting

### Backend Issues

**Problem**: CORS errors
```javascript
// In backend/api/generate.js, restrict origin:
res.setHeader('Access-Control-Allow-Origin', 'chrome-extension://YOUR_EXTENSION_ID');
```

**Problem**: Rate limit not working
- Check Installation ID is being sent
- Verify in-memory Map persists between requests
- Consider upgrading to Redis for production

**Problem**: Gemini API errors
- Verify GEMINI_API_KEY is set in Vercel
- Check API quota at Google AI Studio
- Review error logs in Vercel

### Frontend Issues

**Problem**: Extension not loading
- Check manifest.json is valid
- Verify all required permissions
- Check background service worker logs

**Problem**: Can't generate presentations
- Verify VITE_BACKEND_URL is correct
- Check network tab for failed requests
- Test backend endpoint directly with curl

**Problem**: Rate limit errors on first use
- Clear chrome.storage.local
- Generate new Installation ID
- Check IP is not blacklisted

## Maintenance

### Regular Tasks

**Monthly**:
- Review Vercel logs for errors
- Check Gemini API usage
- Monitor Chrome Web Store reviews
- Update dependencies

**Quarterly**:
- Review and adjust rate limits if needed
- Consider adding Redis for rate limiting
- Update Gemini model if new versions available
- Add new features based on user feedback

### Updating the Extension

1. Make changes to code
2. Update `version` in `manifest.json`
3. Build: `npm run build`
4. Test locally
5. Create new ZIP
6. Upload to Chrome Web Store
7. Submit for review

Updates typically take 1-3 days to review.

## Cost Breakdown

### Free Tier (Recommended for Launch)

- **Vercel**: Free
  - 100GB bandwidth/month
  - 100 serverless function invocations/day
  - Sufficient for ~100 daily active users

- **Gemini API**: Free
  - 1,500 requests/day (gemini-1.5-flash)
  - With 5 presentations/hour limit: supports ~300 users/day

- **Chrome Web Store**: $5 one-time

**Total Launch Cost**: $5 one-time fee

### Scaling (Paid Tiers)

If you exceed free tier:

- **Vercel Pro**: $20/month
  - Unlimited bandwidth
  - 1000 serverless hours/month

- **Gemini API Pay-as-you-go**:
  - gemini-1.5-flash: $0.075 per 1M input tokens
  - Approximately $0.001 per presentation

**Estimated cost for 10,000 presentations/month**: ~$30/month

## Support

For issues:
1. Check Vercel logs
2. Review Chrome DevTools console
3. Test backend endpoint directly
4. Check GitHub issues (if open source)

---

**Ready to deploy?** Follow the steps above and your Preza extension will be live on the Chrome Web Store! 🚀
