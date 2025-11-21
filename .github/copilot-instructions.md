<!-- Workspace-specific instructions for GitHub Copilot -->

# Chrome Extension: Document to Presentation Converter

## Project Overview
This is a Chrome Extension (Manifest V3) that transforms documents, images, and text into PowerPoint presentations using Google Gemini AI.

## Tech Stack
- **Framework**: React with TypeScript
- **Build Tool**: Vite with CRXJS plugin
- **Styling**: Tailwind CSS
- **AI**: Google Gemini 1.5 Flash/Pro
- **Libraries**:
  - pdfjs-dist (PDF parsing)
  - mammoth (DOCX parsing)
  - pptxgenjs (PowerPoint generation)
  - @google/generative-ai (Gemini API)

## Extension Architecture
- **Side Panel**: Main UI for file uploads and text input
- **Service Worker**: Background script for API calls and processing
- **Content Scripts**: Optional page content extraction

## Development Guidelines
- Use TypeScript for type safety
- Follow Chrome Extension Manifest V3 standards
- Structure Gemini prompts to return JSON (not Markdown)
- Store API keys in chrome.storage.local
- Use structured output from Gemini for slide generation
