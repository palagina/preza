import { describe, it, expect , beforeEach } from 'vitest';
import { recordSuccessAndShouldPrompt, markReviewPromptDone } from '../reviewPrompt';

describe('reviewPrompt', () => {
  let store: Record<string, unknown>;
  beforeEach(() => {
    store = {};
    (chrome.storage.local.get as any).mockImplementation((keys: string[], cb: any) => {
      const r: Record<string, unknown> = {};
      keys.forEach((k) => { if (k in store) r[k] = store[k]; });
      cb(r);
    });
    (chrome.storage.local.set as any).mockImplementation((items: any, cb?: any) => {
      Object.assign(store, items);
      cb?.();
    });
  });

  it('does not prompt after 1st success, prompts after 2nd', async () => {
    expect(await recordSuccessAndShouldPrompt()).toBe(false);
    expect(await recordSuccessAndShouldPrompt()).toBe(true);
  });

  it('never prompts after dismiss/click', async () => {
    await recordSuccessAndShouldPrompt();
    await markReviewPromptDone();
    expect(await recordSuccessAndShouldPrompt()).toBe(false);
    expect(await recordSuccessAndShouldPrompt()).toBe(false);
  });
});
