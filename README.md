## For Full Stack Project evaluators

### What the project does

Preza is a Chrome Extension (Manifest V3) that converts documents, images, and plain text into downloadable PowerPoint presentations using GPT-4o mini. Users upload a file or type text, click one button, and receive a fully formatted `.pptx` file within seconds. The backend runs on Render and handles AI calls, image search (Pexels), rate limiting (MongoDB), and PPTX rendering (python-pptx). AI Presentation Maker Chrome Extension is available in Chrome Web Store, over 2700 users since December 2025.

### Live application

| Resource | URL | Notes |
|----------|-----|-------|
| Chrome Extension | [Chrome Web Store](https://chromewebstore.google.com/detail/ai-presentation-maker/jknpnodnikhjihaejobkgmnfnghejeik) | 2700+ installs since Dec 2025 |
| Stats Viewer (only for admin and project evaluators)| [preza-viewer.onrender.com](https://preza-viewer.onrender.com/) | login: `palagina` / pw: `e2a3eedb6f32008fc2f01fd0f6ee1b98` |

### How to use the application

1. Install the extension from the Chrome Web Store link above.
2. Click the Preza icon in Chrome's toolbar to open the side panel.
3. Upload a `.docx` file, one or more images, or type/paste text into the input box.
4. Optionally add instructions (e.g. "make it formal, 8 slides").
5. Click **Generate Presentation** — a `.pptx` file downloads automatically.

No account or API key required for end users.

### Work hours

Full per-phase log with dates and task descriptions: **[hours.md](hours.md)**

**Total: 280 hours** (threshold for 10 credits: 175 h)

### Use of AI tools

AI tools (GitHub Copilot, Claude) were used as a consulting aid. Specific uses:

- Evaluated which Gemini / GPT model variant best suits structured JSON slide generation
- Discussed architecture trade-offs (client-side PptxGenJS vs. server-side python-pptx subprocess)
- Consulted on Gemini prompt structure to enforce strict JSON output and layout diversity
- Discussed rate-limiting strategy (MongoDB-backed per-installation counters) and CORS setup
- Troubleshot specific issues: PPTX placeholder mapping, MV3 service worker constraints, Vitest mocks
- Went through potential security vulnerabilities
- Discussed future paywall options, work in progress in "paywall" branch
- Analysis of Chrome Web Store requirements to get "Featured" badge. Making a list of required fixes to pass the evaluation. Eventually, "Featured" badge was received in CWS.

All product decisions and core implementation were written by the developer.




=============================================

# Preza

AI Presentation Maker Chrome Extension transform documents, images, and text into professional PowerPoint presentations using GPT or Google Gemini AI (currently set to GPT‑4o mini).

---

## Live Application

- **Chrome Extension**: [Install from Chrome Web Store](https://chromewebstore.google.com/detail/ai-presentation-maker/jknpnodnikhjihaejobkgmnfnghejeik)

---

## Features

- **Multiple Input Formats**: DOCX, images (PNG, JPG, GIF, WebP), and plain text
- **AI-Powered**: Uses GPT‑4o mini for intelligent slide generation
- **Professional Layouts**: PowerPoint template-based generation with 15+ slide layouts (title, content, comparison, section headers, and more)
- **Multi-Language**: UI supports 7 languages (EN, RU, ES, DE, FR, ZH, JA), presentations created in the language of input.
- **PowerPoint Export**: Downloads as .pptx files
- **Secure**: API key protected on backend with rate limiting
- **Fast**: Generates presentations in seconds

## Quick Start

### For Users
1. Install Preza from the Chrome Web Store
2. Click the Preza icon in your browser
3. Upload files or paste text
4. Click "Generate Presentation"
5. Your .pptx file downloads automatically

---

## For Developers 

### Prerequisites

- Node.js 22.x
- OpenAI API key ([Get one here](https://platform.openai.com/api-keys)) — used by default (GPT-4o mini)
- Google Gemini API key ([Get one free](https://aistudio.google.com/app/apikey)) — optional alternative
- Render account

### Local Development

#### 1. Clone the Repository

```bash
git clone https://github.com/palagina/preza.git
cd preza
```

#### 2. Start Backend

```bash
cd backend

# Install Node dependencies
npm install

# Install Python dependencies (for PPTX template generation)
pip3 install -r ppt-templates/requirements.txt

# Create .env file — set the key for whichever provider you want to use
echo "OPENAI_API_KEY=your_openai_key_here" > .env
# Or use Gemini instead:
# echo "GEMINI_API_KEY=your_gemini_key_here" > .env

# To switch the active AI provider, pass `aiProvider` in the request body:
# aiProvider: "openai"  → GPT-4o mini (default)
# aiProvider: "gemini"  → Gemini 2.5 Flash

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

Open http://localhost:5173/

The dev server runs the full app with Chrome API mocks active — perfect for testing without loading the extension.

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

## Deployment

### Backend (Render)

1. Push to GitHub
2. Go to https://dashboard.render.com
3. New Web Service → Connect your repo
4. Configure:
   - **Root Directory**: `backend`
   - **Build Command**: `npm install && pip3 install -r ppt-templates/requirements.txt`
   - **Start Command**: `npm start`
   - **Environment Variables**:
     - `OPENAI_API_KEY` — for GPT-4o mini (default)
     - `GEMINI_API_KEY` — for Gemini 2.5 Flash (optional)
     - At least one key is required. Set both to enable switching.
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

## Project Structure

```
preza/
├── backend/                # Express.js API server
│   ├── server.js           # Express server & API routes
│   ├── prompts.js          # GPT-4o mini prompts
│   ├── imageService.js     # Pexels image search
│   ├── ppt-templates/      # PowerPoint template pipeline
│   │   ├── generate.py     # Python PPTX renderer (python-pptx)
│   │   ├── navy_theme.pptx # PowerPoint template file
│   │   ├── mappings/       # Layout → placeholder mappings
│   │   └── requirements.txt
│   ├── __tests__/
│   └── package.json
├── frontend/               # React Chrome Extension
│   ├── src/
│   │   ├── sidepanel/      # Main UI (App.tsx)
│   │   ├── background/     # Service worker
│   │   ├── lib/            # API client, parsers
│   │   └── i18n/           # Translations
│   ├── public/
│   │   └── manifest.json   # Extension manifest
├── docs/                   # Project documentation
└── render.yaml             # Render deployment config
```

---

## 🔧 Tech Stack

### Frontend
- React 18 + TypeScript
- Vite + CRXJS (Chrome Extension)
- Tailwind CSS
- i18next (internationalization)
- Mammoth.js (DOCX parsing)

### Backend
- Node.js + Express
- OpenAI GPT-4o mini (default) / Google Gemini 2.5 Flash (alternative)
  - Switch by setting `aiProvider: "openai"` or `aiProvider: "gemini"` in the request body
  - Requires `OPENAI_API_KEY` and/or `GEMINI_API_KEY` in backend `.env`
- Python + python-pptx (PPTX template rendering)
- Pexels API (stock images)
- MongoDB (rate limiting & usage tracking)
- CORS enabled

---

## 📖 Documentation

- [Architecture](docs/ARCHITECTURE.md) - System architecture & pipeline
- [Frontend README](frontend/README.md) - Detailed setup and features
- [Backend README](backend/README.md) - Deployment guide
- [Security](docs/SECURITY.md) - Security considerations

---

## 🔒 Rate Limits

- **10 presentations per hour** per installation
- **20 presentations per month** per installation
- Tracked by Installation ID + IP address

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

MIT License

---

## 🙏 Credits

- Google Gemini and GPT AI for content generation
- python-pptx for PowerPoint template rendering
- Mammoth.js for DOCX parsing
- Pexels for stock images
- React, Vite, and the open source community

---

**Made with ❤️ by the Limbo Tools team**
