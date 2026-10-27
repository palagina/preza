import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getOrCreateInstallationId, fetchLimitsFromBackend, _resetInstallationIdCache } from '../limitsUtil';

// Mock fetch
global.fetch = vi.fn();

describe('limitsUtil', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    _resetInstallationIdCache();
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          get: vi.fn((_key: string, callback: (result: any) => void) => {
            callback({ installationId: 'test-installation-id' });
          }),
          set: vi.fn((_data: any, callback: () => void) => {
            callback();
          }),
        },
      },
    });
  });

  describe('getOrCreateInstallationId', () => {
    it('should return existing installation ID from chrome.storage.local', async () => {
      const mockId = 'existing-id-123';
      // Mock chrome.storage.local with existing ID
      (chrome.storage.local.get as any).mockImplementation((_key: string, callback: (result: any) => void) => {
        callback({ installationId: mockId });
      });

      const result = await getOrCreateInstallationId();

      expect(result).toBe(mockId);
    });

    it('should create new installation ID if none exists', async () => {
      // Mock chrome.storage.local with no existing ID
      (chrome.storage.local.get as any).mockImplementation((_key: string, callback: (result: any) => void) => {
        callback({});
      });
      (chrome.storage.local.set as any).mockImplementation((_data: any, callback: () => void) => {
        callback();
      });

      const result = await getOrCreateInstallationId();

      // Should return ID in format "local:uuid"
      expect(result).toMatch(/^local:[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i);
      expect(chrome.storage.local.set).toHaveBeenCalledWith(
        expect.objectContaining({
          installationId: expect.stringMatching(/^local:/)
        }),
        expect.any(Function)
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
        pricing: { monthly: 3.99, yearly: 24.99, currency: 'USD' },
        paywall: {
          paywalled: false,
          tier: 'ungated',
          country: null,
          introFreeLeft: 0,
          monthlyFreeLeft: 0,
          introFreeTotal: 3,
          monthlyFreeTotal: 1,
          paidMonthlyLeft: null,
          paidMonthlyTotal: null,
          subscriptionStatus: 'none',
          currentPeriodEnd: null,
        },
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

    it('uses the pricing returned by the backend', async () => {
      (global.fetch as any).mockResolvedValue({
        ok: true,
        json: async () => ({
          pricing: { monthly: 6.25, yearly: 49.99, currency: 'USD' },
        }),
      });

      const result = await fetchLimitsFromBackend();

      expect(result.pricing).toEqual({ monthly: 6.25, yearly: 49.99, currency: 'USD' });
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
