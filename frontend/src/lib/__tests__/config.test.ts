import { describe, it, expect, vi, afterEach } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('getBackendUrl', () => {
  it('returns Render URL in production builds', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_BACKEND_URL', '');
    const { getBackendUrl } = await import('../config');
    expect(getBackendUrl()).toBe('https://preza.onrender.com');
  });

  it('honours an explicit env override even in production builds', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_BACKEND_URL', 'http://localhost:3000');
    const { getBackendUrl } = await import('../config');
    expect(getBackendUrl()).toBe('http://localhost:3000');
  });

  it('returns env var in development mode', async () => {
    vi.stubEnv('DEV', true);
    vi.stubEnv('VITE_BACKEND_URL', 'http://localhost:3000');
    const { getBackendUrl } = await import('../config');
    expect(getBackendUrl()).toBe('http://localhost:3000');
  });

  it('defaults to Render URL in development when env var is empty', async () => {
    vi.stubEnv('DEV', true);
    vi.stubEnv('VITE_BACKEND_URL', '');
    const { getBackendUrl } = await import('../config');
    expect(getBackendUrl()).toBe('https://preza.onrender.com');
  });

  it('exports BACKEND_URL constant', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_BACKEND_URL', '');
    const { BACKEND_URL } = await import('../config');
    expect(BACKEND_URL).toBe('https://preza.onrender.com');
  });
});
