import {
  PAYWALL_INTRO_FREE,
  PAYWALL_MONTHLY_FREE,
  PAYWALL_PAID_MONTHLY,
  PAYWALL_COUNTRIES,
  PAYWALL_ENABLED,
  TEST_PAYWALL_FORCE_BLOCKED,
} from './constants.js';

const DEFAULT_CONFIG = {
  introFree: PAYWALL_INTRO_FREE,
  monthlyFree: PAYWALL_MONTHLY_FREE,
  paidMonthly: PAYWALL_PAID_MONTHLY,
  countries: PAYWALL_COUNTRIES,
  enabled: PAYWALL_ENABLED,
  forceBlocked: TEST_PAYWALL_FORCE_BLOCKED,
};

/**
 * Paywall tier for a user given country, usage and subscription.
 * tier: ungated | subscribed | paid_limit | intro_free | monthly_free | blocked
 */
export function computePaywallTier(
  { country, lifetimeGenerations = 0, monthlyUsed = 0, subscriptionStatus = 'none' },
  config = DEFAULT_CONFIG
) {
  const { introFree, monthlyFree, paidMonthly, countries, enabled, forceBlocked } = config;
  const totals = { introFreeTotal: introFree, monthlyFreeTotal: monthlyFree };
  const gated = enabled && countries.includes((country || '').toUpperCase());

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
