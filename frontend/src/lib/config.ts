// Centralised backend URL configuration
// Production builds always use Render endpoint
// Development (vite serve) can use localhost from .env

export const getBackendUrl = (): string => {
  // Allow explicit override even in production builds (e.g. local unpacked testing).
  if (import.meta.env.VITE_BACKEND_URL) {
    return import.meta.env.VITE_BACKEND_URL;
  }

  // In production builds, default to Render.
  if (!import.meta.env.DEV) {
    return 'https://preza.onrender.com';
  }

  return 'https://preza.onrender.com';
};

export const BACKEND_URL = getBackendUrl();
