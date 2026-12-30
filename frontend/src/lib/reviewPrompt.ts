// Gentle one-time review prompt: show after the 2nd successful presentation
// (before the US paywall at 3), never again after dismiss or click.
export const REVIEW_URL =
  'https://chromewebstore.google.com/detail/jknpnodnikhjihaejobkgmnfnghejeik/reviews';
export const REVIEW_PROMPT_AFTER_SUCCESSES = 2;

const COUNT_KEY = 'successfulPresentations';
const DONE_KEY = 'reviewPromptDone';

function storageGet(keys: string[]): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage?.local) {
        chrome.storage.local.get(keys, (r) => resolve(r || {}));
        return;
      }
    } catch { /* fall through */ }
    resolve({});
  });
}

function storageSet(items: Record<string, unknown>): Promise<void> {
  return new Promise((resolve) => {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage?.local) {
        chrome.storage.local.set(items, () => resolve());
        return;
      }
    } catch { /* ignore */ }
    resolve();
  });
}

/** Record a successful generation; returns true if the prompt should show now. */
export async function recordSuccessAndShouldPrompt(): Promise<boolean> {
  const data = await storageGet([COUNT_KEY, DONE_KEY]);
  if (data[DONE_KEY]) return false;
  const count = (typeof data[COUNT_KEY] === 'number' ? (data[COUNT_KEY] as number) : 0) + 1;
  await storageSet({ [COUNT_KEY]: count });
  return count >= REVIEW_PROMPT_AFTER_SUCCESSES;
}

/** Dismiss or click: never show again. */
export async function markReviewPromptDone(): Promise<void> {
  await storageSet({ [DONE_KEY]: true });
}
