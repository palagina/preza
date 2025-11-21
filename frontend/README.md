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
cd Preza
```

### 2. Backend Deployment

The backend is required to protect the Gemini API key and implement rate limiting.

```bash
cd backend
npm install
cp .env.example .env
# Edit .env and add your GEMINI_API_KEY
npm run dev  # Test locally
vercel login
vercel  # Deploy to Vercel
vercel env add GEMINI_API_KEY  # Add to all environments
npm run deploy  # Deploy to production
```

See `backend/README.md` for detailed deployment instructions.

### 3. Frontend Configuration

```bash
cd ..  # Return to root
cp .env.example .env
# Edit .env and set VITE_BACKEND_URL to your Vercel URL
npm install
```

### 4. Development

**For development:**
```bash
npm run dev
```

Then:
1. Open Chrome and go to `chrome://extensions/`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select the `dist` folder

**For production build:**
```bash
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
