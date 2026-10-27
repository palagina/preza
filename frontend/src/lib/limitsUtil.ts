// Helper to fetch limits from backend
import { getBackendUrl } from './config';

const BACKEND_URL = getBackendUrl();

export interface LimitsResponse {
  remaining: { hourly: number; monthly: number };
  used: { hourly: number; monthly: number };
  nextReset: { hourly: number | null; monthly: number | null };
  rated: boolean;
  pricing: {
    monthly: number;
    yearly: number;
    currency: string;
  };
  paywall: {
    paywalled: boolean;
    tier: string;
    country: string | null;
    introFreeLeft: number;
    monthlyFreeLeft: number;
    introFreeTotal: number;
    monthlyFreeTotal: number;
    paidMonthlyLeft: number | null;
    paidMonthlyTotal: number | null;
    subscriptionStatus: string;
    currentPeriodEnd: string | null;
  };
}

/**
 * Read a previously stored user email.
 * Falls back to empty string — the paywall modal collects it interactively.
 */
export async function getUserEmail(): Promise<string> {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      const stored = await new Promise<string>((resolve) => {
        chrome.storage.local.get('userEmail', (r) => resolve(r?.userEmail || ''));
      });
      if (stored) return stored;
    }
  } catch {
    /* ignore */
  }
  return '';
}

/** Persist a manually entered email so checkout can use it later. */
export async function setUserEmail(email: string): Promise<void> {
  return new Promise((resolve) => {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage?.local) {
        chrome.storage.local.set({ userEmail: email }, () => resolve());
      } else {
        resolve();
      }
    } catch {
      resolve();
    }
  });
}

/** Create a Dodo checkout session and return the URL to open. Requires a prior Google sign-in. */
export async function createDodoCheckout(plan: 'monthly' | 'yearly' = 'monthly'): Promise<string> {
  const installationId = await getOrCreateInstallationId();
  const response = await fetch(`${BACKEND_URL}/api/dodo/create-checkout`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-installation-id': installationId,
    },
    body: JSON.stringify({ plan }),
  });
  const data = await response.json();
  if (!response.ok || !data.checkoutUrl) {
    throw new Error(data.error || 'Could not start checkout');
  }
  return data.checkoutUrl as string;
}

export async function fetchLimitsFromBackend(): Promise<LimitsResponse> {
  const installationId = await getOrCreateInstallationId();
  const email = await getUserEmail();
  try {
    const response = await fetch(`${BACKEND_URL}/api/limits`, {
      method: 'GET',
      headers: {
        'x-installation-id': installationId,
        ...(email ? { 'x-user-email': email } : {}),
      }
    });
    const data = await response.json();

    // Persist email locally only once the user has an active subscription.
    if (data.subscriptionStatus === 'active' && data.email) {
      await setUserEmail(data.email as string);
    }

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
      rated: data.rated ?? false,
      pricing: {
        monthly: data.pricing?.monthly ?? 3.99,
        yearly: data.pricing?.yearly ?? 24.99,
        currency: data.pricing?.currency ?? 'USD',
      },
      paywall: {
        paywalled: data.paywalled ?? false,
        tier: data.tier ?? 'ungated',
        country: data.country ?? null,
        introFreeLeft: data.introFreeLeft ?? 0,
        monthlyFreeLeft: data.monthlyFreeLeft ?? 0,
        introFreeTotal: data.introFreeTotal ?? 3,
        monthlyFreeTotal: data.monthlyFreeTotal ?? 1,
        paidMonthlyLeft: data.paidMonthlyLeft ?? null,
        paidMonthlyTotal: data.paidMonthlyTotal ?? null,
        subscriptionStatus: data.subscriptionStatus ?? 'none',
        currentPeriodEnd: data.currentPeriodEnd ?? null,
      },
    };
  } catch (error) {
    throw error;
  }
}

/**
 * Get or create an installation ID for rate limiting.
 * Uses chrome.storage.local for persistence across extension updates.
 * Falls back to in-memory ID if storage is unavailable.
 */
let installationIdPromise: Promise<string> | null = null;

/** Clears the cached installation-id promise. Intended for tests. */
export function _resetInstallationIdCache(): void {
  installationIdPromise = null;
}

export async function getOrCreateInstallationId(): Promise<string> {
  // Cache the in-flight promise so concurrent callers (e.g. several analytics
  // events firing at once on a fresh install) all share the same id instead of
  // each generating and persisting their own, which created duplicate users.
  if (!installationIdPromise) {
    installationIdPromise = resolveInstallationId();
  }
  return installationIdPromise;
}

async function resolveInstallationId(): Promise<string> {
  // Try chrome.storage.local first (persists across extension updates)
  const persisted = await getPersistedInstallationId();
  if (persisted) {
    return persisted;
  }
  const newId = `local:${generateUUID()}`;
  await persistInstallationId(newId);
  // Re-read after persisting in case another context wrote first; prefer the
  // stored value so all contexts converge on a single id.
  const confirmed = await getPersistedInstallationId();
  return confirmed || newId;
}

/**
 * Simple UUID v4 generator
 */
function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    try {
      return crypto.randomUUID();
    } catch {
      // Fallback if randomUUID fails
    }
  }
  // Fallback using crypto.getRandomValues
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
    bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 1
    const hex = [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  throw new Error('No crypto API available for UUID generation');
}

/**
 * Get persisted installation ID from chrome.storage.local
 */
function getPersistedInstallationId(): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get('installationId', (result) => {
          if (chrome.runtime?.lastError) {
            resolve(null);
            return;
          }
          resolve(result?.installationId || null);
        });
      } else {
        resolve(null);
      }
    } catch {
      resolve(null);
    }
  });
}

/**
 * Persist installation ID to chrome.storage.local
 */
function persistInstallationId(id: string): Promise<void> {
  return new Promise((resolve) => {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ installationId: id }, () => {
          resolve();
        });
      } else {
        resolve();
      }
    } catch {
      resolve();
    }
  });
}
  