import {
  PAYWALL_INTRO_FREE,
  PAYWALL_MONTHLY_FREE,
  PAYWALL_PAID_MONTHLY,
  PAYWALL_COUNTRIES,
  PAYWALL_ENABLED,
  PAYWALL_TEST_INSTALLATION_IDS,
  TEST_PAYWALL_FORCE_BLOCKED,
} from './constants.js';

const DEFAULT_CONFIG = {
  introFree: PAYWALL_INTRO_FREE,
  monthlyFree: PAYWALL_MONTHLY_FREE,
  paidMonthly: PAYWALL_PAID_MONTHLY,
  countries: PAYWALL_COUNTRIES,
  testInstallationIds: PAYWALL_TEST_INSTALLATION_IDS,
  enabled: PAYWALL_ENABLED,
  forceBlocked: TEST_PAYWALL_FORCE_BLOCKED,
};

/**
 * Paywall tier for a user given country, usage and subscription.
 * tier: ungated | subscribed | paid_limit | intro_free | monthly_free | blocked
 */
function baseTier(
  { country, installationId, lifetimeGenerations = 0, monthlyUsed = 0, subscriptionStatus = 'none' },
  config = DEFAULT_CONFIG
) {
  const { introFree, monthlyFree, paidMonthly, countries, enabled, forceBlocked, testInstallationIds = [] } = config;
  const totals = { introFreeTotal: introFree, monthlyFreeTotal: monthlyFree };
  // Test installations are gated in any country, in addition to (never instead of) paywall countries.
  const inScope = countries.includes((country || '').toUpperCase())
    || testInstallationIds.includes(installationId);
  const gated = enabled && inScope;

  if (!gated) {
    return {
      gated: false,
      paywalled: false,
      tier: 'ungated',
      introFreeLeft: introFree,
      monthlyFreeLeft: monthlyFree,
      ...totals,
    };
  }

  if (forceBlocked) {
    return { gated: true, paywalled: true, tier: 'blocked', introFreeLeft: 0, monthlyFreeLeft: 0, ...totals };
  }

  if (subscriptionStatus === 'active') {
    const paidLeft = Math.max(0, paidMonthly - monthlyUsed);
    return {
      gated: true,
      paywalled: paidLeft === 0,
      tier: paidLeft === 0 ? 'paid_limit' : 'subscribed',
      introFreeLeft: 0,
      monthlyFreeLeft: monthlyFree,
      paidMonthlyLeft: paidLeft,
      paidMonthlyTotal: paidMonthly,
      ...totals,
    };
  }

  const introFreeLeft = Math.max(0, introFree - lifetimeGenerations);
  if (introFreeLeft > 0) {
    return {
      gated: true,
      paywalled: false,
      tier: 'intro_free',
      introFreeLeft,
      monthlyFreeLeft: monthlyFree,
      ...totals,
    };
  }

  const monthlyFreeLeft = Math.max(0, monthlyFree - monthlyUsed);
  return {
    gated: true,
    paywalled: monthlyFreeLeft <= 0,
    tier: monthlyFreeLeft > 0 ? 'monthly_free' : 'blocked',
    introFreeLeft: 0,
    monthlyFreeLeft,
    ...totals,
  };
}

/**
 * Adds the admin-granted extra balance on top of the base allowance. Extras are spent first
 * (usesExtra), so the base allowance is untouched and unspent extras carry over to later months.
 */
export function computePaywallTier(input, config = DEFAULT_CONFIG) {
  const result = baseTier(input, config);
  const extra = Math.max(0, Math.floor(Number(input.extraQuota) || 0));
  if (!result.gated || extra === 0 || config.forceBlocked) return result;

  const { introFree, monthlyFree, paidMonthly } = config;
  const withExtra = { ...result, usesExtra: true };

  if (result.tier === 'intro_free') {
    return { ...withExtra, introFreeLeft: result.introFreeLeft + extra, introFreeTotal: introFree + extra };
  }
  if (result.tier === 'monthly_free') {
    return { ...withExtra, monthlyFreeLeft: result.monthlyFreeLeft + extra, monthlyFreeTotal: monthlyFree + extra };
  }
  if (result.tier === 'subscribed') {
    return { ...withExtra, paidMonthlyLeft: result.paidMonthlyLeft + extra, paidMonthlyTotal: paidMonthly + extra };
  }
  if (result.tier === 'paid_limit') {
    return { ...withExtra, paywalled: false, tier: 'subscribed', paidMonthlyLeft: extra, paidMonthlyTotal: paidMonthly + extra };
  }
  // Free user with the base allowance used up.
  return { ...withExtra, paywalled: false, tier: 'monthly_free', monthlyFreeLeft: extra, monthlyFreeTotal: monthlyFree + extra };
}
