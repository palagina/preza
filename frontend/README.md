# Preza - AI-Powered Document to Presentation Converter

Transform documents, images, and text into professional PowerPoint presentations using Google Gemini AI.

## 🎯 Features

- **Multiple Input Formats**: Support for PDF, DOCX, images (PNG, JPG, GIF), and plain text
- **AI-Powered Analysis**: Uses Google Gemini 1.5 Flash for intelligent content analysis
- **Professional Layouts**: Automatically generates slides with various layouts (title, bullets, images, quotes, big numbers)
- **Speaker Notes**: Includes AI-generated speaker notes for each slide
- **Multi-Language**: Supports 7 languages (EN, RU, ES, DE, FR, ZH, JA)
- **PowerPoint Export**: Downloads as .pptx files compatible with Microsoft PowerPoint and Google Slides
- **Side Panel UI**: Clean, intuitive interface that doesn't interfere with your browsing
- **Secure Backend**: API key protected on server, users never need to configure anything
- **Rate Limiting**: Fair usage limits (5 presentations/hour, 20/day) to ensure quality service

## 📋 Prerequisites

### For Users
- Chrome browser (Manifest V3 compatible)
- That's it! No API key needed - everything is preconfigured

### For Developers
- **Node.js** version 18 or higher
- **npm** or **yarn** package manager
- A **Google Gemini API key** ([Get one free here](https://aistudio.google.com/app/apikey))
- **Vercel account** (free tier sufficient for backend deployment)

## 🚀 Quick Start (For Users)

1. Install Preza from the Chrome Web Store
2. Click the Preza icon in your browser toolbar
3. Upload a file or paste text
4. Get your presentation in seconds!

No configuration needed - just install and use!

## 🛠️ Development Setup

### 1. Clone the Repository

```bash
git clone <repository-url>
cd preza
```

### 2. Install Node.js 22

Make sure you have Node.js version 22 installed:

```bash
# Using nvm (recommended)
nvm install 22
nvm use 22

# Verify version
node --version  # Should show v22.x.x
```

### 3. Run Locally (Browser Testing)

#### Start the Backend

```bash
# Navigate to backend directory
cd backend

# Install dependencies
npm install

# Create .env file with your Gemini API key
echo "GEMINI_API_KEY=your_gemini_api_key_here" > .env

# Start the backend server (runs on http://localhost:3000)
npm start
```

Get your free Gemini API key from: https://aistudio.google.com/app/apikey

#### Start the Frontend

In a new terminal:

```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install

# Make sure .env points to local backend
# .env should contain: VITE_BACKEND_URL=http://localhost:3000

# Start the development server
nvm exec 22 npx vite --mode dev --host
```

#### Test in Browser

Open your browser and go to:
- **http://localhost:5173/standalone.html** - Full app in browser (recommended for testing)
- **http://localhost:5173/src/sidepanel/index.html** - Side panel only

The standalone version includes Chrome API mocks so you can test all features without loading the extension.

### 4. Backend Deployment (For Production)

The backend is required to protect the Gemini API key and implement rate limiting.

#### Deploy to Render

```bash
cd backend

# Push to GitHub
git add .
git commit -m "Add backend for Render deployment"
git push origin main

# Go to https://dashboard.render.com
# 1. Click "New +" → "Web Service"
# 2. Connect your GitHub repository
# 3. Configure:
#    - Name: preza-backend
#    - Root Directory: backend
#    - Build Command: npm install
#    - Start Command: npm start
# 4. Add environment variable: GEMINI_API_KEY
# 5. Deploy!

# Your backend URL will be: https://preza-backend.onrender.com
```

See `backend/README.md` for detailed deployment instructions.

### 5. Load Extension in Chrome

After building, load the extension for testing:

**For development (hot reload):**
```bash
cd frontend
npm run build
```

Then:
1. Open Chrome and go to `chrome://extensions/`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select the `frontend/dist` folder

**For production build:**
```bash
cd frontend
npm run build
cd dist
zip -r ../preza-extension.zip .
```

Upload `preza-extension.zip` to Chrome Web Store.

## 🔧 Architecture

```
┌─────────────────────┐
│  Chrome Extension   │
│   (React + Vite)    │
│  - File parsing     │
│  - PPTX generation  │
│  - Installation ID  │
└──────────┬──────────┘
           │ HTTPS
           │ + Installation ID
           ▼
┌─────────────────────┐
│  Vercel Backend     │
│  - Rate limiting    │
│  - API key proxy    │
│  - Gemini API call  │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│   Google Gemini     │
│   1.5 Flash Model   │
└─────────────────────┘
```

**Why a backend?**
- Protects Gemini API key from exposure
- Implements fair usage rate limiting
- Enables Chrome Web Store deployment
- No user configuration required

## 🔑 No API Key Needed (For Users!)

Users don't need to configure anything! The backend handles all API calls securely.

**For developers:** See `DEPLOYMENT.md` for complete deployment instructions.

## 💻 Usage

1. Click the Preza icon to open the side panel
2. **Upload files** (PDF, DOCX, images) or **paste text**
3. Click "Generate Presentation"
4. Wait for AI to analyze (5-15 seconds)
5. Your .pptx file downloads automatically!

### Supported File Types

- **Documents**: `.pdf`, `.docx`, `.doc`
- **Images**: `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`
- **Text**: Any copied text or manually entered content

### Rate Limits

To ensure fair usage for all users:
- **5 presentations per hour**
- **20 presentations per day**

If you hit a limit, the extension will show a clear message with the reset time.

## 🛠️ Development

### Project Structure

```
Preza/
├── backend/                # Vercel serverless backend
│   ├── api/
│   │   └── generate.js     # Main API endpoint with rate limiting
│   ├── package.json
│   ├── .env.example
│   └── README.md
├── src/
│   ├── sidepanel/          # React UI
│   │   ├── App.tsx
│   │   └── components/
│   │       ├── LanguageSelector.tsx
│   │       ├── ProcessingStatus.tsx
│   │       └── ...
│   ├── i18n/               # Internationalization
│   │   ├── config.ts
│   │   └── locales/        # 7 language files
│   ├── lib/                # Core utilities
│   │   ├── pdfParser.ts
│   │   ├── docxParser.ts
│   │   ├── imageParser.ts
│   │   ├── geminiClient.ts # Backend API client
│   │   ├── pptxGenerator.ts
│   │   └── prompts.ts
│   └── types/
│       └── index.ts
├── manifest.json           # Chrome Extension manifest (V3)
├── vite.config.ts
├── tailwind.config.js
└── public/
    └── icons/
```

### Key Technologies

- **Frontend**: React 18, TypeScript, Tailwind CSS
- **Build**: Vite 5 with CRXJS plugin
- **Backend**: Vercel Serverless Functions, Node.js
- **AI**: Google Gemini 1.5 Flash
- **Parsing**: PDF.js (PDF), Mammoth.js (DOCX)
- **Generation**: PptxGenJS
- **i18n**: i18next with 7 languages

### Development Workflow

1. **Backend** (`cd backend && npm run dev`) - http://localhost:3000
2. **Frontend** (`npm run dev`) - Load in Chrome
3. Test changes in browser
4. Build for production (`npm run build`)

## 📚 Documentation

- **[DEPLOYMENT.md](DEPLOYMENT.md)** - Complete deployment guide for Chrome Web Store
- **[BACKEND_IMPLEMENTATION.md](BACKEND_IMPLEMENTATION.md)** - Backend architecture and rate limiting
- **[PRE_DEPLOYMENT_CHECKLIST.md](PRE_DEPLOYMENT_CHECKLIST.md)** - Checklist before deploying
- **[backend/README.md](backend/README.md)** - Backend deployment instructions

## 📝 How It Works

1. **Input Processing** (Browser):
   - PDF files → Parsed with PDF.js
   - DOCX files → Parsed with Mammoth.js
   - Images → Converted to Base64 (stay on device)
   - Text → Used directly

2. **AI Analysis** (Backend):
   - Frontend sends text to Vercel backend
   - Backend calls Google Gemini 1.5 Flash
   - AI structures content into slides with layouts
   - Returns JSON with slides, theme, and speaker notes

3. **Rate Limiting** (Backend):
   - Tracks by Installation ID + IP address
   - 5 presentations/hour, 20/day
   - Clear error messages with reset time

4. **Presentation Generation** (Browser):
   - PptxGenJS creates PowerPoint file
   - Slides generated based on AI layouts
   - Professional formatting applied
   - File auto-downloads

## 🔒 Privacy & Security

- **Images never leave your device** - processed locally only
- **Text is sent to backend** for AI analysis but not stored
- **Installation ID** is anonymous, no personal data
- **API key protected** on backend, never exposed to users
- **Rate limiting** prevents abuse

## ⚠️ Important Notes

- **Rate Limits**: 5 presentations/hour, 20/day per installation
- **Gemini Free Tier**: Backend uses Gemini 1.5 Flash (1,500 requests/day)
- **File Size**: Large documents may take 10-30 seconds to process
- **Privacy**: Only text content sent to backend for AI analysis

## 🐛 Troubleshooting

### "Rate limit exceeded"
- You've hit the hourly (5) or daily (20) limit
- Wait for the reset time shown in the error message
- Clear `chrome.storage.local` to reset Installation ID (last resort)

### "Failed to generate presentation"
- Check your internet connection
- Backend may be down - check Vercel status
- Try again in a few minutes

### Extension doesn't load
- Ensure Node.js 18+ is installed
- Run `npm install` and `npm run build`
- Check Console tab in `chrome://extensions/`

### Build errors
- Delete `node_modules` and run `npm install`
- Verify Node.js version: `node --version`
- Check for dependency conflicts: `npm audit`

## 📞 Support

For issues and questions, please open an issue on the GitHub repository.

---

Made with ❤️ using Google Gemini AI
