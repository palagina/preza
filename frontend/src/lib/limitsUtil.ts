// Helper to fetch limits from backend

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';

export interface LimitsResponse {
  remaining: { hourly: number; monthly: number };
  used: { hourly: number; monthly: number };
  nextReset: { hourly: number | null; monthly: number | null };
  rated: boolean;
}

export async function fetchLimitsFromBackend(): Promise<LimitsResponse> {
  const installationId = await getOrCreateInstallationId();
  try {
    const response = await fetch(`${BACKEND_URL}/api/limits`, {
      method: 'GET',
      headers: {
        'x-installation-id': installationId
      }
    });
    const data = await response.json();
    
    // Backend now returns hourlyLeft, monthlyLeft, nextHourlyReset, nextMonthlyReset directly
    return {
      remaining: {
        hourly: data.hourlyLeft ?? 10,
        monthly: data.monthlyLeft ?? 15
      },
      used: {
        hourly: data.hourlyUsed ?? 0,
        monthly: data.monthlyUsed ?? 0
      },
      nextReset: {
        hourly: data.nextHourlyReset ?? null,
        monthly: data.nextMonthlyReset ?? null
      },
      rated: data.rated ?? false
    };
  } catch (error) {
    throw error;
  }
}

/**
 * Get user identifier for rate limiting.
 * Priority:
 * 1. Google account ID (via chrome.identity) - persistent across reinstalls/devices
 * 2. Fallback to random UUID stored locally
 */
export async function getOrCreateInstallationId(): Promise<string> {
  const googleId = await getGoogleAccountId();
  if (googleId) {
    return `google:${googleId}`;
  }
  // Persistent fallback via localStorage (no Chrome permissions required)
  const persisted = getPersistedInstallationId();
  if (persisted) {
    return persisted;
  }
  const newId = `local:${generateUUID()}`;
  persistInstallationId(newId);
  return newId;
}

/**
 * Get Google account ID using chrome.identity API
 * Returns null if not available or user not signed in
 */
function getGoogleAccountId(): Promise<string | null> {
  return new Promise((resolve) => {
    // Check if chrome.identity is available
    if (typeof chrome === 'undefined' || !chrome.identity || !chrome.identity.getProfileUserInfo) {
      resolve(null);
      return;
    }
    
    try {
      // Request with accountStatus to get signed-in account info
      chrome.identity.getProfileUserInfo(
        { accountStatus: chrome.identity.AccountStatus.ANY },
        (userInfo) => {
          if (chrome.runtime.lastError) {
            resolve(null);
            return;
          }
          // userInfo.id is a unique identifier for the Google account
          if (userInfo && userInfo.id) {
            resolve(userInfo.id);
          } else {
            resolve(null);
          }
        }
      );
    } catch (error) {
      resolve(null);
    }
  });
}

/**
 * Generate a browser fingerprint (not for security, just for rate limit persistence)
 */
// Removed browser fingerprinting to reduce privacy review risk

/**
 * Simple UUID v4 generator fallback
 */
function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    try {
      return crypto.randomUUID();
    } catch (e) {
      // Fallback if randomUUID fails
    }
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

/**
 * Fallback: Get or create a local installation ID
 * Uses multiple persistence layers for better tracking
 */
function getPersistedInstallationId(): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem('installationId');
    }
  } catch (_) {
    // ignore storage access errors
  }
  return null;
}

function persistInstallationId(id: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('installationId', id);
    }
  } catch (_) {
    // ignore storage access errors
  }
}
  