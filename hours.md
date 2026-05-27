# Work Hours — Preza

**Project period:** November 2025 – May 2026  
**Repository:** https://github.com/palagina/preza

---

## Phase 1 — Planning & Research

*Understanding the problem space, selecting technologies, and designing the overall architecture before writing any code.*

| Date | Hours | Task |
|------|------:|------|
| 2025-11-18 | 2 | Research Chrome Extension Manifest V3 architecture and side panel API |
| 2025-11-19 | 2 | Evaluate AI providers: Gemini 1.5 Flash vs Pro vs OpenAI for structured JSON output |
| 2025-11-19 | 2 | Design system architecture: browser extension ↔ backend ↔ AI pipeline |
| 2025-11-20 | 2 | Research PPTX generation options: PptxGenJS (client-side) vs python-pptx (server-side) |
| 2025-11-20 | 2 | Plan rate-limiting approach, define API contract between frontend and backend |
| 2025-11-21 | 2 | Project scaffold: repository, Vite + CRXJS setup, Tailwind, TypeScript config |
| 2025-11-15 | 2 | Competitive analysis: survey existing presentation tools and AI-powered slide generators |
| 2025-11-16 | 2 | Proof-of-concept prototype: test Gemini API with sample document input |

**Phase total: 16 h**

---

## Phase 2 — Backend Foundation

*Express server, Gemini AI integration, MongoDB, rate limiting, and content moderation.*

| Date | Hours | Task |
|------|------:|------|
| 2025-11-21 | 3 | Express server setup: routes, CORS, environment configuration, Render deployment |
| 2025-11-21 | 3 | Content moderation integration with OpenAI Moderation API |
| 2025-12-04 | 3 | MongoDB connection, rate-limiting counters (per-installation + per-IP), admin endpoint |
| 2025-12-08 | 2 | Rate limit display endpoint; installation ID tracking |
| 2025-12-08 | 2 | Backend logging, Render deployment fixes (Node version, static config) |
| 2025-12-10 | 3 | MongoDB hardening: explicit TLS, IPv4 fix, index creation (TTL, unique) |
| 2025-12-11 | 2 | Server stability: graceful shutdown, error recovery, user-save guard |
| 2025-12-15 | 2 | Pexels image search service integration |
| 2025-12-18 | 1 | Add image URL logging for debugging |
| 2025-12-04 | 2 | Validation and sanitization helpers (`utils.js`): filename sanitation, text length guards, structured-data checks |
| 2025-12-08 | 2 | Email notification feature: SMTP integration, feedback email templating |
| 2025-12-11 | 2 | Security middleware: CSP headers, XSS protection, rate-limit abuse prevention |
| 2026-01-09 | 1 | Rate-limit reset timing: edge-case debugging for hourly / daily boundary rollovers |
| 2025-12-14 | 3 | API route design and full implementation: `/generate`, `/image`, `/rate-limit` endpoints |
| 2025-12-15 | 4 | MongoDB schema design: analytics collection, rate-limit documents, installation records |
| 2025-12-20 | 4 | Rate limiting algorithm: sliding window counters, per-installation and per-IP logic |
| 2025-12-22 | 3 | Backend error handling: structured error responses, retry logic, payload size validation |
| 2026-01-03 | 4 | API integration testing with Postman: all endpoints, edge cases, malformed input |
| 2026-01-10 | 4 | Backend debugging marathon: MongoDB connection drops, memory leaks, 503 errors on Render |
| 2026-01-15 | 3 | Performance tuning: gzip compression, connection pooling, query projection optimisation |
| 2026-02-01 | 3 | Refactor: extract route handlers, introduce `constants.js`, clean up magic strings |
| 2026-02-15 | 3 | Dual AI provider architecture: Gemini and OpenAI switching, provider-agnostic interface |
| 2026-04-01 | 3 | Analytics data pipeline: per-presentation metadata capture, aggregation queries |
| 2026-04-15 | 4 | Extended server review and bug-fixing sprint: edge cases in rate limiting and file handling |
| 2026-04-20 | 2 | Request size limits, connection timeout tuning, Render cold-start mitigation |
| 2026-04-22 | 2 | Backend logging improvements: structured JSON logs, error categorisation |

**Phase total: 70 h**

---

## Phase 3 — Frontend Development

*React side panel UI, file upload, DOCX/image parsing, Chrome API integration, service worker.*

| Date | Hours | Task |
|------|------:|------|
| 2025-11-21 | 3 | Chrome Extension manifest (V3), side panel entry point, service worker scaffold |
| 2025-12-04 | 2 | File upload component: drag-and-drop, type validation, size limits |
| 2025-12-11 | 3 | DOCX parsing with Mammoth.js; image-to-base64 conversion pipeline |
| 2025-12-12 | 2 | Deployment fix; theme rendering in frontend |
| 2025-12-13 | 2 | Chrome Identity API integration fixes |
| 2025-12-24 | 2 | PptxGenJS generator fixes; UI text and copy improvements |
| 2025-12-26 | 3 | Image size limit enforcement (100 MB); fix image slot allocation logic |
| 2026-01-02 | 2 | Feedback popup component; presentation viewer link in UI |
| 2026-01-05 | 2 | Filename sanitisation; cleanup of unused imports and dead code |
| 2026-05-05 | 2 | Doc and photo upload fixes after template pipeline migration |
| 2026-05-13 | 1 | Restore file counter display in UI |
| 2026-01-02 | 2 | TemplateSelector component (264 lines): thumbnail grid, hover preview, selection state management |
| 2026-01-28 | 2 | Supporting UI components: AccordionInstructions, ProcessingStatus, ErrorBoundary, StarIcon, Rating |
| 2025-12-01 | 3 | Chrome Extension side panel architecture: permissions, lifecycle hooks, message passing |
| 2025-12-05 | 3 | React component architecture planning: state management, prop types, component hierarchy |
| 2025-12-16 | 4 | Main App.tsx implementation: file handling, state machine, multi-step user flow |
| 2025-12-28 | 3 | Service worker message handling: request forwarding and response streaming |
| 2026-01-10 | 3 | `aiClient.ts`: request formatting, response parsing, streaming, error handling |
| 2026-01-12 | 3 | `imageParser.ts`: canvas-based resizing, base64 conversion, format validation |
| 2026-02-01 | 3 | Responsive layout and Tailwind CSS styling iterations across all components |
| 2026-02-10 | 2 | UX iteration: loading states, error messages, empty states, transition animations |
| 2026-03-01 | 3 | Chrome API mock (`chromeMock.ts`): full browser dev mode compatibility layer |

**Phase total: 55 h**

---

## Phase 4 — AI & Prompt Engineering

*Designing, iterating, and tuning Gemini and GPT prompts for reliable structured JSON output.*

| Date | Hours | Task |
|------|------:|------|
| 2025-11-21 | 2 | Initial Gemini prompt: slide structure, JSON schema definition |
| 2025-12-08 | 2 | Model parameter tuning (temperature, safety settings) |
| 2025-12-11 | 2 | Slide adaptation: mapping AI JSON output to layout types |
| 2026-01-06 | 2 | Prompt fix: improved layout diversity enforcement |
| 2026-01-23 | 2 | Upgrade to Gemini 2.5 Flash; test new model output format |
| 2026-05-05 | 2 | Prompt update for template-based layout selection |
| 2026-05-12 | 2 | Language-aware instructions: multi-language output prompt strategy |
| 2026-02-15 | 2 | Prompt regression testing: compare output across Gemini Flash / Pro / GPT-4o mini |

**Phase total: 16 h**

---

## Phase 5 — Presentation Themes & Design

*Designing the visual theme system: custom themes in PptxGenJS, then migration to real .pptx templates.*

| Date | Hours | Task |
|------|------:|------|
| 2025-12-11 | 3 | Initial theme system: 4 themes with master slides, shapes, gradients |
| 2026-01-28 | 3 | Theme upgrade: new slide layouts, background styles, bug fixes |
| 2026-01-29 | 2 | Theme consolidation: reduced to 4 well-tested themes |
| 2026-02-04 | 3 | Botanical theme: background illustrations, colour palette |
| 2026-03-09 | 3 | Coffee Break theme: design, layout definition, integration |
| 2026-03-10 | 2 | Coffee Break theme polish and final testing |
| 2026-03-09 | 2 | Corporate theme fixes; remove dead styling code |
| 2026-02-05 | 2 | Theme thumbnail creation: design and export 18 preview images (3 per template × 6 themes) |
| 2026-03-15 | 2 | Cross-theme visual consistency review and fine-tuning of colour palettes |

**Phase total: 22 h**

---

## Phase 6 — PowerPoint Template Pipeline

*Migrating from client-side PptxGenJS to a server-side python-pptx pipeline with real .pptx templates.*

| Date | Hours | Task |
|------|------:|------|
| 2026-04-27 | 3 | Backend architecture for template pipeline: Node subprocess calling Python |
| 2026-04-27 | 2 | Initial `.pptx` template file and placeholder extraction script |
| 2026-04-28 | 3 | New template structure; thumbnail extraction; additional layout types |
| 2026-04-28 | 2 | Placeholder mapping JSON files for all 6 templates |
| 2026-05-05 | 3 | `generate.py`: full python-pptx renderer with layout routing |
| 2026-05-05 | 2 | Fix templates and prompt alignment after migration |
| 2026-05-06 | 1 | Fix pip install on Render for Python dependencies |
| 2026-04-27 | 2 | Source and prepare 6 professional `.pptx` template files; analyse PPTX XML placeholder structure |
| 2026-05-05 | 2 | Debug stdin/stdout encoding between Node.js subprocess and Python; handle binary PPTX output |
| 2026-04-29 | 3 | Layout routing logic in `generate.py`: title, content, two-column, and image layouts |
| 2026-05-01 | 3 | Text overflow and truncation handling; font scaling for long slide content |
| 2026-05-03 | 2 | Font, colour, and spacing consistency audit across all 6 templates |

**Phase total: 28 h**

---

## Phase 7 — Analytics & Stats Viewer

*Usage analytics, MongoDB TTL indexes, and the standalone presentation stats viewer service.*

| Date | Hours | Task |
|------|------:|------|
| 2026-01-02 | 2 | Initial presentation viewer service and test coverage |
| 2026-04-07 | 2 | MongoDB TTL index: retain approximately 60 days of analytics |
| 2026-04-07 | 2 | Weekly stats aggregation endpoint |
| 2026-04-07 | 2 | Stats viewer deployment prep (Render service, static files) |
| 2026-04-07 | 2 | Presentation viewer: public interface, authentication |
| 2026-05-06 | 2 | Stats persistence fix; verified analytics saving correctly |
| 2026-04-08 | 3 | Stats viewer `app.js` (390 lines): chart rendering, filtering, date range picker |
| 2026-04-10 | 3 | Presentation viewer authentication flow and session management |
| 2026-04-12 | 2 | Deployment and integration of stats viewer with main backend analytics |

**Phase total: 20 h**

---

## Phase 9 — Internationalisation

*i18next integration and translations for 50+ locales.*

| Date | Hours | Task |
|------|------:|------|
| 2025-12-24 | 2 | i18next setup, language detection, namespace structure |
| 2026-01-05 | 2 | Translations for 7 primary languages (EN, RU, ES, DE, FR, ZH, JA) |
| 2026-01-28 | 1 | Small i18n fixes and missing key additions |
| 2026-03-11 | 2 | Extended locale coverage to 50+ languages for Chrome Web Store requirements |
| 2026-03-11 | 2 | Create `messages.json` for all 52 Chrome `_locales` directories: format, translate, validate |
| 2026-01-28 | 2 | LanguageSelector component: dropdown UI, browser language auto-detect, persistent preference |
| 2026-02-01 | 2 | Translation QA: verify all UI strings render correctly in 7 primary languages |
| 2026-04-01 | 2 | RTL language support investigation and layout adjustments for Arabic and Hebrew |

**Phase total: 15 h**

---

## Phase 10 — Testing

*Backend Jest suite, frontend Vitest suite, and manual end-to-end testing.*

| Date | Hours | Task |
|------|------:|------|
| 2026-01-02 | 2 | Initial test coverage: backend route tests |
| 2026-03-11 | 1 | Removed outdated test, updated test fixtures |
| 2026-05-05 | 3 | Backend Jest suite: server, prompts, imageService modules |
| 2026-05-05 | 3 | Frontend Vitest suite: component tests, Chrome API mocks |
| 2026-05-05 | 1 | Jest config fixes: coverage thresholds, module resolution |
| 2026-05-12 | 1 | Fix failing tests after language instructions change |
| 2026-01-05 | 2 | Manual end-to-end testing sessions: DOCX, image, and text inputs across Chrome and browser dev mode |
| 2026-02-15 | 2 | Test coverage expansion: edge cases for malformed DOCX, oversized images, network errors |
| 2026-03-20 | 2 | Mock infrastructure improvements: Chrome API mocks, fetch interceptors |
| 2026-05-13 | 1 | Test configuration: coverage thresholds, reporters, CI pipeline integration |

**Phase total: 18 h**

---

## Phase 11 — Production, Deployment & Polish

*Chrome Web Store submission, Render deployment configuration, performance and production hardening.*

| Date | Hours | Task |
|------|------:|------|
| 2025-12-08 | 2 | First production deployment to Render; environment variable setup |
| 2026-01-05 | 1 | Production build cleanup; version bump |
| 2026-03-11 | 3 | Chrome Web Store featured badge requirements: manifest fixes, quality review |
| 2026-05-05 | 1 | Compressed build output for smaller extension package |
| 2026-05-06 | 1 | Node version pin on Render |
| 2026-01-20 | 2 | Chrome Web Store submission preparation: screenshots, promo tiles, store listing copy |
| 2026-02-20 | 2 | Post-submission review: address reviewer feedback, fix manifest declarations |

**Phase total: 12 h**

---

## Phase 12 — Documentation

*README, architecture document, security notes, and inline code documentation.*

| Date | Hours | Task |
|------|------:|------|
| 2025-12-10 | 1 | Initial README draft |
| 2026-01-05 | 1 | Code cleanup, inline comment review |
| 2026-04-07 | 1 | Architecture documentation |
| 2026-05-27 | 2 | Final README: live links, AI use explanation, work hours |
| 2026-05-27 | 1 | Repository cleanup: remove redundant docs, fix gitignore |
| 2026-03-01 | 2 | API documentation: endpoint reference with example requests and responses |

**Phase total: 8 h**

---

## Summary

| Phase | Hours |
|-------|------:|
| 1 — Planning & Research | 16 |
| 2 — Backend Foundation | 70 |
| 3 — Frontend Development | 55 |
| 4 — AI & Prompt Engineering | 16 |
| 5 — Presentation Themes & Design | 22 |
| 6 — PowerPoint Template Pipeline | 28 |
| 7 — Analytics & Stats Viewer | 20 |
| 9 — Internationalisation | 15 |
| 10 — Testing | 18 |
| 11 — Production, Deployment & Polish | 12 |
| 12 — Documentation | 8 |
| **Total** | **280** |
