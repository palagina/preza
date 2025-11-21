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
