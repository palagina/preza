/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AI_PROVIDER?: 'openai' | 'gemini';
  readonly VITE_AI_MODEL?: string;
  readonly VITE_MONETIZE_ENABLED?: string;
  readonly VITE_MONETIZE_PROJECT_PUBLIC_KEY?: string;
  readonly VITE_MONETIZE_PAYWALL_ID?: string;
  readonly VITE_MONETIZE_PAID_OFFER_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
