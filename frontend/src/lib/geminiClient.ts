// Gemini API Client using backend proxy
import type { GeminiResponse } from '../types';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';

export class GeminiClient {
  private installationId: string | null = null;

  constructor(_apiKey?: string) {
    // API key not needed - backend handles it
    this.initInstallationId();
  }

  private async initInstallationId() {
    try {
      // Get or create installation ID
      const stored = await chrome.storage.local.get(['installationId']);
      
      if (stored.installationId) {
        this.installationId = stored.installationId;
      } else {
        // Generate new installation ID
        this.installationId = `ext_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
        await chrome.storage.local.set({ installationId: this.installationId });
      }
    } catch (error) {
      console.error('Error initializing installation ID:', error);
      // Fallback to temporary ID
      this.installationId = `temp_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
    }
  }

  async generateSlidesFromText(text: string, images?: string[]): Promise<GeminiResponse> {
    // Ensure installation ID is ready
    if (!this.installationId) {
      await this.initInstallationId();
    }

    const hasImages = !!(images && images.length > 0);
    const imageCount = hasImages ? images!.length : 0;

    try {
      const response = await fetch(`${BACKEND_URL}/api/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Installation-ID': this.installationId || '',
        },
        body: JSON.stringify({
          text,
          images: images || [],
          hasImages,
          imageCount,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        // Handle rate limiting
        if (response.status === 429) {
          const minutes = Math.ceil((data.resetIn || 0) / 60000);
          throw new Error(data.message || `Rate limit exceeded. Try again in ${minutes} minute${minutes !== 1 ? 's' : ''}.`);
        }
        throw new Error(data.error || data.message || 'Failed to generate presentation');
      }

      if (!data.slides || !data.theme) {
        throw new Error('Invalid response format from server');
      }

      return {
        slides: data.slides,
        theme: data.theme,
      };
    } catch (error) {
      console.error('Error generating presentation:', error);
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('Failed to generate presentation: Unknown error');
    }
  }
}
