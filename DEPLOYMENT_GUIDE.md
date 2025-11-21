# Preza Deployment Guide

## Overview

This project has two build modes:
1. **Chrome Extension** - For browser extension distribution
2. **Web App (Static Site)** - For deployment to Render, Vercel, Netlify, etc.

## Build Configuration

The `vite.config.ts` automatically detects the build target:

- **Extension Build**: `npm run build` (sets `BUILD_TARGET=extension`)
- **Web Build**: `npm run build:web` (no BUILD_TARGET, uses root `index.html`)

## Deploying to Render

### Prerequisites

1. GitHub account with this repository
2. Render account (free tier works)
3. Google Gemini API key ([Get one here](https://aistudio.google.com/app/apikey))
4. OpenAI API key for content moderation ([Get one here](https://platform.openai.com/api-keys))

### Step 1: Push to GitHub

Make sure all changes are committed and pushed:

```bash
git add .
git commit -m "Configure for Render deployment"
git push origin main
```

### Step 2: Connect to Render

The `render.yaml` in the root directory automatically configures both services:

**Backend Service (`preza-backend`)**:
- Type: Web Service
- Runtime: Node 22
- Region: Frankfurt
- Auto-deploys from GitHub

**Frontend Service (`preza-frontend`)**:
- Type: Static Site
- Build: `npm run build:web`
- Publish: `frontend/dist`
- Auto-deploys from GitHub

### Step 3: Set Environment Variables

After Render creates the services, add these environment variables in the Render Dashboard:

#### Backend (`preza-backend`)
1. Go to Render Dashboard → `preza-backend` → Environment
2. Add:
   - `GEMINI_API_KEY` = `your-gemini-api-key`
   - `OPENAI_API_KEY` = `your-openai-api-key`

#### Frontend (`preza-frontend`)
The `VITE_BACKEND_URL` is already set in `render.yaml` to:
```
https://preza-backend.onrender.com
```

If you change the backend service name, update this in `render.yaml`.

### Step 4: Deploy

1. Render automatically deploys when you push to GitHub
2. Wait for both services to build (5-10 minutes first time)
3. Backend will be at: `https://preza-backend.onrender.com`
4. Frontend will be at: `https://preza-frontend.onrender.com`

### Step 5: Test

1. Visit `https://preza-frontend.onrender.com`
2. You should see the Preza UI with language selector
3. Try uploading a file and generating a presentation
4. Check backend logs in Render dashboard for any errors

## Troubleshooting

### Frontend shows blank page

**Issue**: The static site doesn't render

**Solutions**:
1. Check `render.yaml` has `type: static` for frontend (NOT `type: web`)
2. Verify `buildCommand: cd frontend && npm install && npm run build:web`
3. Check `staticPublishPath: frontend/dist`
4. Ensure routes rewrite is configured for SPA routing

### Backend API errors

**Issue**: 500 errors or "API key not configured"

**Solutions**:
1. Verify `GEMINI_API_KEY` is set in Render dashboard
2. Verify `OPENAI_API_KEY` is set in Render dashboard
3. Check backend logs for specific error messages
4. Test API key validity with a simple request

### Build failures

**Issue**: Build fails on Render

**Solutions**:
1. Check `.node-version` files exist in both `frontend/` and `backend/`
2. Verify both contain `22`
3. Check `package.json` has all dependencies
4. Look at build logs for specific npm errors

### CORS errors

**Issue**: Frontend can't connect to backend

**Solutions**:
1. Verify `VITE_BACKEND_URL` in frontend matches actual backend URL
2. Check backend CORS configuration allows frontend origin
3. Ensure both services are in same region (Frankfurt)

## Local Testing

### Test backend locally:

```bash
cd backend
npm install
GEMINI_API_KEY=your-key OPENAI_API_KEY=your-key node server.js
```

Backend runs at `http://localhost:3000`

### Test frontend locally (web mode):

```bash
cd frontend
npm install
VITE_BACKEND_URL=http://localhost:3000 npm run dev
```

Frontend runs at `http://localhost:5173`

### Test frontend locally (extension mode):

```bash
cd frontend
npm install
npm run dev
```

Then load the extension from `dist/` folder in Chrome.

## Security Notes

1. **API Keys**: Never commit API keys to Git. Always use environment variables.
2. **Content Moderation**: The OpenAI Moderation API (free tier) checks all input for:
   - Violence, hate speech, self-harm
   - Sexual content, harassment
   - Illegal activity suggestions
3. **Rate Limiting**: 
   - 5 presentations per hour per user
   - 20 presentations per day per user
   - In-memory tracking (resets on server restart)
4. **CORS**: Backend only allows requests from configured frontend origin

## Cost Considerations

### Free Tier Limits

**Render Free Tier**:
- 750 hours/month of compute
- Services sleep after 15 minutes of inactivity
- Cold starts take 30-60 seconds
- Automatic deploys on Git push

**Google Gemini API**:
- Free tier: 15 requests/minute, 1500/day
- gemini-2.5-pro model

**OpenAI Moderation API**:
- Completely FREE (no usage charges)
- No rate limits for moderation endpoint

### Upgrading

If you exceed free tier limits:
1. **Render**: Upgrade to Starter ($7/month) for always-on instances
2. **Gemini**: Pay-as-you-go pricing (very affordable)
3. **OpenAI**: Moderation API remains free

## Monitoring

### Health Checks

Backend has health endpoint:
```
GET https://preza-backend.onrender.com/health
```

Returns:
```json
{
  "status": "ok",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### Logs

View logs in Render Dashboard:
- Backend: Shows API requests, moderation checks, Gemini calls
- Frontend: Build logs only (static site)

### Metrics

Monitor in Render Dashboard:
- Request count
- Response times
- Error rates
- Memory usage

## Advanced Configuration

### Change Region

Edit `render.yaml` to change region:

```yaml
services:
  - type: web
    region: oregon  # or singapore, frankfurt, ohio
```

Regions closer to users = faster response times.

### Custom Domain

1. Go to Render Dashboard → Service → Settings
2. Add custom domain
3. Update DNS records as instructed
4. Update `VITE_BACKEND_URL` if backend domain changes

### Environment-Specific Builds

Create `.env.production` in frontend:

```
VITE_BACKEND_URL=https://your-custom-backend.com
```

Vite automatically uses this in production builds.

## Maintenance

### Update Dependencies

```bash
# Backend
cd backend
npm update
npm audit fix

# Frontend
cd frontend
npm update
npm audit fix
```

### Update Gemini Model

Edit `backend/server.js`:

```javascript
const model = genAI.getGenerativeModel({ 
  model: "gemini-2.5-pro"  // Update version here
});
```

Check [Gemini docs](https://ai.google.dev/gemini-api/docs/models) for latest models.

## Support

For deployment issues:
1. Check Render logs
2. Review this guide's troubleshooting section
3. Check GitHub issues
4. Contact Render support (for platform issues)

## Next Steps

After successful deployment:
1. ✅ Test content moderation with offensive input
2. ✅ Monitor API usage in Google Cloud Console
3. ✅ Set up custom domain (optional)
4. ✅ Configure Render notifications for failures
5. ✅ Add monitoring/analytics (optional)
