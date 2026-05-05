import { describe, it, expect, beforeEach, jest } from '@jest/globals';

// Mock node-fetch
const mockFetch = jest.fn();
jest.unstable_mockModule('node-fetch', () => ({
  default: mockFetch,
}));

describe('imageService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.PEXELS_API_KEY = 'test-api-key';
  });

  describe('searchImage', () => {
    it('should search for images successfully', async () => {
      const mockResponse = {
        photos: [
          {
            id: 12345,
            photographer: 'Test Photographer',
            photographer_id: 1,
            url: 'https://pexels.com/photo/12345',
            src: {
              large: 'https://example.com/image-large.jpg',
              original: 'https://example.com/image.jpg',
            },
          },
        ],
      };

      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      });

      // Dynamic import to ensure mock is in place
      const { searchImage } = await import('../imageService.js');
      const result = await searchImage('nature');

      expect(result).toBeDefined();
      expect(result.photoId).toBe('pexels-12345');
      expect(result.credit).toContain('Test Photographer');
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('api.pexels.com'),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'test-api-key',
          }),
        })
      );
    });

    it('should handle API errors gracefully', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 429,
        statusText: 'Rate limit exceeded',
      });

      const { searchImage } = await import('../imageService.js');
      const result = await searchImage('test');
      
      expect(result).toBeNull();
    });

    it('should handle network errors', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      const { searchImage } = await import('../imageService.js');
      const result = await searchImage('test');
      
      expect(result).toBeNull();
    });

    it('should return null when no API key is provided', async () => {
      delete process.env.PEXELS_API_KEY;

      const { searchImage } = await import('../imageService.js');
      const result = await searchImage('test');
      
      expect(result).toBeNull();
    });

    it('should avoid duplicate photos', async () => {
      const mockResponse = {
        photos: [
          {
            id: 1,
            photographer: 'Photographer 1',
            photographer_id: 1,
            url: 'https://pexels.com/photo/1',
            src: { large: 'https://example.com/1.jpg', original: 'https://example.com/1.jpg' },
          },
          {
            id: 2,
            photographer: 'Photographer 2',
            photographer_id: 2,
            url: 'https://pexels.com/photo/2',
            src: { large: 'https://example.com/2.jpg', original: 'https://example.com/2.jpg' },
          },
        ],
      };

      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      });

      const { searchImage } = await import('../imageService.js');
      const usedPhotoIds = new Set(['pexels-1']);
      const result = await searchImage('test', usedPhotoIds);
      
      expect(result.photoId).toBe('pexels-2');
    });
  });

  describe('downloadImageAsBase64', () => {
    it('should download and convert image to base64', async () => {
      const mockImageBuffer = Buffer.from('fake-image-data');
      
      mockFetch.mockResolvedValue({
        ok: true,
        arrayBuffer: async () => mockImageBuffer,
        headers: {
          get: (key) => key === 'content-type' ? 'image/jpeg' : null,
        },
      });

      const { downloadImageAsBase64 } = await import('../imageService.js');
      const result = await downloadImageAsBase64('https://example.com/image.jpg');

      expect(result).toContain('data:image');
      expect(result).toContain('base64');
    });

    it('should handle download errors', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 404,
      });

      const { downloadImageAsBase64 } = await import('../imageService.js');
      const result = await downloadImageAsBase64('https://example.com/missing.jpg');
      
      expect(result).toBeNull();
    });

    it('should handle network errors', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      const { downloadImageAsBase64 } = await import('../imageService.js');
      const result = await downloadImageAsBase64('https://example.com/image.jpg');
      
      expect(result).toBeNull();
    });
  });
});
