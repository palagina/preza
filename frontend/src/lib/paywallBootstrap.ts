import { getOrCreateInstallationId } from './limitsUtil';
import {
  MONETIZE_ENABLED,
  MONETIZE_PROJECT_PUBLIC_KEY,
  MONETIZE_PAYWALL_ID,
  MONETIZE_PAID_OFFER_ID,
} from './monetizeConfig';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';

export interface PaywallBootstrapConfig {
  provider: 'monetize';
  enabled: boolean;
  configured: boolean;
  reason: string | null;
  projectPublicKey: string;
  paywallId: string;
  paidOfferId: string;
  policy: {
    usOnly: boolean;
    legacyAlwaysFree: boolean;
    removeHourlyLimit: boolean;
  };
  source: 'backend' | 'local-fallback';
}

function getLocalFallbackConfig(): PaywallBootstrapConfig {
  const configured = Boolean(
    MONETIZE_PROJECT_PUBLIC_KEY && MONETIZE_PAYWALL_ID && MONETIZE_PAID_OFFER_ID
  );

  return {
    provider: 'monetize',
    enabled: MONETIZE_ENABLED && configured,
    configured,
    reason: MONETIZE_ENABLED ? (configured ? null : 'missing_config') : 'feature_disabled',
    projectPublicKey: MONETIZE_ENABLED ? MONETIZE_PROJECT_PUBLIC_KEY : '',
    paywallId: MONETIZE_ENABLED ? MONETIZE_PAYWALL_ID : '',
    paidOfferId: MONETIZE_ENABLED ? MONETIZE_PAID_OFFER_ID : '',
    policy: {
      usOnly: true,
      legacyAlwaysFree: true,
      removeHourlyLimit: true,
    },
    source: 'local-fallback',
  };
}

export async function initializePaywallBootstrap(): Promise<PaywallBootstrapConfig> {
  const fallback = getLocalFallbackConfig();

  try {
    const installationId = await getOrCreateInstallationId();
    const response = await fetch(`${BACKEND_URL}/api/paywall/bootstrap`, {
      method: 'GET',
      headers: {
        'x-installation-id': installationId,
      },
    });

    if (!response.ok) {
      return fallback;
    }

    const data = await response.json();
    return {
      provider: 'monetize',
      enabled: Boolean(data.enabled),
      configured: Boolean(data.configured),
      reason: data.reason || null,
      projectPublicKey: String(data.projectPublicKey || ''),
      paywallId: String(data.paywallId || ''),
      paidOfferId: String(data.paidOfferId || ''),
      policy: {
        usOnly: Boolean(data.policy?.usOnly),
        legacyAlwaysFree: Boolean(data.policy?.legacyAlwaysFree),
        removeHourlyLimit: Boolean(data.policy?.removeHourlyLimit),
      },
      source: 'backend',
    };
  } catch (_) {
    return fallback;
  }
}

/**
 * Triggers the actual paywall UI using the initialized config.
 * When the SDK is added, replace the alert with the SDK call.
 */
export function openMonetizePaywall(config: PaywallBootstrapConfig) {
  if (!config.enabled || !config.configured) {
    console.warn('[Paywall] Attempted to open paywall, but it is disabled or missing config.');
    return;
  }

  console.log('[Paywall] Safely triggering monetize.software flow with:', {
    paywallId: config.paywallId,
    project: config.projectPublicKey,
  });

  // TODO: Replace this alert with the actual Monetize.software SDK call.
  // Example: Monetize.showPaywall({ paywallId: config.paywallId })
  alert(`[Sandbox Mode] Upgrade required. (Paywall ID: ${config.paywallId})`);
}
