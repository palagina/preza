import { describe, expect, it } from '@jest/globals';
import { mergeAccountIntoInstallation } from '../accountMerge.js';

// Minimal in-memory stand-in for the users collection (equality, $ne and $in filters; $set and $unset updates).
function fakeUsers(docs) {
  const matches = (doc, filter) =>
    Object.entries(filter).every(([key, cond]) => {
      if (cond && typeof cond === 'object' && '$ne' in cond) return doc[key] !== cond.$ne;
      if (cond && typeof cond === 'object' && '$in' in cond) return cond.$in.includes(doc[key]);
      return doc[key] === cond;
    });
  const apply = (doc, update) => {
    Object.assign(doc, update.$set || {});
    for (const key of Object.keys(update.$unset || {})) delete doc[key];
  };
  return {
    docs,
    findOne: async (filter) => docs.find((d) => matches(d, filter)) || null,
    find: (filter) => ({ toArray: async () => docs.filter((d) => matches(d, filter)) }),
    updateOne: async (filter, update) => {
      const doc = docs.find((d) => matches(d, filter));
      if (doc) apply(doc, update);
    },
    updateMany: async (filter, update) => {
      docs.filter((d) => matches(d, filter)).forEach((d) => apply(d, update));
    },
  };
}

const proUser = {
  installationId: 'old',
  googleSub: 'g1',
  subscriptionStatus: 'active',
  plan: 'yearly',
  currentPeriodEnd: new Date('2027-01-01'),
  dodoSubscriptionId: 'sub_1',
  lifetimeGenerations: 12,
  monthlyUsed: 7,
  lastMonthlyReset: new Date('2026-10-01'),
  extraQuota: 8,
};

describe('mergeAccountIntoInstallation', () => {
  it('moves Pro, usage and extra balance to the new installation', async () => {
    const users = fakeUsers([
      { ...proUser },
      { installationId: 'new', googleSub: 'g1', subscriptionStatus: 'none', lifetimeGenerations: 0, monthlyUsed: 0 },
    ]);
    expect(await mergeAccountIntoInstallation(users, 'new', 'g1')).toBe(true);

    const [oldDoc, newDoc] = users.docs;
    expect(newDoc).toMatchObject({
      subscriptionStatus: 'active',
      plan: 'yearly',
      dodoSubscriptionId: 'sub_1',
      lifetimeGenerations: 12,
      monthlyUsed: 7,
      extraQuota: 8,
    });
    expect(oldDoc).toMatchObject({ subscriptionStatus: 'none', extraQuota: 0, movedToInstallationId: 'new' });
    expect(oldDoc.dodoSubscriptionId).toBeUndefined();
  });

  it('carries over used free presentations so a new device gets no fresh allowance', async () => {
    const users = fakeUsers([
      { installationId: 'old', googleSub: 'g1', subscriptionStatus: 'none', lifetimeGenerations: 3, monthlyUsed: 1 },
      { installationId: 'new', googleSub: 'g1', subscriptionStatus: 'none', lifetimeGenerations: 0, monthlyUsed: 0 },
    ]);
    expect(await mergeAccountIntoInstallation(users, 'new', 'g1')).toBe(false);
    expect(users.docs[1]).toMatchObject({ lifetimeGenerations: 3, monthlyUsed: 1 });
  });

  it('keeps an existing active subscription on the current installation', async () => {
    const users = fakeUsers([
      { ...proUser },
      { installationId: 'new', googleSub: 'g1', subscriptionStatus: 'active', dodoSubscriptionId: 'sub_2', lifetimeGenerations: 1, monthlyUsed: 1 },
    ]);
    expect(await mergeAccountIntoInstallation(users, 'new', 'g1')).toBe(false);
    expect(users.docs[1].dodoSubscriptionId).toBe('sub_2');
    expect(users.docs[0].subscriptionStatus).toBe('active');
  });

  it('does nothing when no other installation shares the Google account', async () => {
    const users = fakeUsers([{ installationId: 'new', googleSub: 'g1', lifetimeGenerations: 2 }]);
    expect(await mergeAccountIntoInstallation(users, 'new', 'g1')).toBe(false);
    expect(users.docs[0].lifetimeGenerations).toBe(2);
  });
});
