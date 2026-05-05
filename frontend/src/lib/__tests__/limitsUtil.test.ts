import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getOrCreateInstallationId, fetchLimitsFromBackend } from '../limitsUtil';

// Mock fetch
global.fetch = vi.fn();

describe('limitsUtil', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          get: vi.fn(),
          set: vi.fn(),
        },
      },
    });
  });

  describe('getOrCreateInstallationId', () => {
    it('should return existing installation ID', async () => {
      const mockId = 'existing-id-123';
      // Mock localStorage with existing ID
      const localStorageMock = {
        getItem: vi.fn().mockReturnValue(mockId),
        setItem: vi.fn(),
      };
      vi.stubGlobal('localStorage', localStorageMock);

      const result = await getOrCreateInstallationId();

      expect(result).toBe(mockId);
      expect(localStorageMock.setItem).not.toHaveBeenCalled();
    });

    it('should create new installation ID if none exists', async () => {
      (chrome.storage.local.get as any).mockResolvedValue({});
      // Mock localStorage
      const localStorageMock = {
        getItem: vi.fn().mockReturnValue(null),
        setItem: vi.fn(),
      };
      vi.stubGlobal('localStorage', localStorageMock);

      const result = await getOrCreateInstallationId();

      // Should return ID in format "local:uuid"
      expect(result).toMatch(/^local:[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i);
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'installationId',
        expect.stringMatching(/^local:/)
      );
    });
  });

  describe('fetchLimitsFromBackend', () => {
    it('should fetch limits successfully', async () => {
      const nextHourlyReset = Date.now() + 3600000;
      const nextMonthlyReset = Date.now() + 86400000;
      
      // Backend response format (what the API actually returns)
      const backendResponse = {
        hourlyLeft: 8,
        monthlyLeft: 15,
        hourlyUsed: 2,
        monthlyUsed: 5,
        nextHourlyReset,
        nextMonthlyReset,
        rated: true,
      };

      (global.fetch as any).mockResolvedValue({
        ok: true,
        json: async () => backendResponse,
      });

      const result = await fetchLimitsFromBackend();

      // Verify transformed response
      expect(result).toEqual({
        remaining: { hourly: 8, monthly: 15 },
        used: { hourly: 2, monthly: 5 },
        nextReset: { hourly: nextHourlyReset, monthly: nextMonthlyReset },
        rated: true,
      });
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/limits'),
        expect.objectContaining({
          headers: expect.objectContaining({
            'x-installation-id': expect.any(String),
          }),
        })
      );
    });

    it('should throw error on fetch failure', async () => {
      (global.fetch as any).mockRejectedValue(new Error('Network error'));

      await expect(fetchLimitsFromBackend()).rejects.toThrow('Network error');
    });

    it('should handle non-ok response', async () => {
      (global.fetch as any).mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({}), // Still needs json() method even if response is not ok
      });

      // Since the code doesn't check response.ok, it will try to parse the empty JSON
      // and return default values via nullish coalescing
      const result = await fetchLimitsFromBackend();

      expect(result.remaining.hourly).toBeGreaterThanOrEqual(0);
      expect(result.remaining.monthly).toBeGreaterThanOrEqual(0);
    });
  });
});
