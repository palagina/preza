// Monetize placeholders (set real values later)

export const MONETIZE_ENABLED = import.meta.env.VITE_MONETIZE_ENABLED === 'true';
export const MONETIZE_PROJECT_PUBLIC_KEY = import.meta.env.VITE_MONETIZE_PROJECT_PUBLIC_KEY || '';
export const MONETIZE_PAYWALL_ID = import.meta.env.VITE_MONETIZE_PAYWALL_ID || '';
export const MONETIZE_PAID_OFFER_ID = import.meta.env.VITE_MONETIZE_PAID_OFFER_ID || '';
