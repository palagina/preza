# SEO Strategy for Chrome Extension

To rank your Chrome extension on the first pages of Google Search, you need a robust SEO strategy. Relying solely on the Chrome Web Store listing is not enough, especially for highly competitive keywords like "AI Presentation Maker".

## 1. The Problem: Generic Naming
Currently, your extension is named **"AI Presentation Maker"** (as seen in `manifest.json` and `messages.json`). 
- **High Competition:** You are competing with established giants (Microsoft Copilot, Canva, Gamma, SlidesAI) for these generic keywords.
- **Zero Brand Search:** Users cannot search for *your* specific tool because it doesn't have a unique name.

## 2. Action Plan: Rebrand & Optimize the Listing
- **Add a Brand Name:** Update your `messages.json` to include a brand name, for example: `"message": "Preza: AI Presentation Maker"`.
- **Keyword Density:** Ensure your Chrome Web Store description naturally repeats your core keywords (PowerPoint, Gemini AI, slides, presentation generator).
- **Localization:** You already have multiple locales setup—ensure the translated descriptions carry the right translated keywords for local Google searches.

## 3. Off-Page SEO: Build a Dedicated Landing Page
Google Search treats the Chrome Web Store as just another domain. To build your own domain authority, you need an external site.
- **Create a GitHub Pages Site:** Spin up a free landing page on GitHub Pages (e.g., `preza.github.io`).
- **Targeted Copy:** The H1 should be your primary keyword ("Create PPTX with AI inside Chrome"), with a clear Call to Action linking directly to your Chrome Web Store install URL.
- **Content Marketing:** Add a simple blog or "Guides" section to the landing page targeting long-tail keywords (e.g., "How to convert text to PowerPoint automatically").

## 4. Backlinks and Alternative Traffic (YouTube)
- **YouTube Tutorials:** Google indexes YouTube videos heavily for software "How To" searches. Create a 2-minute video: "How to use Preza AI Presentation Maker in Chrome". Link both the web store listing and your landing page in the description.
- **Backlinks:** Share your landing page (not just the Web Store link) on Product Hunt, Hacker News, Reddit (e.g., r/SideProject), and Medium. High-quality inbound links to your landing page will boost its domain authority, helping it rank higher in standard Google searches.
