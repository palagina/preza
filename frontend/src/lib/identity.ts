/**
 * Chrome identity helpers.
 * Only available inside the Chrome extension context (chrome.identity API).
 * All functions gracefully return null/no-op in non-extension environments (tests, web).
 */

function hasChromeIdentity(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    typeof chrome.identity !== 'undefined' &&
    typeof chrome.identity.getAuthToken === 'function'
  );
}

/**
 * Get a Google OAuth token for the user signed into Chrome.
 * @param interactive - true to show a sign-in prompt if needed; false for silent-only
 * @returns The token string, or null if unavailable / user declined
 */
export async function getGoogleToken(interactive: boolean): Promise<string | null> {
  if (!hasChromeIdentity()) return null;

  return new Promise((resolve) => {
    chrome.identity.getAuthToken({ interactive }, (token) => {
      if (chrome.runtime.lastError || !token) {
        resolve(null);
      } else {
        resolve(token as string);
      }
    });
  });
}

/**
 * Revoke and clear all cached Google auth tokens.
 * Call this on sign-out or when the token is rejected by the backend.
 */
export async function clearGoogleToken(): Promise<void> {
  if (!hasChromeIdentity()) return;

  return new Promise((resolve) => {
    chrome.identity.clearAllCachedAuthTokens(() => resolve());
  });
}
