// Gemini API Client using backend proxy
import type { GeminiResponse } from '../types';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';

export class GeminiClient {
  constructor(_apiKey?: string) {
    // API key not needed - backend handles it
  }

  async generateSlidesFromText(text: string, images?: string[]): Promise<GeminiResponse> {
    const hasImages = !!(images && images.length > 0);
    const imageCount = hasImages ? images!.length : 0;

    try {
      const response = await fetch(`${BACKEND_URL}/api/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          images: images || [],
          hasImages,
          imageCount,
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
          errorMessage = data.error || data.message || errorMessage;
        } catch (e) {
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
        remaining: data.remaining,
      };
    } catch (error) {
      console.error('Error generating presentation:', error);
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
