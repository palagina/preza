import { describe, expect, it } from '@jest/globals';
import { computePaywallTier } from '../paywall.js';
import * as constants from '../constants.js';

const config = {
  introFree: 3,
  monthlyFree: 0,
  paidMonthly: 35,
  countries: ['US'],
  enabled: true,
  forceBlocked: false,
};

const tier = (input) => computePaywallTier(input, config);

describe('computePaywallTier', () => {
  it('does not gate non-US users', () => {
    expect(tier({ country: 'DE', lifetimeGenerations: 50, monthlyUsed: 50 })).toMatchObject({
      gated: false,
      paywalled: false,
      tier: 'ungated',
    });
  });

  it('does not gate anyone when the paywall is disabled', () => {
    expect(computePaywallTier({ country: 'US', lifetimeGenerations: 99 }, { ...config, enabled: false }).gated).toBe(false);
  });

  it('adds the extra balance to what the user sees and spends it before the base allowance', () => {
    // Pro, 15 of 35 used this month, +10 extra: 20 base + 10 extra = 30 of 45; the extra is spent first.
    expect(tier({ country: 'US', subscriptionStatus: 'active', monthlyUsed: 15, extraQuota: 10 }))
      .toMatchObject({ tier: 'subscribed', paidMonthlyLeft: 30, paidMonthlyTotal: 45, usesExtra: true });
    // After using 2 extras, next month (usage reset): 35 base + 8 extra.
    expect(tier({ country: 'US', subscriptionStatus: 'active', monthlyUsed: 0, extraQuota: 8 }))
      .toMatchObject({ paidMonthlyLeft: 43, paidMonthlyTotal: 43 });
    // Base used up: the remaining extra keeps them going.
    expect(tier({ country: 'US', subscriptionStatus: 'active', monthlyUsed: 35, extraQuota: 10 }))
      .toMatchObject({ paywalled: false, usesExtra: true, paidMonthlyLeft: 10 });
    expect(tier({ country: 'US', subscriptionStatus: 'active', monthlyUsed: 35 })).toMatchObject({ paywalled: true });
    expect(tier({ country: 'US', subscriptionStatus: 'active', monthlyUsed: 5 }).usesExtra).toBeUndefined();
  });

  it('applies the extra balance to free users and respects the force-block flag', () => {
    const exhausted = { country: 'US', lifetimeGenerations: 9, monthlyUsed: 5 };
    expect(tier(exhausted)).toMatchObject({ paywalled: true });
    expect(tier({ ...exhausted, extraQuota: 4 })).toMatchObject({ paywalled: false, usesExtra: true, monthlyFreeLeft: 4 });
    expect(tier({ country: 'US', lifetimeGenerations: 0, extraQuota: 4 })).toMatchObject({ tier: 'intro_free', introFreeLeft: 7, introFreeTotal: 7 });
    expect(computePaywallTier({ ...exhausted, extraQuota: 4 }, { ...config, forceBlocked: true }).paywalled).toBe(true);
  });

  it('gates listed test installations in any country, in addition to US users', () => {
    const testConfig = { ...config, testInstallationIds: ['me'] };
    expect(computePaywallTier({ country: 'DE', installationId: 'me', lifetimeGenerations: 5, monthlyUsed: 5 }, testConfig)).toMatchObject({ gated: true, paywalled: true });
    // The test list must never ungate real US users.
    expect(computePaywallTier({ country: 'US', installationId: 'other', lifetimeGenerations: 99 }, testConfig)).toMatchObject({ gated: true, paywalled: true });
    expect(computePaywallTier({ country: 'US', lifetimeGenerations: 99 }, testConfig).gated).toBe(true);
    expect(computePaywallTier({ country: 'DE', installationId: 'other', lifetimeGenerations: 99 }, testConfig).gated).toBe(false);
  });

  it('gives US users 3 lifetime free presentations and reports the totals', () => {
    expect(tier({ country: 'US', lifetimeGenerations: 0 })).toMatchObject({
      tier: 'intro_free',
      introFreeLeft: 3,
      introFreeTotal: 3,
      monthlyFreeTotal: 0,
      paywalled: false,
    });
    expect(tier({ country: 'us', lifetimeGenerations: 2 })).toMatchObject({ tier: 'intro_free', introFreeLeft: 1 });
  });

  it('hard-stops after the 3 free presentations, with no monthly free allowance', () => {
    expect(tier({ country: 'US', lifetimeGenerations: 3, monthlyUsed: 0 })).toMatchObject({
      tier: 'blocked',
      monthlyFreeLeft: 0,
      paywalled: true,
    });
    expect(tier({ country: 'US', lifetimeGenerations: 3, monthlyUsed: 1 })).toMatchObject({
      tier: 'blocked',
      monthlyFreeLeft: 0,
      paywalled: true,
    });
  });

  it('treats an existing heavy user the same as anyone once their counter has reset to zero', () => {
    expect(tier({ country: 'US', lifetimeGenerations: 0, monthlyUsed: 20 }).paywalled).toBe(false);
    expect(tier({ country: 'US', lifetimeGenerations: 3, monthlyUsed: 20 }).paywalled).toBe(true);
  });

  it('lets subscribers generate up to the paid cap and reports remaining presentations', () => {
    expect(tier({ country: 'US', lifetimeGenerations: 10, monthlyUsed: 5, subscriptionStatus: 'active' })).toMatchObject({
      tier: 'subscribed',
      paywalled: false,
      paidMonthlyLeft: 30,
      paidMonthlyTotal: 35,
    });
    expect(tier({ country: 'US', monthlyUsed: 35, subscriptionStatus: 'active' })).toMatchObject({
      tier: 'paid_limit',
      paywalled: true,
    });
  });

  it('does not treat canceled or past-due subscriptions as premium', () => {
    expect(tier({ country: 'US', lifetimeGenerations: 3, monthlyUsed: 1, subscriptionStatus: 'canceled' }).paywalled).toBe(true);
    expect(tier({ country: 'US', lifetimeGenerations: 3, monthlyUsed: 1, subscriptionStatus: 'past_due' }).paywalled).toBe(true);
  });

  it('blocks immediately when the test override is set', () => {
    expect(computePaywallTier({ country: 'US' }, { ...config, forceBlocked: true })).toMatchObject({ tier: 'blocked', paywalled: true });
  });
});

describe('paywall constants', () => {
  it('uses 3 free then paywall (no monthly free) and defines the paid cap the server imports', () => {
    expect(constants.PAYWALL_INTRO_FREE).toBe(3);
    expect(constants.PAYWALL_MONTHLY_FREE).toBe(0);
    expect(constants.PAYWALL_PAID_MONTHLY).toBeGreaterThan(0);
  });
});
