// Gemini API Client using backend proxy
import type { GeminiResponse } from '../types';
import { getOrCreateInstallationId } from './limitsUtil';

// Validate backend URL - enforce HTTPS everywhere (except localhost)
const getBackendUrl = () => {
  const url = import.meta.env.VITE_BACKEND_URL || 'https://preza.onrender.com';
  
  // Allow http for localhost
  if (url.includes('localhost') || url.includes('127.0.0.1')) {
    return url;
  }
  
  // Always enforce HTTPS for remote
  if (!url.startsWith('https://')) {
    console.error('Security Error: Backend URL must use HTTPS');
    throw new Error('Invalid backend configuration - HTTPS required');
  }
  
  return url;
};

const BACKEND_URL = getBackendUrl();

export class GeminiClient {

  async generateSlidesFromText(
    text: string, 
    images?: string[], 
    fileName?: string, 
    imageNames?: string[],
    language?: string
  ): Promise<GeminiResponse> {
    const hasImages = !!(images && images.length > 0);
    const imageCount = hasImages ? images!.length : 0;

    try {
      const installationId = await getOrCreateInstallationId();
      const response = await fetch(`${BACKEND_URL}/api/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-installation-id': installationId,
        },
        body: JSON.stringify({
          text,
          images: images || [],
          hasImages,
          imageCount,
          fileName: fileName || undefined,
          imageNames: imageNames || undefined,
          language: language || 'en',
        }),
      });

      if (!response.ok) {
        let errorMessage = 'Failed to generate presentation';
        try {
          const data = await response.json();
          // Handle rate limiting
          if (response.status === 429) {
            const minutes = Math.ceil((data.resetIn || 0) / 60000);
            throw new Error(data.message || `Rate limit exceeded. Try again in ${minutes} minute${minutes !== 1 ? 's' : ''}.`);
          }
          // Handle validation errors (400)
          if (response.status === 400) {
            throw new Error(data.error || data.message || 'Invalid request');
          }
          errorMessage = data.error || data.message || errorMessage;
        } catch (e) {
          if (e instanceof Error) throw e;
          // If JSON parsing fails, use status text
          errorMessage = `Server error (${response.status}): ${response.statusText}`;
        }
        throw new Error(errorMessage);
      }

      const data = await response.json();

      if (!data.slides || !data.theme) {
        throw new Error('Invalid response format from server');
      }

      return {
        slides: data.slides,
        theme: data.theme,
        themeId: data.themeId,
        remaining: data.remaining ? {
          hourly: data.remaining.hourlyLeft ?? 5,
          monthly: data.remaining.monthlyLeft ?? 15
        } : undefined,
        used: data.used ? {
          hourly: data.used.hourlyUsed ?? 0,
          monthly: data.used.monthlyUsed ?? 0
        } : undefined,
        nextReset: {
          hourly: data.nextHourlyReset ?? null,
          monthly: data.nextMonthlyReset ?? null
        }
      };
    } catch (error) {
      if (error instanceof Error) {
        // Network/SSL errors
        if (error.message.includes('fetch') || error.message.includes('Failed to fetch')) {
          throw new Error('Cannot connect to server. Please check your internet connection.');
        }
        if (error.message.includes('SSL') || error.message.includes('ERR_SSL')) {
          throw new Error('Secure connection failed. Please try again or contact support.');
        }
        if (error.message.includes('CORS')) {
          throw new Error('Server access denied. Please contact support.');
        }
        // Pass through other error messages
        throw error;
      }
      throw new Error('Failed to generate presentation. Please try again.');
    }
  }
}
