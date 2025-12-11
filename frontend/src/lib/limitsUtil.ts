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
        hourly: data.hourlyLeft ?? 5,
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
  // Try to get Google account ID first (most reliable)
  const googleId = await getGoogleAccountId();
  if (googleId) {
    return `google:${googleId}`;
  }
  
  // Fallback to local UUID
  return getLocalInstallationId();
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
      chrome.identity.getProfileUserInfo({ accountStatus: 'ANY' as chrome.identity.AccountStatus }, (userInfo) => {
        if (chrome.runtime.lastError) {
          resolve(null);
          return;
        }
        
        // userInfo.id is a unique identifier for the Google account
        // It's NOT the email, just a stable ID
        if (userInfo && userInfo.id) {
          resolve(userInfo.id);
        } else {
          resolve(null);
        }
      });
    } catch (error) {
      resolve(null);
    }
  });
}

/**
 * Generate a browser fingerprint (not for security, just for rate limit persistence)
 */
function getBrowserFingerprint(): string {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.textBaseline = 'top';
    ctx.font = '14px Arial';
    ctx.fillText('fingerprint', 2, 2);
  }
  const canvasData = canvas.toDataURL();
  
  const fingerprint = [
    navigator.userAgent,
    navigator.language,
    new Date().getTimezoneOffset(),
    screen.colorDepth,
    screen.width + 'x' + screen.height,
    canvasData.substring(0, 100)
  ].join('|');
  
  // Simple hash function
  let hash = 0;
  for (let i = 0; i < fingerprint.length; i++) {
    const char = fingerprint.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  
  return Math.abs(hash).toString(36);
}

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
function getLocalInstallationId(): Promise<string> {
  return new Promise((resolve) => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get('installationId', (result) => {
        if (result.installationId) {
          resolve(result.installationId);
        } else {
          // Generate ID with browser fingerprint for better persistence
          const fingerprint = getBrowserFingerprint();
          const newId = `local:${generateUUID()}-${fingerprint}`;
          chrome.storage.local.set({ installationId: newId }, () => {
            resolve(newId);
          });
        }
      });
    } else {
      // Browser mode fallback with fingerprint
      let id = localStorage.getItem('installationId');
      if (id) {
        resolve(id);
      } else {
        const fingerprint = getBrowserFingerprint();
        const newId = `browser:${generateUUID()}-${fingerprint}`;
        localStorage.setItem('installationId', newId);
        resolve(newId);
      }
    }
  });
}
  