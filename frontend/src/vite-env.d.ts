/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GEMINI_API_KEY?: string;
  readonly VITE_MONETIZE_ENABLED?: string;
  readonly VITE_MONETIZE_PROJECT_PUBLIC_KEY?: string;
  readonly VITE_MONETIZE_PAYWALL_ID?: string;
  readonly VITE_MONETIZE_PAID_OFFER_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
