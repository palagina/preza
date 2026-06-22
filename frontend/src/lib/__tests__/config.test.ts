import { describe, it, expect, vi, afterEach } from 'vitest';

// Reset modules after each test so env changes don't leak
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('getBackendUrl', () => {
  it('returns the default HTTPS URL when no env var is set', async () => {
    vi.stubEnv('VITE_BACKEND_URL', '');
    const { getBackendUrl } = await import('../config');
    expect(getBackendUrl()).toBe('https://preza.onrender.com');
  });

  it('returns a valid HTTPS env var unchanged', async () => {
    vi.stubEnv('VITE_BACKEND_URL', 'https://my-backend.example.com');
    const { getBackendUrl } = await import('../config');
    expect(getBackendUrl()).toBe('https://my-backend.example.com');
  });

  it('allows HTTP for localhost', async () => {
    vi.stubEnv('VITE_BACKEND_URL', 'http://localhost:3000');
    const { getBackendUrl } = await import('../config');
    expect(getBackendUrl()).toBe('http://localhost:3000');
  });

  it('allows HTTP for 127.0.0.1', async () => {
    vi.stubEnv('VITE_BACKEND_URL', 'http://127.0.0.1:3000');
    const { getBackendUrl } = await import('../config');
    expect(getBackendUrl()).toBe('http://127.0.0.1:3000');
  });

  it('throws for a remote HTTP URL', async () => {
    vi.stubEnv('VITE_BACKEND_URL', 'http://my-backend.example.com');
    // config.ts throws at module level when it exports BACKEND_URL = getBackendUrl()
    await expect(import('../config')).rejects.toThrow('Invalid backend configuration - HTTPS required');
  });
});
