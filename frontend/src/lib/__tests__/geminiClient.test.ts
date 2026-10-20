import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock dependencies before importing the module under test
vi.mock('../limitsUtil', () => ({
  getOrCreateInstallationId: vi.fn().mockResolvedValue('test-installation-id'),
  getUserEmail: vi.fn().mockResolvedValue(''),
}));

vi.mock('../../i18n/config', () => ({
  default: {
    // Return the key so assertions can target it
    t: (key: string, _opts?: unknown) => key,
  },
}));

const { AIClient } = await import('../aiClient');

const mockSlides = [
  { title: 'Slide 1', layout: 'title_slide' as const, content: ['Hello'] },
];

const successResponse = {
  slides: mockSlides,
  remaining: { hourlyLeft: 9, monthlyLeft: 14 },
  used: { hourlyUsed: 1, monthlyUsed: 1 },
  nextHourlyReset: 3600000,
  nextMonthlyReset: null,
};

function makeFetchResponse(status: number, body: object) {
  return Promise.resolve({
    status,
    json: () => Promise.resolve(body),
  } as Response);
}

describe('AIClient.generateSlidesFromText', () => {
  let client: InstanceType<typeof AIClient>;

  beforeEach(() => {
    client = new AIClient();
    vi.clearAllMocks();
  });

  it('returns parsed slides and usage data on a successful 200 response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(makeFetchResponse(200, successResponse)));

    const result = await client.generateSlidesFromText('Hello world');

    expect(result.slides).toEqual(mockSlides);
    expect(result.remaining?.hourly).toBe(9);
    expect(result.remaining?.monthly).toBe(14);
    expect(result.used?.hourly).toBe(1);
  });

  it('includes x-installation-id header in the request', async () => {
    const mockFetch = vi.fn().mockReturnValue(makeFetchResponse(200, successResponse));
    vi.stubGlobal('fetch', mockFetch);

    await client.generateSlidesFromText('test');

    const callArgs = mockFetch.mock.calls[0];
    const requestInit = callArgs[1] as RequestInit;
    expect((requestInit.headers as Record<string, string>)['x-installation-id']).toBe('test-installation-id');
  });

  it('throws with errors.requestTooLargeSimple key on 413', async () => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(makeFetchResponse(413, {})));

    await expect(client.generateSlidesFromText('text')).rejects.toThrow('errors.requestTooLargeSimple');
  });

  it('throws with rate-limit message on 429', async () => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(
      makeFetchResponse(429, { message: 'Rate limit exceeded. Try again in 5 minutes.', resetIn: 300000 })
    ));

    await expect(client.generateSlidesFromText('text')).rejects.toThrow('Rate limit exceeded');
  });

  it('throws with error message on 400', async () => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(
      makeFetchResponse(400, { error: 'Text is required' })
    ));

    await expect(client.generateSlidesFromText('text')).rejects.toThrow('Text is required');
  });

  it('throws with error message on 500', async () => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(
      makeFetchResponse(500, { error: 'Internal server error' })
    ));

    await expect(client.generateSlidesFromText('text')).rejects.toThrow('Internal server error');
  });

  it('throws errors.invalidResponse key on 200 with missing slides', async () => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(makeFetchResponse(200, { other: 'data' })));

    await expect(client.generateSlidesFromText('text')).rejects.toThrow('errors.invalidResponse');
  });

  it('throws errors.noConnection on fetch failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Failed to fetch')));

    await expect(client.generateSlidesFromText('text')).rejects.toThrow('errors.noConnection');
  });

  it('throws errors.requestTooLarge when payload exceeds 10MB', async () => {
    // Generate a text string > 10MB
    const bigText = 'x'.repeat(11 * 1024 * 1024);

    await expect(client.generateSlidesFromText(bigText)).rejects.toThrow('errors.requestTooLarge');
  });
});

describe('AIClient.generateWithTemplate', () => {
  let client: InstanceType<typeof AIClient>;

  beforeEach(() => {
    client = new AIClient();
    vi.clearAllMocks();
  });

  function makeBinaryFetchResponse(status: number, headers: Record<string, string>) {
    return Promise.resolve({
      status,
      headers: {
        get: (key: string) => headers[key.toLowerCase()] ?? null,
      },
      blob: () => Promise.resolve(new Blob(['pptx-bytes'], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' })),
    } as unknown as Response);
  }

  it('prefers UTF-8 filename* from Content-Disposition', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockReturnValue(
        makeBinaryFetchResponse(200, {
          'content-type': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          'content-disposition': "attachment; filename=\"presentation.pptx\"; filename*=UTF-8''My%20Deck%20%E2%9C%85.pptx",
        })
      )
    );

    const result = await client.generateWithTemplate('text', undefined, 'navy');
    expect(result.filename).toBe('My Deck ✅.pptx');
  });

  it('falls back to filename="..." when filename* is missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockReturnValue(
        makeBinaryFetchResponse(200, {
          'content-type': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          'content-disposition': 'attachment; filename="Deck Title.pptx"',
        })
      )
    );

    const result = await client.generateWithTemplate('text', undefined, 'navy');
    expect(result.filename).toBe('Deck Title.pptx');
  });
});
