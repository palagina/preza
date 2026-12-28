import { describe, expect, it } from '@jest/globals';
import { buildAggregateStats, verifyStatsToken } from '../stats.js';

describe('verifyStatsToken', () => {
  it('accepts exact token', () => expect(verifyStatsToken('s3cret-token', 's3cret-token')).toBe(true));
  it('rejects mismatch, missing, and unset expected', () => {
    expect(verifyStatsToken('wrong', 's3cret-token')).toBe(false);
    expect(verifyStatsToken('', 's3cret-token')).toBe(false);
    expect(verifyStatsToken(undefined, 's3cret-token')).toBe(false);
    expect(verifyStatsToken('s3cret-token', undefined)).toBe(false);
    expect(verifyStatsToken('s3cret-token', '')).toBe(false);
  });
});

function fakeCollection({ counts = {}, aggregates = [] } = {}) {
  let i = 0;
  return {
    countDocuments: async (q) => counts[JSON.stringify(q)] ?? 0,
    aggregate: () => ({ toArray: async () => aggregates[i++] ?? [] }),
  };
}

describe('buildAggregateStats', () => {
  it('returns aggregates only', async () => {
    const usersCollection = fakeCollection({
      counts: { '{}': 300, '{"country":"US"}': 17, '{"subscriptionStatus":"active"}': 2 },
    });
    // aggregate order: sawPaywall, uninstalled, eventUsers, installed28, uninstalled28
    const eventsCollection = fakeCollection({
      aggregates: [[{ count: 1 }], [{ count: 29 }], [{ count: 300 }], [{ count: 612 }], [{ count: 86 }]],
    });
    const statsCollection = fakeCollection({
      aggregates: [
        [{ total: 1000, success: 975, failure: 25 }],
        [{ total: 70, success: 68, failure: 2 }],
        [{ total: 280, success: 273, failure: 7 }],
        [{ total: 557, success: 543, failure: 14 }],
      ],
    });
    const s = await buildAggregateStats(
      { usersCollection, eventsCollection, statsCollection },
      new Date('2026-12-28T00:00:00Z')
    );
    expect(s.users).toEqual({ total: 300, activeInstalls: 271, us: 17, premium: 2, sawPaywall: 1 });
    expect(s.presentations.last60d).toEqual({ total: 557, success: 543, failed: 14, failedRatePct: 2.51 });
    expect(s.installsLast28d).toEqual({ installed: 612, uninstalled: 86 });
    expect(JSON.stringify(s)).not.toMatch(/installationId|email/);
  });

  it('nulls when collections unavailable', async () => {
    const s = await buildAggregateStats({});
    expect(s.users.total).toBeNull();
    expect(s.presentations.allTime).toBeNull();
  });
});
