# Backend Deployment Guide

## Local Development

1. **Install Dependencies**
```bash
cd backend
npm install
```

2. **Create Environment File**
Create a `.env` file in the `backend` directory:
```bash
cp .env.example .env
```

Edit `.env` and add your Gemini API key:
```
GEMINI_API_KEY=your_actual_gemini_api_key_here
```

3. **Start Development Server**
```bash
npm run dev
```

The backend will be available at `http://localhost:3000`.

## Render Deployment

### Prerequisites
- Render account (free tier available at https://render.com)
- GitHub account (to connect your repository)

### Deployment Steps

#### Option 1: Deploy via Render Dashboard (Recommended)

1. **Push to GitHub**
```bash
git add .
git commit -m "Add backend for Render deployment"
git push origin main
```

2. **Create New Web Service**
- Go to https://dashboard.render.com
- Click "New +" → "Web Service"
- Connect your GitHub repository
- Select your `preza` repository

3. **Configure Service**
- **Name**: `preza-backend`
- **Region**: Choose closest to your users
- **Branch**: `main`
- **Root Directory**: `backend`
- **Runtime**: `Node`
- **Build Command**: `npm install`
- **Start Command**: `npm start`
- **Instance Type**: `Free` (or choose paid for better performance)

4. **Add Environment Variables**
In the "Environment" section, add:
- **Key**: `GEMINI_API_KEY`
- **Value**: Your actual Gemini API key

5. **Deploy**
- Click "Create Web Service"
- Render will automatically build and deploy your backend
- You'll get a URL like: `https://preza-backend.onrender.com`

#### Option 2: Deploy via render.yaml (Infrastructure as Code)

Create `render.yaml` in your repository root and push to GitHub. Render will auto-detect and deploy.

### Update Frontend Configuration

After deployment, update the frontend `.env` file:

```
VITE_BACKEND_URL=https://preza-backend.onrender.com
```

Replace with your actual Render URL.

## Rate Limiting

The backend implements rate limiting:
- **5 presentations per hour** per installation
- **20 presentations per day** per installation
- Tracking by Installation ID + IP address fallback

## Monitoring

View logs in Render dashboard:
1. Go to https://dashboard.render.com
2. Select your service
3. Click on "Logs" tab to see real-time logs

## Cost Management

- **Render Free Tier**: 
  - 750 hours/month of runtime
  - Auto-sleeps after 15 minutes of inactivity
  - Cold starts on first request after sleep (~30 seconds)
  
- **Gemini Free Tier**: 1,500 requests per day (gemini-1.5-flash)

The rate limits protect against excessive API usage while staying within free tier limits.

**Note**: For production without cold starts, consider upgrading to Render's paid tier ($7/month).

## Troubleshooting

### CORS Errors
The backend uses the `cors` middleware with default settings (allows all origins). For production, consider restricting origins in `server.js`:
```javascript
app.use(cors({
  origin: 'chrome-extension://YOUR_EXTENSION_ID'
}));
```

### Rate Limit Issues
If users report rate limit errors, check the `LIMITS` configuration in `server.js`:
```javascript
const LIMITS = {
  hourly: 5,
  daily: 20,
};
```

### API Key Errors
Verify the environment variable in Render dashboard:
1. Go to your service
2. Click "Environment"
3. Check that `GEMINI_API_KEY` is set

### Cold Start Issues (Free Tier)
Render's free tier sleeps after 15 minutes of inactivity. First request will be slow (~30 seconds). Solutions:
- Upgrade to paid tier ($7/month) for always-on
- Use a service like UptimeRobot to ping your backend every 10 minutes
- Accept the cold start delay for free tier

## Security Notes

- API key is never exposed to the frontend
- Installation ID tracks individual extension installations
- IP tracking provides additional abuse protection
- In-memory rate limiting (consider Redis for production scaling)

## Admin Operations

### Quick Start: See Real Users

**To see real Chrome extension users, you MUST deploy to production:**

1. **Deploy backend to Render** (see "Render Deployment" section above)
2. **Update extension** to use production URL:
   - Edit `frontend/src/lib/geminiClient.ts`
   - Change `BACKEND_URL` to your Render URL
   - Rebuild extension: `npm run build`
3. **Upload to Chrome Web Store** or load unpacked extension
4. **Users install** your extension
5. **Monitor users** via admin endpoint using your Render URL

**Localhost is only for development/testing** - it won't show real users.

### Setup Admin Access

Add an admin key to your `.env` file:
```bash
ADMIN_KEY=your-strong-random-secret-key-here
```

**Generate a secure admin key:**
```bash
openssl rand -base64 32
```

Or use any strong random string. **Never share this key publicly!**

### Admin Endpoints

**Note:** For testing locally, use `http://localhost:3000`. For production (real Chrome extension users), use your Render URL: `https://preza-backend.onrender.com`.

#### 1. View All Users and Their Usage

**Local Development:**
```bash
curl http://localhost:3000/api/admin/limits \
  -H "x-admin-key: your-strong-random-secret-key-here"
```

**Production (Real Users):**
```bash
curl https://preza-backend.onrender.com/api/admin/limits \
  -H "x-admin-key: your-production-admin-key"
```

**Response:**
```json
{
  "totalUsers": 5,
  "users": [
    {
      "installationId": "abc123...",
      "hourly": 2,
      "monthly": 8,
      "oldestRequest": "2025-12-08T10:30:00.000Z"
    }
  ]
}
```

#### 2. Reset a User's Limit

Use this to manually top up a user's presentation limit:

**Local Development:**
```bash
curl -X POST http://localhost:3000/api/admin/reset-limit \
  -H "Content-Type: application/json" \
  -d '{
    "installationId": "abc123...",
    "adminKey": "your-strong-random-secret-key-here"
  }'
```

**Production (Real Users):**
```bash
curl -X POST https://preza-backend.onrender.com/api/admin/reset-limit \
  -H "Content-Type: application/json" \
  -d '{
    "installationId": "abc123...",
    "adminKey": "your-production-admin-key"
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "Limit reset for user abc123...",
  "newLimits": {
    "hourly": 5,
    "monthly": 15
  }
}
```

### Finding User Installation IDs

**Option 1: Check backend logs**
When a user makes a request, the logs show:
```
Request from installation: abc123...
```

**Option 2: Use the admin limits endpoint**
```bash
curl http://localhost:3000/api/admin/limits \
  -H "x-admin-key: your-admin-key"
```

This shows all active users and their IDs.

### Production Deployment

When deploying to Render, add the admin key as an environment variable:

1. Go to Render Dashboard → Your Service → Environment
2. Add:
   - **Key**: `ADMIN_KEY`
   - **Value**: Your secure random admin key
3. Save

**Example production usage:**
```bash
curl https://preza-backend.onrender.com/api/admin/limits \
  -H "x-admin-key: your-production-admin-key"
```

### Security Best Practices

1. **Use different admin keys** for development and production
2. **Never commit** the admin key to Git (it's in `.env` which is gitignored)
3. **Rotate the key** if it's ever exposed
4. **Limit access** - only trusted admins should have this key
5. **Monitor usage** - Check logs for admin endpoint access
