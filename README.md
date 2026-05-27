## For Full Stack Project evaluators

### What the project does

Preza is a Chrome Extension (Manifest V3) that converts documents, images, and plain text into downloadable PowerPoint presentations using GPT-4o mini. Users upload a file or type text, click one button, and receive a fully formatted `.pptx` file within seconds. The backend runs on Render and handles AI calls, image search (Pexels), rate limiting (MongoDB), and PPTX rendering (python-pptx).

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

### How it works under the hood

To the user, generating a presentation is a single button click. Internally, it triggers a multi-step pipeline across the browser extension, a Node.js backend, two external AI APIs, and a Python process:

**1. Input parsing (browser, client-side)**
- `.docx` files are parsed in-browser using Mammoth.js — text and embedded images are extracted without any server round-trip
- Images (JPEG, PNG, WebP) are resized and converted to base64 strings in-browser using an HTML `<canvas>` element
- If text exceeds 45 000 characters the document is truncated and a warning marker is appended

**2. Service worker (Chrome Extension background)**
- The side panel (`App.tsx`) cannot call the backend directly from an extension page on all Chrome versions; the request is forwarded to the MV3 service worker (`service-worker.ts`) via `chrome.runtime.sendMessage`
- The service worker attaches the installation UUID (`chrome.storage.local`) as `X-Installation-ID` and sends the assembled payload to the backend

**3. Content moderation (backend → OpenAI Moderation API)**
- Before any AI slide generation, the combined input text is sent to OpenAI's free Moderation endpoint
- If the text is flagged the request is rejected with a 400 error; no further processing occurs

**4. Rate limiting (backend → MongoDB)**
- `installationId` and client IP are looked up in the `users` MongoDB collection
- Hourly and monthly counters are checked atomically; if either limit is reached a 429 is returned immediately
- On success, counters are incremented and the request continues

**5. Slide content generation (backend → OpenAI / Gemini)**
- The validated text (and base64 images if provided) is sent to GPT-4o mini (or Gemini 2.5 Flash) with a structured prompt that enforces a strict JSON schema
- The prompt instructs the model to output a slide array with layout type, title, bullet points, and an optional image search query per slide — never free-form Markdown

**6. Stock image search (backend → Pexels API)**
- For each slide that includes an image query, `imageService.js` calls the Pexels API and returns the best-matching photo URL
- Results are attached to the slide objects before PPTX generation

**7. PPTX rendering (backend → Python subprocess)**
- `server.js` spawns a Python subprocess (`generate.py`) and writes the JSON slide data to its `stdin`
- `generate.py` opens one of 6 real `.pptx` template files with `python-pptx`, maps each slide's layout to a pre-extracted placeholder index (stored in a JSON mapping file), fills in text and images, and writes the finished file to `stdout` as binary
- Node reads `stdout`, buffers the binary, and streams it back to the client as an `application/octet-stream` download

**8. Analytics (backend → MongoDB, async)**
- After the response is sent, the full `.pptx` file (base64-encoded) and presentation metadata (theme, slide count, installation ID, input text snippet) are written to the `presentations` collection
- A daily success/failure counter in `daily_stats` is incremented via an upsert — this powers the Stats Viewer dashboard

**9. User feedback (browser → backend → MongoDB)**
- After download the extension shows a feedback prompt (`FeedbackPopup`)
- The rating and any free-text report are sent via `PATCH /api/presentations/:id/feedback` and stored on the presentation document


### MongoDB — collections, operations, and document examples

The backend uses three MongoDB collections. All four CRUD operations are exercised across them.

---

#### Collection: `users`

Tracks quota usage per Chrome Extension installation. Created automatically on first use.

**Operations:**
- **Create** — `findOneAndUpdate` with `upsert: true` on the first request from an unknown `installationId`
- **Read** — `findOne` on every `/api/limits` poll and at the start of every `/api/generate` call
- **Update** — counters incremented after each generation; zeroed when an hourly/monthly boundary is crossed; `rated: true` set after a review bonus is claimed
- **Update (admin)** — `POST /api/reset-limits` zeroes counters for a given installation

**Example document:**
```json
{
  "_id": "664a1b2c3d4e5f6a7b8c9d0e",
  "installationId": "ext:a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "hourlyUsed": 2,
  "monthlyUsed": 7,
  "lastHourlyReset": "2026-05-27T09:00:00.000Z",
  "lastMonthlyReset": "2026-05-01T00:00:00.000Z",
  "lastRequest": "2026-05-27T10:14:33.000Z",
  "rated": false,
  "plan": "free",
  "createdAt": "2026-05-10T08:22:11.000Z",
  "presentations": [
    { "theme": "navy", "slideCount": 8, "createdAt": "2026-05-27T10:14:33.000Z" }
  ]
}
```

---

#### Collection: `presentations`

One document per generated presentation. Stores the full `.pptx` file as a base64 string alongside metadata. Documents are automatically expired after 60 days via a TTL index.

**Operations:**
- **Create** — `insertOne` after every successful generation; includes the base64-encoded `.pptx` binary, slide count, theme, and a snippet of the original input text
- **Read** — `find` (last 10, admin stats viewer) and `findOne` (single record by `_id`)
- **Update** — `PATCH /api/presentations/:id/feedback` saves the user's 👍/👎 rating and optional report text
- **Delete** — TTL index on `createdAt` automatically removes documents older than **60 days**

**Example document (after user submits feedback):**
```json
{
  "_id": "664b2c3d4e5f6a7b8c9d0e1f",
  "fileName": "Q2_strategy.pptx",
  "themeId": "executive_gold",
  "slideCount": 10,
  "installationId": "ext:a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "fileData": "UEsDBBQABgAIAAAAIQDmbOQ...",
  "fileSize": 476821,
  "inputText": "Q2 financial results, revenue up 12%...",
  "createdAt": "2026-05-27T10:14:35.000Z",
  "userHappy": true,
  "reportText": "Great slides, but the font on slide 3 was a bit small"
}
```

---

#### Collection: `daily_stats`

One document per calendar day; drives the Stats Viewer charts.

**Operations:**
- **Create / Update** — `updateOne` with `upsert: true` after every generation attempt (success and failure both tracked)
- **Read** — aggregation pipeline (`$group`, `$sort`, `$limit`) returns the last 7 days for the dashboard

**Example document:**
```json
{
  "_id": "664c3d4e5f6a7b8c9d0e1f2a",
  "date": "2026-05-27T00:00:00.000Z",
  "success": 42,
  "failure": 3,
  "total": 45,
  "createdAt": "2026-05-27T00:00:00.000Z"
}
```

---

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
