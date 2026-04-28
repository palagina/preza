// Gemini API Client using backend proxy
import type { GeminiResponse } from '../types';
import { getOrCreateInstallationId } from './limitsUtil';
import { BACKEND_URL } from './config';
import i18n from '../i18n/config';

function filenameFromContentDisposition(disposition: string, fallback = 'presentation.pptx'): string {
  if (!disposition) return fallback;

  // Prefer RFC 5987 filename* (UTF-8 + percent-encoding)
  // Example: filename*=UTF-8''My%20Deck.pptx
  const starMatch = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (starMatch && starMatch[1]) {
    try {
      const decoded = decodeURIComponent(starMatch[1].trim());
      const base = decoded.split(/[/\\]/).pop() || decoded;
      return base.toLowerCase().endsWith('.pptx') ? base : `${base}.pptx`;
    } catch {
      // Fall through to filename="..." parsing
    }
  }

  const quotedMatch = disposition.match(/filename="([^"]+)"/i);
  if (quotedMatch && quotedMatch[1]) {
    const base = quotedMatch[1].trim().split(/[/\\]/).pop() || quotedMatch[1].trim();
    return base.toLowerCase().endsWith('.pptx') ? base : `${base}.pptx`;
  }

  return fallback;
}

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
      
      // Prepare request body
      const requestBody = {
        text,
        images: images || [],
        hasImages,
        imageCount,
        fileName: fileName || undefined,
        imageNames: imageNames || undefined,
        language: language || 'en'
      };
      
      // Calculate payload size (rough estimate)
      const payloadSize = new Blob([JSON.stringify(requestBody)]).size;
      const payloadSizeMB = (payloadSize / (1024 * 1024)).toFixed(2);
      
      // Check if payload exceeds server limit (10MB)
      if (payloadSize > 10 * 1024 * 1024) {
        const imagesSizeMB = images ? (images.reduce((sum, img) => sum + img.length, 0) / (1024 * 1024)).toFixed(2) : '0';
        const textSizeMB = (text.length / (1024 * 1024)).toFixed(2);
        throw new Error(
          i18n.t('errors.requestTooLarge', {
            size: payloadSizeMB,
            imagesSize: imagesSizeMB,
            textSize: textSizeMB
          })
        );
      }
      
      // Create a timeout promise (2 minutes)
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => {
          reject(new Error(i18n.t('errors.timeout')));
        }, 120000);
      });
      
      // Race between the fetch and timeout
      const fetchPromise = fetch(`${BACKEND_URL}/api/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-installation-id': installationId,
        },
        body: JSON.stringify(requestBody),
      });
      
    const response = await Promise.race([fetchPromise, timeoutPromise]) as Response;

    // Handle error status codes
    if (response.status === 413) {
      throw new Error(i18n.t('errors.requestTooLargeSimple'));
    }

    const data = await response.json();

    // Handle rate limiting (429)
    if (response.status === 429) {
      const minutes = Math.ceil((data.resetIn || 0) / 60000);
      const message = data.message || i18n.t('errors.rateLimitExceeded', {
        minutes,
        plural: minutes !== 1 ? 's' : ''
      });
      throw new Error(message);
    }

    // Handle validation errors (400)
    if (response.status === 400) {
      const message = data.error || data.message || i18n.t('errors.invalidRequest');
      const details = data.details ? `\n\nDetails: ${JSON.stringify(data.details)}` : '';
      throw new Error(message + details);
    }

    // Handle service unavailable (503)
    if (response.status === 503) {
      const message = data.error || data.message || i18n.t('errors.serviceUnavailable');
      throw new Error(message);
    }

    // Handle server errors (500+)
    if (response.status >= 500) {
      const message = data.error || data.message || i18n.t('errors.serverError');
      const errorCode = data.code ? ` (Error code: ${data.code})` : '';
      throw new Error(message + errorCode);
    }

    if (!data.slides) {
      const received = `Received: ${JSON.stringify(Object.keys(data)).substring(0, 100)}`;
      throw new Error(i18n.t('errors.invalidResponse', { received }));
    }

    return {
      slides: data.slides,
      remaining: data.remaining ? {
        hourly: data.remaining.hourlyLeft ?? 10,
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
        // Network/SSL errors - provide user-friendly messages
        if (error.message.includes('fetch') || error.message.includes('Failed to fetch')) {
          throw new Error(i18n.t('errors.noConnection'));
        }
        if (error.message.includes('SSL') || error.message.includes('ERR_SSL')) {
          throw new Error(i18n.t('errors.sslError'));
        }
        if (error.message.includes('CORS')) {
          throw new Error(i18n.t('errors.accessDenied'));
        }
        if (error.message.includes('timeout') || error.message.includes('timed out')) {
          throw new Error(i18n.t('errors.timeoutRetry'));
        }
        // Pass through all other error messages as-is
        throw error;
      }
      // Fallback for non-Error objects
      const errorDetails = typeof error === 'object' ? JSON.stringify(error) : String(error);
      throw new Error(i18n.t('errors.genericError', { details: errorDetails }));
    }
  }

  /**
   * Generate a presentation using a backend .pptx template.
   * Sends the same inputs as generateSlidesFromText but with mode="template".
   * Returns a binary .pptx blob ready for download.
   */
  async generateWithTemplate(
    text: string,
    images: string[] | undefined,
    templateId: string,
    fileName?: string,
    imageNames?: string[],
    language?: string
  ): Promise<{ blob: Blob; filename: string; hourlyLeft?: number; monthlyLeft?: number }> {
    const hasImages = !!(images && images.length > 0);
    const imageCount = hasImages ? images!.length : 0;

    const installationId = await getOrCreateInstallationId();

    const requestBody = {
      mode: 'template',
      templateId,
      text,
      images: images || [],
      hasImages,
      imageCount,
      fileName: fileName || undefined,
      imageNames: imageNames || undefined,
      language: language || 'en',
    };

    const payloadSize = new Blob([JSON.stringify(requestBody)]).size;
    if (payloadSize > 10 * 1024 * 1024) {
      throw new Error(i18n.t('errors.requestTooLargeSimple'));
    }

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(i18n.t('errors.timeout'))), 120000)
    );

    const fetchPromise = fetch(`${BACKEND_URL}/api/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-installation-id': installationId,
      },
      body: JSON.stringify(requestBody),
    });

    try {
      const response = await Promise.race([fetchPromise, timeoutPromise]) as Response;
      const contentType = response.headers.get('content-type') || '';

      // Non-binary response means an error or legacy fallback — parse as JSON
      if (!contentType.includes('vnd.openxmlformats')) {
        const data = await response.json();

        if (response.status === 429) {
          throw new Error(data.message || i18n.t('errors.rateLimitExceeded', { minutes: 0, plural: 's' }));
        }
        if (response.status === 400) {
          throw new Error(data.error || data.message || i18n.t('errors.invalidRequest'));
        }
        if (response.status === 503) {
          throw new Error(data.error || data.message || i18n.t('errors.serviceUnavailable'));
        }
        if (response.status >= 500) {
          throw new Error(data.error || data.message || i18n.t('errors.serverError'));
        }
        // JSON fallback (templateFallback: true) — treat as error so user retries
        throw new Error('Template generation failed. Please try again.');
      }

      const blob = await response.blob();

      // Extract filename from Content-Disposition header
      const disposition = response.headers.get('content-disposition') || '';
      const filename = filenameFromContentDisposition(disposition, 'presentation.pptx');

      const hourlyLeftRaw  = response.headers.get('x-hourly-left');
      const monthlyLeftRaw = response.headers.get('x-monthly-left');

      return {
        blob,
        filename,
        hourlyLeft:  hourlyLeftRaw  != null ? parseInt(hourlyLeftRaw,  10) : undefined,
        monthlyLeft: monthlyLeftRaw != null ? parseInt(monthlyLeftRaw, 10) : undefined,
      };
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('fetch') || error.message.includes('Failed to fetch')) {
          throw new Error(i18n.t('errors.noConnection'));
        }
        if (error.message.includes('timeout') || error.message.includes('timed out')) {
          throw new Error(i18n.t('errors.timeoutRetry'));
        }
        throw error;
      }
      throw new Error(String(error));
    }
  }
}
