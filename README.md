# Preza

Preza is a Chrome side-panel extension that turns text, Word documents, and images into editable PowerPoint presentations. The extension sends content to a Node.js backend, which uses OpenAI or Gemini to prepare slides and a Python renderer to create the `.pptx`.

Webpage in zip file getpreza-site.zip deployed in Cloudfare, domen bought on https://porkbun.com/ - get.preza.com.

[Install Preza from the Chrome Web Store](https://chromewebstore.google.com/detail/ai-presentation-maker/jknpnodnikhjihaejobkgmnfnghejeik)

## Develop

Requirements: Node.js 24, Python 3, and an API key for OpenAI or Gemini.

```sh
# Backend
cd backend
npm install
python3 -m venv .venv
.venv/bin/pip install -r ppt-templates/requirements.txt
```

Create `backend/.env` and set `OPENAI_API_KEY` and/or `GEMINI_API_KEY`, then start the server with `npm run dev`. The frontend uses OpenAI by default; requests can select Gemini with `aiProvider: "gemini"`.

In another terminal:

```sh
cd frontend
npm install
echo "VITE_BACKEND_URL=http://localhost:3000" > .env
npx vite --mode dev --host
```

Open the Vite URL shown in the terminal for browser-based development. To build and load the extension in Chrome, run `npm run build` in `frontend`, then load `frontend/dist` from `chrome://extensions`.

Tests: run `npm test` in `backend` and `npm test -- --run` in `frontend`.
For real PowerPoint rendering checks, run `.venv/bin/python3 -m unittest discover -s ppt-templates -p 'test_*.py'` in `backend`.

## Deploy and configure

Render deployment is defined in [`render.yaml`](./render.yaml). Keep AI and payment secrets in the backend environment, never in the extension.

| Backend variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` or `GEMINI_API_KEY` | Required AI provider key |
| `MONGODB_URI` | Optional persistence, usage tracking, and subscription state |
| `PEXELS_API_KEY` | Optional stock image search |
| `PAYWALL_ENABLED` | Set to `false` to disable the paywall |
| `DODO_API_KEY`, `DODO_WEBHOOK_SECRET`, `DODO_MODE` | Dodo Payments credentials and mode (`test` or `live`) |
| `DODO_PRODUCT_ID_MONTHLY`, `DODO_PRODUCT_ID_YEARLY` | Dodo subscription product IDs |
| `GOOGLE_CLIENT_ID` | Google sign-in for subscription checkout |
| `PAYWALL_MONTHLY_PRICE`, `PAYWALL_YEARLY_PRICE` | Prices displayed in the extension; default to `3.99` and `24.99` USD |

Set Dodo’s product prices separately to match the displayed prices. Once a compatible extension release is published, changing the display-price variables only requires a backend redeploy—not another extension release. The paywall currently targets US users.

## Notes

- User content is sent to the configured AI provider to generate slides. See the [privacy policy](https://limbotools.tilda.ws/preza_privacy).
- `presentation-viewer/` is a separate, unauthenticated admin utility. Run it locally only; do not expose it publicly without adding authentication.
- In the viewer's User Actions tab, select **Saw paywall** to filter the latest 300 users by recorded `paywall_shown` events (retained for 28 days).
- Do not commit `.env` files, API keys, payment credentials, or database credentials.

## License

MIT
