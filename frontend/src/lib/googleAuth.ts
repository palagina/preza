// Google sign-in via chrome.identity.launchWebAuthFlow (OAuth implicit id_token).
// Uses only the "identity" permission — no identity.email, no extra host permissions.
import { BACKEND_URL } from './config';
import { getOrCreateInstallationId } from './limitsUtil';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';

function randomNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Launches the Google consent screen and returns the raw id_token. */
async function getGoogleIdToken(): Promise<string> {
  if (!GOOGLE_CLIENT_ID) {
    throw new Error('Google sign-in is not configured');
  }
  if (typeof chrome === 'undefined' || !chrome.identity?.launchWebAuthFlow) {
    throw new Error('Google sign-in is unavailable in this browser');
  }

  const redirectUri = chrome.identity.getRedirectURL();
  const nonce = randomNonce();
  const authUrl =
    `${GOOGLE_AUTH_ENDPOINT}?client_id=${encodeURIComponent(GOOGLE_CLIENT_ID)}` +
    `&response_type=id_token` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&scope=${encodeURIComponent('openid email')}` +
    `&nonce=${encodeURIComponent(nonce)}` +
    `&prompt=select_account`;

  const redirectResponse = await chrome.identity.launchWebAuthFlow({ url: authUrl, interactive: true });
  if (!redirectResponse) {
    throw new Error('Sign-in was cancelled');
  }

  // Google returns the token in the URL fragment: #id_token=...&...
  const fragment = redirectResponse.split('#')[1] || '';
  const idToken = new URLSearchParams(fragment).get('id_token');
  if (!idToken) {
    throw new Error('No sign-in token returned');
  }
  return idToken;
}

/**
 * Signs the user in with Google and returns their verified email, plus whether an existing
 * Pro subscription from another installation was restored onto this one.
 * The id_token is verified server-side; the client never trusts it directly.
 */
export async function signInWithGoogle(): Promise<{ email: string; restored: boolean }> {
  const idToken = await getGoogleIdToken();
  const installationId = await getOrCreateInstallationId();

  const response = await fetch(`${BACKEND_URL}/api/auth/google`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-installation-id': installationId,
    },
    body: JSON.stringify({ idToken }),
  });
  const data = await response.json();
  if (!response.ok || !data.email) {
    throw new Error(data.error || 'Google sign-in failed');
  }
  return { email: data.email as string, restored: Boolean(data.restored) };
}
