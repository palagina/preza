# Preza Architecture

Last reviewed: 2026-10-17

## Overview

Preza is a Manifest V3 Chrome extension backed by a Node.js API. The browser gathers and parses user input; the backend asks Gemini or OpenAI to produce slide data; a Python `python-pptx` process renders that data into the selected PowerPoint template. The browser downloads the finished `.pptx` from the backend.

**PowerPoint generation is server-side.** The frontend does not use PptxGenJS to create the presentation.

## Main components

### Chrome extension frontend

- React, TypeScript, Vite, and CRXJS extension packaging.
- The side panel accepts typed text, documents, and image files, and lets the user select a template and interface language.
- PDF and DOCX content is parsed in the browser. The frontend sends the extracted text and uploaded images to the backend.
- `frontend/src/lib/aiClient.ts` sends the request to `POST /api/generate` and downloads the returned PowerPoint file.

### Node.js backend

- Express API in `backend/server.js`.
- Prompt construction in `backend/prompts.js`.
- Gemini and OpenAI provider adapters in `backend/ai/`.
- Input validation, prompt generation, AI response parsing, slide normalization, image handling, optional MongoDB analytics, and subprocess orchestration.
- Optional Pexels integration for stock images.

### Python PowerPoint renderer

- `backend/ppt-templates/generate.py` uses `python-pptx` and Pillow.
- `backend/ppt-templates/templates/` contains the PowerPoint template files.
- `backend/ppt-templates/mappings/` maps Preza layout names to each template's slide layouts and placeholders.
- The Node server sends JSON to the Python process over stdin. The Python process writes the `.pptx` bytes to stdout and diagnostics to stderr.

### Presentation viewer

`presentation-viewer/` is a separate web application for viewing presentations. It is not part of the PPTX generation pipeline.

## Generation flow

1. The user enters text or uploads files in the side panel.
2. The frontend extracts PDF/DOCX text and gathers image data. It includes the text, images, file names, selected template, and other request metadata in `POST /api/generate`.
3. The backend validates the input, applies content moderation and usage limits, and builds system and user prompts.
4. The selected provider generates slide JSON. The backend parses and validates the response, applies compatibility and image handling, and obtains any requested Pexels images.
5. The backend sends `{ templateId, slides }` to `generate.py`.
6. Python loads the selected template and mapping, renders each slide and speaker notes, then returns the `.pptx` bytes.
7. Express responds with the PowerPoint file; the extension downloads it.

## Image handling

- Uploaded images are sent to the backend and can be embedded into the final deck using a slide's `imageIndex`.
- **Current limitation:** the AI generation adapters receive the text prompts, not the uploaded image bytes. The model can choose image indices based on the prompt, but it does not currently inspect image contents. Image understanding requires wiring image parts into the Gemini/OpenAI requests.
- Pexels images are fetched server-side when a generated slide requests a stock image and a Pexels API key is configured.
- Uploaded image data is passed to the renderer for embedding; presentation analytics store metadata rather than the generated `.pptx` itself.

## API surface

The primary endpoint is `POST /api/generate`. Other routes in `backend/server.js` include:

- `GET /health`, `GET /api/templates`
- `GET /api/limits`, `POST /api/reset-limits`, `POST /api/grant-review-bonus`
- `POST /api/presentations`, `GET /api/presentations`, `GET /api/presentations/:id`
- `GET /api/stats`, `POST /api/events`, `GET /api/uninstall`, `GET /api/feedback-form`

MongoDB is optional. When configured, it stores usage counters, analytics events, and presentation metadata. The application can generate presentations without MongoDB.

## Repository map

```text
frontend/                 Chrome extension UI and request client
backend/server.js          Express API and generation orchestration
backend/prompts.js         Prompt construction
backend/ai/                Gemini and OpenAI adapters
backend/utils.js           Validation, sanitization, outline, and filename helpers
backend/analytics.js       Event allowlist and metadata sanitization
backend/ppt-templates/     Python renderer, templates, and layout mappings
presentation-viewer/       Separate presentation viewer
```

## Development and tests

- Backend tests: run `npm test` from `backend/`.
- Frontend tests: run `npm test` from `frontend/`.
- Build the extension: run `npm run build` from `frontend/`.
- The backend requires Node.js 22 and a Python environment with dependencies from `backend/ppt-templates/requirements.txt`.
- Configure the desired AI provider API key in the backend environment. `PEXELS_API_KEY` and `MONGODB_URI` are optional.
