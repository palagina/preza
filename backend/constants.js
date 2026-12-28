import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env before any process.env reads
dotenv.config({ path: path.resolve(__dirname, '.env') });

// ─── Regex patterns ───────────────────────────────────────────────────────────

// Big number auto-fix: capture a short metric token (digits/%, currency, K/M/B abbreviations)
export const BIG_NUMBER_AUTOFIX_RE = /(\$?\d[\d,]*(?:\.\d+)?%?|\d+%|\$\d+[BMK]?|[\d.]+[BMK])/;
// Diversity enforcement: detect candidate metric tokens from text slides
export const DIVERSITY_NUMBER_RE = /\d+%|\$\d+|\d+\$|\d[\d,]*(?:\.\d+)?[KMB]?%?|\d+ (billion|million|thousand|users|customers|companies|year|years|percent)/i;
export const DIVERSITY_EXTRACT_NUMBER_RE = /\$?\d[\d,]*(?:\.\d+)?[KMB]?%?|\d+%|[\d.]+[BMK]/;

// ─── AI models ────────────────────────────────────────────────────────────────

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
export const DEFAULT_OPENAI_MODEL = 'gpt-6-luna';

// ─── Rate limits ──────────────────────────────────────────────────────────────

const isProduction = process.env.NODE_ENV === 'production';
export const LIMITS = {
  hourly: isProduction ? 10 : 100,
  monthly: isProduction ? 20 : 1000,
};

// ─── Paywall (US-only freemium) ───────────────────────────────────────────────
// Free presentations (lifetime) before the paywall. Hard stop: no monthly free allowance.
export const PAYWALL_INTRO_FREE = 3;
export const PAYWALL_MONTHLY_FREE = 0;
// Presentations per month included in a paid subscription.
export const PAYWALL_PAID_MONTHLY = 35;
const parsePaywallPrice = (name, fallback) => {
  const value = process.env[name];
  if (value === undefined || value === '') return fallback;
  if (!/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(value) || Number(value) <= 0) {
    throw new Error(`${name} must be a positive amount with up to two decimal places`);
  }
  return Number(value);
};
export const PAYWALL_MONTHLY_PRICE = parsePaywallPrice('PAYWALL_MONTHLY_PRICE', 3.99);
export const PAYWALL_YEARLY_PRICE = parsePaywallPrice('PAYWALL_YEARLY_PRICE', 24.99);
export const PAYWALL_PRICES = {
  monthly: PAYWALL_MONTHLY_PRICE,
  yearly: PAYWALL_YEARLY_PRICE,
  currency: 'USD',
};
// Countries where the paywall is enforced. Everyone else stays ungated.
export const PAYWALL_COUNTRIES = ['US'];
// Comma-separated installation IDs additionally paywalled in any country (e.g. test users).
// Additive only: US users are always gated regardless of this list.
export const PAYWALL_TEST_INSTALLATION_IDS = (process.env.PAYWALL_TEST_INSTALLATION_IDS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
// Whether the paywall is active at all (kill-switch via env).
export const PAYWALL_ENABLED = process.env.PAYWALL_ENABLED !== 'false';

// ─── Local test overrides (never set in production) ───────────────────────────
// Force every request to appear as if it comes from this country (e.g. 'US').
export const TEST_COUNTRY = process.env.TEST_COUNTRY || null;
// Skip all free-tier allowances so the paywall triggers immediately.
export const TEST_PAYWALL_FORCE_BLOCKED = process.env.TEST_PAYWALL_FORCE_BLOCKED === 'true';

// ─── Dodo Payments ────────────────────────────────────────────────────────────
export const DODO_API_KEY = process.env.DODO_API_KEY || '';
export const DODO_WEBHOOK_SECRET = process.env.DODO_WEBHOOK_SECRET || '';
export const DODO_PRODUCT_ID = process.env.DODO_PRODUCT_ID || '';
// Plan-specific products. Monthly falls back to the legacy single product ID.
export const DODO_PRODUCT_ID_MONTHLY = process.env.DODO_PRODUCT_ID_MONTHLY || DODO_PRODUCT_ID;
export const DODO_PRODUCT_ID_YEARLY = process.env.DODO_PRODUCT_ID_YEARLY || '';
export const DODO_MODE = process.env.DODO_MODE === 'live' ? 'live' : 'test';
export const DODO_API_BASE = DODO_MODE === 'live'
  ? 'https://live.dodopayments.com'
  : 'https://test.dodopayments.com';

// ─── Google sign-in ───────────────────────────────────────────────────────────
// OAuth 2.0 Web client ID used to verify the id_token from the extension.
export const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';

// ─── CORS ─────────────────────────────────────────────────────────────────────

export const ALLOWED_ORIGINS = [
  'http://localhost',
  'http://localhost:5173',
  'http://localhost:3000',
  'https://preza.onrender.com',
  'https://preza-frontend.onrender.com',
  'chrome-extension://jknpnodnikhjihaejobkgmnfnghejeik',
];

export const ALLOWED_EXTENSION_IDS = [
  'jknpnodnikhjihaejobkgmnfnghejeik', // Published extension
  'ippjkcojdbaanoljoeomlllhonbmapnp',  // Local dev extension
  'gjcldehondodeljpiebbkihemlbdhhdp',  // Local unpacked build
];

// ─── Python / PPTX generation ─────────────────────────────────────────────────

export const PPT_TEMPLATES_DIR = path.resolve(__dirname, 'ppt-templates');
export const PYTHON_GENERATE_SCRIPT = path.join(PPT_TEMPLATES_DIR, 'generate.py');
export const PYTHON_BIN = process.env.PYTHON_BIN || 'python3';
export const PYTHON_GENERATE_TIMEOUT_MS = 90000; // 90 seconds

// ─── Template catalogue ───────────────────────────────────────────────────────

export const AVAILABLE_TEMPLATES = [
  {
    id: 'navy',
    name: 'Sapphire Night',
    description: 'Deep navy elegance for corporate excellence and timeless authority',
  },
  {
    id: 'emerald',
    name: 'Jade Garden',
    description: 'Fresh emerald green theme that energizes innovation and growth',
  },
  {
    id: 'executive_gold',
    name: 'Golden Lotus',
    description: 'Luxurious gold accents radiating prestige and premium quality',
  },
  {
    id: 'executive_green',
    name: 'Verdant Peace',
    description: 'Refined green sophistication for visionary business leaders',
  },
  {
    id: 'purple',
    name: 'Orchid Twilight',
    description: 'Bold royal purple commanding attention and creative vision',
  },
  {
    id: 'red',
    name: 'Rose Passion',
    description: 'Striking scarlet energy that ignites passion and decisive action',
  },
];
