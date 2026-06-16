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

## �️ Database — MongoDB

The backend stores data in three collections inside the `preza` database. All CRUD operations are performed server-side; the Chrome Extension never connects to MongoDB directly.

### Collection: `users`

One document per Chrome Extension installation (identified by a UUID stored in `chrome.storage.local`).

| Operation | When | Fields affected |
|-----------|------|-----------------|
| **Create** (upsert) | First `/api/generate` or `/api/limits` request from a new installation | `installationId`, `hourlyUsed`, `monthlyUsed`, `lastHourlyReset`, `lastMonthlyReset`, `createdAt`, `presentations[]` |
| **Read** | Every `/api/limits` call; at the start of every `/api/generate` request to check whether the user is within quota | `hourlyUsed`, `monthlyUsed`, `lastHourlyReset`, `lastMonthlyReset`, `plan` |
| **Update** | After each successful generation — counters incremented; after hourly/monthly reset boundary crossed — counters zeroed | `hourlyUsed`, `monthlyUsed`, `lastHourlyReset`, `lastMonthlyReset`, `lastRequest` |
| **Update** | When user submits a review (`/api/grant-review-bonus`) — marks bonus claimed, decrements monthly counter by 5 | `rated`, `monthlyUsed` |
| **Update** | Admin reset via `/api/reset-limits` | `hourlyUsed`, `monthlyUsed` |

**Indexes:** unique index on `installationId`.

---

### Collection: `presentations`

One document per generated presentation. Stores the full `.pptx` file as a base64 string alongside metadata. Documents are automatically expired after 60 days via a TTL index.

| Operation | When | Fields affected |
|-----------|------|-----------------|
| **Create** | After every successful generation at `/api/generate` | `fileName`, `themeId`, `slideCount`, `installationId`, `fileData` (base64 .pptx), `fileSize`, `inputText`, `createdAt` |
| **Read** (list) | Admin `GET /api/presentations` — returns the 10 most recent records for the stats viewer | All fields except file content |
| **Read** (single) | Admin `GET /api/presentations/:id` — full record lookup | All fields |
| **Update** | User submits feedback (👍/👎 or free-text report) via `PATCH /api/presentations/:id/feedback` | `userHappy`, `reportText` |
| **Delete** (automatic) | TTL index expires records older than **60 days** | Entire document removed by MongoDB |

**Indexes:** TTL index on `createdAt` (expires after 60 × 24 × 60 × 60 seconds).

---

### Collection: `daily_stats`

One document per calendar day, used to power the stats viewer dashboard.

| Operation | When | Fields affected |
|-----------|------|-----------------|
| **Create / Update** (upsert) | After every generation attempt — both successes and failures are tracked | `date`, `success`, `failure`, `total` |
| **Read** (aggregation) | Admin `GET /api/stats` — aggregation pipeline groups the past 7 days and returns daily totals | `date`, `success`, `failure`, `total` |

**Indexes:** unique index on `date`.

---

## �🔒 Rate Limits

- **10 presentations per hour** per installation
- **20 presentations per month** per installation
- Tracked by Installation ID + IP address

---

## 🐛 Troubleshooting

### "Rate limit exceeded"
Wait for the timer to reset (shown in error message).

### "API configuration error"
Check that `OPENAI_API_KEY` (or `GEMINI_API_KEY` if using Gemini) is set in the backend environment.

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
