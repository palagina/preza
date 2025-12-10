// Gemini API Client using backend proxy
import type { GeminiResponse } from '../types';
import { getOrCreateInstallationId } from './limitsUtil';

// Validate backend URL
const getBackendUrl = () => {
  const url = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';
  
  // In production, enforce HTTPS
  if (import.meta.env.PROD && !url.startsWith('https://')) {
    console.error('Security Error: Backend URL must use HTTPS in production');
    throw new Error('Invalid backend configuration');
  }
  
  return url;
};

const BACKEND_URL = getBackendUrl();

export class GeminiClient {

  async generateSlidesFromText(
    text: string, 
    images?: string[], 
    fileName?: string, 
    imageNames?: string[]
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
        // Network error (fetch failed)
        if (error.message.includes('fetch')) {
          throw new Error(`Cannot connect to server. Please check that the backend is running at ${BACKEND_URL}`);
        }
        throw error;
      }
      throw new Error('Failed to generate presentation: Unknown error');
    }
  }
}
