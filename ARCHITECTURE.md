# Preza - Architecture & User Flow Documentation

## Project Overview

Preza is a Chrome Extension (Manifest V3) that transforms documents, images, and text into PowerPoint presentations using Google Gemini AI. The extension provides an intuitive side panel interface for content input and offers customizable themes with professional layouts.

## Tech Stack

### Frontend
- **Framework**: React 18.3.1 with TypeScript 5.6.3
- **Build Tool**: Vite with CRXJS plugin
- **Styling**: Tailwind CSS
- **Presentation Generation**: PptxGenJS 3.12.0
- **PDF Parsing**: pdfjs-dist
- **DOCX Parsing**: mammoth
- **Internationalization**: i18next (50+ languages)

### Backend
- **Runtime**: Node.js with Express
- **AI Model**: Google Gemini 1.5 Flash/Pro
- **API**: @google/generative-ai
- **Image Service**: Pexels API (optional)

### Chrome Extension
- **Manifest**: V3
- **Components**: Side Panel, Service Worker, Content Scripts

---

## Directory Structure

```
Preza/
├── frontend/                    # Chrome Extension UI
│   ├── public/
│   │   └── manifest.json       # Extension manifest (V3)
│   ├── src/
│   │   ├── background/
│   │   │   └── service-worker.ts   # Background script
│   │   ├── sidepanel/
│   │   │   ├── App.tsx            # Main app component
│   │   │   └── components/
│   │   │       └── ThemeSelector.tsx  # Theme dropdown
│   │   ├── lib/
│   │   │   ├── pptxGenerator.ts       # PowerPoint generation logic
│   │   │   └── botanicalBackgrounds.ts # Background rotation manager
│   │   ├── themes/
│   │   │   ├── types.ts              # Theme type definitions
│   │   │   ├── botanical.ts          # Botanical theme config
│   │   │   ├── corporate.ts          # Corporate theme config
│   │   │   └── index.ts              # Theme registry
│   │   ├── types/
│   │   │   └── index.ts              # Type definitions
│   │   └── i18n/                      # Internationalization
│   └── _locales/                      # Chrome extension locales
│
├── backend/                     # Express server
│   ├── server.js               # Main server & API routes
│   ├── prompts.js              # Gemini AI prompts
│   ├── imageService.js         # Pexels image search
│   └── __tests__/              # Jest tests
│
└── presentation-viewer/         # Standalone PPTX viewer
    └── server.js               # Static file server
```

---

## Architecture Components

### 1. Frontend (Chrome Extension)

#### Side Panel (`frontend/src/sidepanel/`)
- **Purpose**: Main UI for user interaction
- **Components**:
  - File upload interface (PDF, DOCX, images)
  - Text input area
  - Theme selector dropdown
  - Generate button
  - Progress indicators
  - Error handling

#### Service Worker (`frontend/src/background/service-worker.ts`)
- **Purpose**: Background processing and API communication
- **Responsibilities**:
  - Handle extension lifecycle events
  - Communicate with backend API
  - Store/retrieve API keys from chrome.storage
  - Process file uploads
  - Manage state between sessions

#### PowerPoint Generator (`frontend/src/lib/pptxGenerator.ts`)
- **Purpose**: Generate PPTX files using PptxGenJS
- **Key Features**:
  - Layout-based slide generation
  - Adaptive font sizing (20-32pt based on content length)
  - Image handling with aspect ratio preservation
  - Background image application
  - Multi-language support
  - Speaker notes and metadata

#### Theme System (`frontend/src/themes/`)
- **Modular Architecture**: Each theme is a separate configuration file
- **Layout Definitions**: Precise positioning (x, y, w, h) for all slide elements
- **Background Support**: PNG images or solid colors
- **Font Configuration**: Separate fonts for headings and body text

**Theme Structure**:
```typescript
ThemeConfig {
  id: string
  name: string
  fonts: { head: string, body: string }
  colors: { background, text, accent }
  layouts: {
    title_slide: LayoutDefinition
    bullet_points: LayoutDefinition
    two_column: LayoutDefinition
    quote: LayoutDefinition
    big_number: LayoutDefinition
    image_text: LayoutDefinition
    image_full: LayoutDefinition
    questions: LayoutDefinition
    conclusion: LayoutDefinition
  }
}
```

#### Botanical Background Manager (`frontend/src/lib/botanicalBackgrounds.ts`)
- **Purpose**: Manage background image rotation for botanical theme
- **Algorithm**: Fisher-Yates shuffle for non-repeating backgrounds
- **Pools**:
  - `basic_*` backgrounds (1-4) for bullet_points slides
  - `half_*` backgrounds (1-3) for quote/image_text slides
- **Methods**:
  - `getNextBasicBackground()`: Returns next basic_* image
  - `getNextHalfBackground()`: Returns next half_* image
  - `reset()`: Reinitialize for new presentations

### 2. Backend (Express Server)

#### API Routes (`backend/server.js`)
- `POST /api/generate`: Generate presentation from content
- `POST /api/chat`: Process text input with Gemini
- `POST /api/parse-pdf`: Extract text from PDF
- `POST /api/parse-docx`: Extract text from DOCX
- `POST /api/search-images`: Search Pexels for images

#### Prompt Engineering (`backend/prompts.js`)
- **Content-only prompts**: AI generates slide content only (no theme selection)
- **Structured output**: Returns JSON with slide array
- **Slide types**: title_slide, bullet_points, two_column, quote, big_number, image_text, image_full, questions, conclusion

#### Image Service (`backend/imageService.js`)
- **Pexels Integration**: Search for high-quality stock photos
- **Error Handling**: Graceful fallbacks when API unavailable
- **Rate Limiting**: Respects Pexels API limits

---

## User Flow

### 1. Extension Installation
```
User installs extension from Chrome Web Store
  ↓
Extension adds side panel icon to Chrome toolbar
  ↓
User configures API key (stored in chrome.storage.local)
```

### 2. Content Input
```
User opens side panel
  ↓
[Option A] Upload file (PDF/DOCX/image)
  OR
[Option B] Paste/type text content
  OR
[Option C] Extract text from current webpage
  ↓
User selects theme from dropdown (default: Botanical)
  ↓
User clicks "Generate Presentation"
```

### 3. Processing Pipeline

```
┌─────────────────────────────────────────────────────────┐
│ FRONTEND (Chrome Extension)                             │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  1. User Input Handler                                  │
│     • Validate file format                              │
│     • Read file content (PDF/DOCX → text)              │
│     • Extract images if present                         │
│     • Prepare request payload                           │
│                                                          │
│  ↓                                                       │
│                                                          │
│  2. API Request to Backend                              │
│     • Send content + metadata                           │
│     • Include theme selection                           │
│                                                          │
└─────────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────────┐
│ BACKEND (Express Server)                                │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  3. Content Processing                                  │
│     • Parse structured content (if needed)              │
│     • Validate input length                             │
│     • Prepare Gemini prompt                             │
│                                                          │
│  ↓                                                       │
│                                                          │
│  4. Gemini AI Generation                                │
│     • Send content-only prompt                          │
│     • AI analyzes content structure                     │
│     • AI generates slide content array                  │
│     • Returns JSON: {slides: [...]}                     │
│                                                          │
│  ↓                                                       │
│                                                          │
│  5. Optional: Image Search                              │
│     • Extract keywords from slide content               │
│     • Query Pexels API                                  │
│     • Return image URLs                                 │
│                                                          │
│  ↓                                                       │
│                                                          │
│  6. Return structured data to frontend                  │
│                                                          │
└─────────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────────┐
│ FRONTEND (PowerPoint Generation)                        │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  7. Load Theme Configuration                            │
│     • Get theme from registry                           │
│     • Load layout definitions                           │
│     • Initialize background manager (if botanical)      │
│                                                          │
│  ↓                                                       │
│                                                          │
│  8. Generate Slides                                     │
│     For each slide in AI response:                      │
│       • Get layout definition for slide type            │
│       • Apply background (PNG or color)                 │
│       • Rotate backgrounds (if botanical)               │
│       • Position title (x, y, w, h from layout)         │
│       • Calculate adaptive font size (20-32pt)          │
│       • Position content with proper spacing            │
│       • Add images if present (aspect ratio preserved)  │
│       • Apply theme colors and fonts                    │
│       • Add speaker notes                               │
│                                                          │
│  ↓                                                       │
│                                                          │
│  9. Export & Download                                   │
│     • Generate PPTX blob with PptxGenJS                 │
│     • Trigger browser download                          │
│     • Show success message                              │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

### 4. Download & Use
```
PPTX file downloads to user's computer
  ↓
User opens in PowerPoint/Google Slides/etc.
  ↓
Edit and present as needed
```

---

## Theme System Architecture

### Design Philosophy
**Frontend-Controlled**: All theme styling and layouts are defined in the frontend. The AI only generates content, not design decisions.

### Theme Configuration Flow
```
1. Theme defined in frontend/src/themes/{themeName}.ts
   ↓
2. Exported via frontend/src/themes/index.ts registry
   ↓
3. User selects theme in ThemeSelector component
   ↓
4. Selected theme ID passed to PowerPointGenerator
   ↓
5. Generator loads theme config and layout definitions
   ↓
6. Each slide type uses its layout definition for positioning
```

### Layout Definition System

Each slide type has a `LayoutDefinition` that specifies:

```typescript
LayoutDefinition {
  // Background (PNG path or hex color)
  background: string
  
  // Title positioning & styling
  titleX: number      // X position (inches)
  titleY: number      // Y position (inches)
  titleW: number      // Width (inches)
  titleH: number      // Height (inches)
  titleSize: number   // Font size (pt)
  titleColor: string  // Hex color
  titleAlign?: 'left' | 'center' | 'right'
  titleBold?: boolean
  
  // Content positioning & styling
  contentX: number
  contentY: number
  contentW: number
  contentH: number
  contentSize: number
  contentColor: string
  contentAlign?: 'left' | 'center' | 'right'
  
  // Image positioning (if applicable)
  imageX?: number
  imageY?: number
  imageW?: number
  imageH?: number
  
  // Optional decorations
  useUnderline?: boolean
  underlineColor?: string
}
```

### Current Themes

#### Botanical Theme
- **Visual Style**: Natural, organic with botanical PNG backgrounds
- **Backgrounds**: 9 PNG images (title, basic_1-4, half_1-3, two_column_1)
- **Fonts**: 
  - Headings: "Shadows Into Light Two" (80pt)
  - Body: "Poppins" (20-32pt adaptive)
- **Colors**:
  - Titles: #6D7738 (olive green)
  - Body text: #000000 (pure black)
- **Special Features**:
  - Background rotation (no repeats until all used)
  - Adaptive font sizing based on content length
  - Right-side text positioning on half_* backgrounds (60% width)
  - All titles/subtitles uppercase

#### Corporate Theme
- **Visual Style**: Professional, clean with solid colors
- **Backgrounds**: Solid color (#FFFFFF)
- **Fonts**: Standard sans-serif
- **Colors**: Traditional business palette

---

## Key Technical Features

### 1. Adaptive Font Sizing
Content font size scales from 32pt (short content) to 20pt (long content) based on character count:
- ≤100 chars: 32pt
- ≤200 chars: 30pt
- ≤350 chars: 28pt
- ≤500 chars: 26pt
- ≤700 chars: 24pt
- ≤900 chars: 22pt
- >900 chars: 20pt

### 2. Background Rotation (Botanical Theme)
- **Algorithm**: Fisher-Yates shuffle
- **Two pools**: basic_* (4 images) and half_* (3 images)
- **Behavior**: All images used once before any repeat
- **Reset**: New shuffle sequence for each presentation

### 3. Image Handling
- **Aspect Ratio Preservation**: Images never distorted
- **Sizing Strategy**: Fit within layout bounds, letterbox if needed
- **Supported Formats**: PNG, JPG, WebP (as data URLs)
- **Styling**: Optional shadows, borders, rounded corners

### 4. Internationalization
- **Supported Languages**: 50+ via i18next
- **Locale Files**: frontend/_locales/{lang}/messages.json
- **Chrome Extension Format**: Uses Chrome's i18n system
- **Dynamic Loading**: Language detected from browser settings

### 5. Error Handling
- **File validation**: Format and size checks
- **API error recovery**: Graceful degradation
- **Image fallbacks**: Continue without images if unavailable
- **User feedback**: Clear error messages in UI

---

## Data Flow

### Slide Data Structure
```typescript
Slide {
  layout: 'title_slide' | 'bullet_points' | 'two_column' | 
          'quote' | 'big_number' | 'image_text' | 'image_full' | 
          'questions' | 'conclusion'
  title?: string
  content: string[]
  imageIndex?: number       // Index in images array
  imageData?: string        // Base64 data URL
  imageCredit?: string      // Attribution
  useImage?: boolean
  speakerNotes?: string
}
```

### Presentation Data Structure
```typescript
PresentationData {
  title: string
  slides: Slide[]
  metadata?: {
    author?: string
    company?: string
    subject?: string
  }
}
```

### API Request/Response
```typescript
// Request to backend
POST /api/generate
{
  content: string
  tone?: string
  length?: 'short' | 'medium' | 'long'
  includeImages?: boolean
}

// Response from backend
{
  success: boolean
  presentation: PresentationData
  images?: string[]
  error?: string
}
```

---

## Extension Points

### Adding a New Theme
1. Create `frontend/src/themes/{themeName}.ts`
2. Define `ThemeConfig` with all layout definitions
3. Export from `frontend/src/themes/index.ts`
4. Add theme preview images to `public/themes/{themeName}/`
5. Update `ThemeSelector` component if needed

### Adding a New Slide Type
1. Add type to `Slide['layout']` union in types
2. Create layout definition in theme configs
3. Add handler method in `pptxGenerator.ts`: `create{Type}Slide()`
4. Update `createSlide()` switch statement
5. Update backend prompt to generate new type

### Adding a New Language
1. Create `frontend/_locales/{lang}/messages.json`
2. Add translations for all message keys
3. Language automatically available in extension

---

## Development Workflow

### Setup
```bash
# Install dependencies
cd frontend && npm install
cd backend && npm install
cd presentation-viewer && npm install

# Configure environment
# Add GEMINI_API_KEY to backend/.env
# Add PEXELS_API_KEY to backend/.env (optional)
```

### Development
```bash
# Start backend server
cd backend && npm run dev

# Start frontend dev server (with hot reload)
cd frontend && npm run dev

# Load unpacked extension in Chrome
# Navigate to chrome://extensions
# Enable "Developer mode"
# Click "Load unpacked" and select frontend/dist
```

### Testing
```bash
# Run backend tests
cd backend && npm test

# Run frontend tests
cd frontend && npm test
```

### Build & Deploy
```bash
# Build production extension
cd frontend && npm run build

# Output: frontend/dist/
# Zip dist/ folder for Chrome Web Store upload
```

---

## Security Considerations

- **API Keys**: Stored in chrome.storage.local (encrypted by Chrome)
- **Content Sanitization**: All user inputs validated and sanitized
- **Manifest V3**: Uses latest security standards
- **CORS**: Backend configured for extension origin only
- **No Eval**: No dynamic code execution
- **CSP**: Content Security Policy in manifest.json

---

## Performance Optimizations

- **Lazy Loading**: Components loaded on demand
- **Image Optimization**: Compressed data URLs
- **Caching**: Theme configs cached in memory
- **Batch Processing**: Multiple slide operations in single pass
- **Minimal Re-renders**: React optimization with useMemo/useCallback

---

## Future Enhancements

- [ ] Additional themes (Modern, Minimal, Dark, etc.)
- [ ] Custom theme creator UI
- [ ] Animation support in slides
- [ ] Chart/graph generation
- [ ] Slide templates library
- [ ] Collaborative editing
- [ ] Cloud storage integration
- [ ] Real-time preview before generation

---

## Support & Documentation

- **GitHub Repository**: [Link to repo]
- **Chrome Web Store**: [Link to listing]
- **User Guide**: README.md
- **API Documentation**: backend/README.md
- **Security Policy**: to_read/SECURITY.md

---

**Last Updated**: February 3, 2026  
**Version**: 2.0  
**Maintainer**: Preza Development Team
