# Preza 🎯

NB: TO START FRONTEND IN BROWSER:
nvm use 22
npx vite --mode dev --host

AI-powered document to presentation converter. Transform documents, images, and text into professional PowerPoint presentations using Google Gemini AI.

## ✨ Features

- 📄 **Multiple Input Formats**: DOCX, images (PNG, JPG, GIF, WebP), and plain text
- 🤖 **AI-Powered**: Uses Google Gemini 1.5 Flash for intelligent slide generation
- 🎨 **Professional Layouts**: Auto-generates title slides, bullet points, quotes, big numbers, and more
- 🌍 **Multi-Language**: Supports 7 languages (EN, RU, ES, DE, FR, ZH, JA)
- 💾 **PowerPoint Export**: Downloads as .pptx files
- 🔒 **Secure**: API key protected on backend with rate limiting
- ⚡ **Fast**: Generates presentations in seconds

## 🚀 Quick Start

### For Users

1. Install Preza from the Chrome Web Store
2. Click the Preza icon in your browser
3. Upload files or paste text
4. Click "Generate Presentation"
5. Done! Your .pptx file downloads automatically

No configuration needed!

---

## 👨‍💻 For Developers

### Prerequisites

- Node.js 22.x
- Google Gemini API key ([Get one free](https://aistudio.google.com/app/apikey))
- Render account (free tier works)
- **Optional**: [GitHub Copilot](COPILOT_GUIDE.md) for AI-assisted development

### Local Development

#### 1. Clone the Repository

```bash
git clone https://github.com/palagina/preza.git
cd preza
```

#### 2. Start Backend

```bash
cd backend

# Install dependencies
npm install

# Create .env file
echo "GEMINI_API_KEY=your_api_key_here" > .env

# Start server (runs on http://localhost:3000)
npm start
```

#### 3. Start Frontend

In a new terminal:

```bash
cd frontend

# Install dependencies
npm install

# Update .env to use local backend
echo "VITE_BACKEND_URL=http://localhost:3000" > .env

# Start dev server
nvm use 22
npx vite --mode dev --host
```

#### 4. Test in Browser

Open http://localhost:5173/standalone.html

This loads the full app with Chrome API mocks - perfect for testing without loading the extension!

### Load as Chrome Extension

1. Build the frontend:
```bash
cd frontend
npm run build
```

2. Load in Chrome:
   - Go to `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked"
   - Select the `frontend/dist` folder

---

## 🌐 Deployment

### Backend (Render)

1. Push to GitHub
2. Go to https://dashboard.render.com
3. New Web Service → Connect your repo
4. Configure:
   - **Root Directory**: `backend`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Environment Variable**: `GEMINI_API_KEY`
5. Deploy!

Your backend URL: `https://preza-backend.onrender.com`

### Frontend

Update `frontend/.env`:
```
VITE_BACKEND_URL=https://preza-backend.onrender.com
```

Build and zip:
```bash
cd frontend
npm run build
cd dist
zip -r ../preza-extension.zip .
```

Upload `preza-extension.zip` to Chrome Web Store!

---

## 📁 Project Structure

```
preza/
├── backend/              # Express.js API server
│   ├── api/
│   │   └── generate.js   # Main API endpoint
│   ├── server.js         # Express server
│   └── package.json
├── frontend/             # React Chrome Extension
│   ├── src/
│   │   ├── sidepanel/    # Main UI
│   │   ├── background/   # Service worker
│   │   ├── lib/          # Utilities (Gemini, parsers, PPTX)
│   │   └── i18n/         # Translations
│   ├── manifest.json     # Extension manifest
│   └── standalone.html   # Browser test mode
└── render.yaml           # Render deployment config
```

---

## 🔧 Tech Stack

### Frontend
- React 18 + TypeScript
- Vite + CRXJS (Chrome Extension)
- Tailwind CSS
- i18next (internationalization)
- PptxGenJS (PowerPoint generation)
- Mammoth.js (DOCX parsing)

### Backend
- Node.js + Express
- Google Gemini 1.5 Flash
- In-memory rate limiting
- CORS enabled

---

## 📖 Documentation

- [Frontend README](frontend/README.md) - Detailed setup and features
- [Backend README](backend/README.md) - Deployment guide
- [Deployment Guide](frontend/requirements/DEPLOYMENT.md)
- [Security Guide](frontend/requirements/SECURITY.md)
- **[GitHub Copilot Guide](COPILOT_GUIDE.md)** - How to use Copilot with this project

---

## 🔒 Rate Limits

- **5 presentations per hour** per installation
- **20 presentations per day** per installation
- Tracked by Installation ID + IP address

Fair usage ensures quality service for everyone!

---

## 🌍 Supported Languages

- 🇬🇧 English
- 🇷🇺 Russian
- 🇪🇸 Spanish
- 🇩🇪 German
- 🇫🇷 French
- 🇨🇳 Chinese
- 🇯🇵 Japanese

Auto-detected from browser settings!

---

## 🐛 Troubleshooting

### "Rate limit exceeded"
Wait for the timer to reset (shown in error message).

### "API configuration error"
Check that `GEMINI_API_KEY` is set in backend environment.

### Extension not loading
Make sure you built with `npm run build` and loaded the `dist` folder.

### Cold start delay (Render free tier)
First request after 15 minutes of inactivity takes ~30 seconds. Upgrade to paid tier for always-on.

---

## 📝 License

MIT License - feel free to use and modify!

---

## 🙏 Credits

- Google Gemini AI for content generation
- PptxGenJS for PowerPoint creation
- Mammoth.js for DOCX parsing
- React, Vite, and the open source community

---

**Made with ❤️ by the Preza team**
