// Centralised backend URL configuration
// Production builds always use Render endpoint
// Development (vite serve) can use localhost from .env

export const getBackendUrl = (): string => {
  // In production builds, always use Render
  if (!import.meta.env.DEV) {
    return 'https://preza.onrender.com';
  }

  // In development, allow localhost from .env
  const url = import.meta.env.VITE_BACKEND_URL || 'https://preza.onrender.com';
  return url;
};

export const BACKEND_URL = getBackendUrl();
