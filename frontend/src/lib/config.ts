// Centralised backend URL configuration
// Enforces HTTPS for all remote connections, allows HTTP only for localhost

export const getBackendUrl = (): string => {
  const url = import.meta.env.VITE_BACKEND_URL || 'https://preza.onrender.com';

  // Allow http for localhost development
  if (url.includes('localhost') || url.includes('127.0.0.1')) {
    return url;
  }

  // Always enforce HTTPS for remote
  if (!url.startsWith('https://')) {
    throw new Error('Invalid backend configuration - HTTPS required');
  }

  return url;
};

export const BACKEND_URL = getBackendUrl();
