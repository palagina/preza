import { describe, it, expect, vi, beforeEach } from 'vitest';

// Must be mocked before the module under test is imported
vi.mock('../limitsUtil', () => ({
  getOrCreateInstallationId: vi.fn().mockResolvedValue('test-install-id'),
}));

vi.mock('../config', () => ({
  getBackendUrl: () => 'https://test.example.com',
}));

const { trackEvent } = await import('../analytics');

describe('analytics – trackEvent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
  });

  it('POSTs to /api/events with the correct headers', async () => {
    await trackEvent('app_opened');

    expect(fetch).toHaveBeenCalledOnce();
    const [url, init] = (fetch as any).mock.calls[0];
    expect(url).toBe('https://test.example.com/api/events');
    expect((init.headers as Record<string, string>)['x-installation-id']).toBe('test-install-id');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('includes the event name in the request body', async () => {
    await trackEvent('generate_started');

    const init = (fetch as any).mock.calls[0][1];
    const body = JSON.parse(init.body);
    expect(body.event).toBe('generate_started');
  });

  it('includes metadata in the request body', async () => {
    await trackEvent('file_added', { count: 3 });

    const init = (fetch as any).mock.calls[0][1];
    const body = JSON.parse(init.body);
    expect(body.metadata).toEqual({ count: 3 });
  });

  it('uses keepalive: true so the request survives page unload', async () => {
    await trackEvent('app_opened');

    const init = (fetch as any).mock.calls[0][1];
    expect(init.keepalive).toBe(true);
  });

  it('never throws when fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network failure')));

    await expect(trackEvent('app_opened')).resolves.toBeUndefined();
  });

  it('never throws when fetch returns a non-ok response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }));

    await expect(trackEvent('generate_failed')).resolves.toBeUndefined();
  });

  it('uses an empty metadata object by default', async () => {
    await trackEvent('review_clicked');

    const init = (fetch as any).mock.calls[0][1];
    const body = JSON.parse(init.body);
    expect(body.metadata).toEqual({});
  });
});
