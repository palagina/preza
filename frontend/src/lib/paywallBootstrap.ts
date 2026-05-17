import { getOrCreateInstallationId } from './limitsUtil';
import { getGoogleToken } from './identity';
import { MONETIZE_ENABLED, MONETIZE_PAYWALL_ID } from './monetizeConfig';
import { BACKEND_URL } from './config';

// ── Paid status ───────────────────────────────────────────────────────────────

/**
 * Server-side paid check — reads plan from our MongoDB via the backend.
 * Called on extension mount to decide whether to show upgrade prompts.
 */
export async function checkUserPaid(): Promise<boolean> {
  try {
    const installationId = await getOrCreateInstallationId();
    const resp = await fetch(`${BACKEND_URL}/api/user/paid`, {
      headers: { 'x-installation-id': installationId },
    });
    if (!resp.ok) return false;
    const data = await resp.json();
    return Boolean(data.paid);
  } catch {
    return false;
  }
}

// ── Pricing & checkout ────────────────────────────────────────────────────────

export interface PaywallPrice {
  id: string;
  name: string;
  amount: number;
  currency: string;
  interval: 'week' | 'month' | 'year' | 'one_time' | string;
  intervalCount?: number;
  trialDays?: number;
}

/**
 * Fetch available plans from the backend (which proxies to Monetize API).
 */
export async function fetchPaywallPrices(): Promise<PaywallPrice[]> {
  try {
    const installationId = await getOrCreateInstallationId();
    const resp = await fetch(`${BACKEND_URL}/api/paywall/prices`, {
      headers: { 'x-installation-id': installationId },
    });
    if (!resp.ok) return [];
    const data = await resp.json();
    return data.prices || [];
  } catch {
    return [];
  }
}

/**
 * Create a Monetize checkout session for the given price and open the
 * checkout URL in a new browser tab.
 * Returns true if the tab was opened successfully.
 */
export async function startPaywallCheckout(priceId: string): Promise<boolean> {
  try {
    const installationId = await getOrCreateInstallationId();
    const googleToken = await getGoogleToken(false);
    const resp = await fetch(`${BACKEND_URL}/api/paywall/checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-installation-id': installationId,
        ...(googleToken ? { 'x-google-token': googleToken } : {}),
      },
      body: JSON.stringify({ priceId }),
    });
    if (!resp.ok) return false;
    const data = await resp.json();
    if (!data.checkoutUrl) return false;
    chrome.tabs.create({ url: data.checkoutUrl });
    return true;
  } catch {
    return false;
  }
}

/**
 * Generate a customer portal URL and open it in a new tab.
 * Allows the user to manage their subscription (cancel, update billing, etc.).
 * Returns true if the tab was opened successfully.
 */
export async function openCustomerPortal(): Promise<boolean> {
  try {
    const installationId = await getOrCreateInstallationId();
    const googleToken = await getGoogleToken(false);
    const resp = await fetch(`${BACKEND_URL}/api/paywall/customer-portal`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-installation-id': installationId,
        ...(googleToken ? { 'x-google-token': googleToken } : {}),
      },
    });
    if (!resp.ok) return false;
    const data = await resp.json();
    if (!data.portalUrl) return false;
    chrome.tabs.create({ url: data.portalUrl });
    return true;
  } catch {
    return false;
  }
}

// ── Bootstrap config ──────────────────────────────────────────────────────────

export interface PaywallBootstrapConfig {
  provider: 'monetize';
  enabled: boolean;
  configured: boolean;
  reason: string | null;
  paywallId: string;
  policy: {
    usOnly: boolean;
    legacyAlwaysFree: boolean;
    removeHourlyLimit: boolean;
  };
  source: 'backend' | 'local-fallback';
}

function getLocalFallbackConfig(): PaywallBootstrapConfig {
  const configured = Boolean(MONETIZE_PAYWALL_ID);
  return {
    provider: 'monetize',
    enabled: MONETIZE_ENABLED && configured,
    configured,
    reason: MONETIZE_ENABLED ? (configured ? null : 'missing_config') : 'feature_disabled',
    paywallId: MONETIZE_ENABLED ? MONETIZE_PAYWALL_ID : '',
    policy: { usOnly: true, legacyAlwaysFree: true, removeHourlyLimit: true },
    source: 'local-fallback',
  };
}

export async function initializePaywallBootstrap(): Promise<PaywallBootstrapConfig> {
  const fallback = getLocalFallbackConfig();
  try {
    const installationId = await getOrCreateInstallationId();
    const response = await fetch(`${BACKEND_URL}/api/paywall/bootstrap`, {
      headers: { 'x-installation-id': installationId },
    });
    if (!response.ok) return fallback;
    const data = await response.json();
    return {
      provider: 'monetize',
      enabled: Boolean(data.enabled),
      configured: Boolean(data.configured),
      reason: data.reason || null,
      paywallId: String(data.paywallId || ''),
      policy: {
        usOnly: Boolean(data.policy?.usOnly),
        legacyAlwaysFree: Boolean(data.policy?.legacyAlwaysFree),
        removeHourlyLimit: Boolean(data.policy?.removeHourlyLimit),
      },
      source: 'backend',
    };
  } catch {
    return fallback;
  }
}

/**
 * Checks eligibility and triggers the pricing flow.
 * Returns false if the user is a legacy user (no installDate) — they are exempt.
 */
export async function isPaywallEligible(): Promise<boolean> {
  const { installDate } = await chrome.storage.sync.get('installDate');
  return Boolean(installDate);
}

