import { createHash, timingSafeEqual } from 'crypto';

// Read-only aggregate stats for external monitoring (e.g. Muse weekly report).
// Returns counts only — never user-level rows or PII.

export function verifyStatsToken(provided, expected) {
  if (!provided || !expected || typeof provided !== 'string') return false;
  // Hash both sides so timingSafeEqual always compares equal-length buffers.
  const a = createHash('sha256').update(provided).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

const DAY_MS = 24 * 60 * 60 * 1000;

async function distinctCount(collection, match) {
  if (!collection) return null;
  const rows = await collection.aggregate([
    { $match: match },
    { $group: { _id: '$installationId' } },
    { $count: 'count' },
  ]).toArray();
  return rows[0]?.count || 0;
}

async function presentationWindow(statsCollection, since) {
  if (!statsCollection) return null;
  const match = since ? { date: { $gte: since } } : {};
  const rows = await statsCollection.aggregate([
    { $match: match },
    { $group: { _id: null, total: { $sum: '$total' }, success: { $sum: '$success' }, failure: { $sum: '$failure' } } },
  ]).toArray();
  const r = rows[0] || { total: 0, success: 0, failure: 0 };
  return {
    total: r.total || 0,
    success: r.success || 0,
    failed: r.failure || 0,
    failedRatePct: r.total > 0 ? Number(((r.failure / r.total) * 100).toFixed(2)) : null,
  };
}

export async function buildAggregateStats({ usersCollection, eventsCollection, statsCollection }, now = new Date()) {
  const since = (days) => new Date(now.getTime() - days * DAY_MS);

  const [totalUsers, usUsers, premiumUsers, sawPaywallUsers, uninstalledUsers, eventUsers] =
    await Promise.all([
      usersCollection ? usersCollection.countDocuments({}) : null,
      usersCollection ? usersCollection.countDocuments({ country: 'US' }) : null,
      usersCollection ? usersCollection.countDocuments({ subscriptionStatus: 'active' }) : null,
      distinctCount(eventsCollection, { event: 'paywall_shown' }),
      distinctCount(eventsCollection, { event: 'uninstalled' }),
      distinctCount(eventsCollection, {}),
    ]);

  const [installed28d, uninstalled28d] = await Promise.all([
    distinctCount(eventsCollection, { event: 'installed', createdAt: { $gte: since(28) } }),
    distinctCount(eventsCollection, { event: 'uninstalled', createdAt: { $gte: since(28) } }),
  ]);

  const [presAll, pres7, pres28, pres60] = await Promise.all([
    presentationWindow(statsCollection, null),
    presentationWindow(statsCollection, since(7)),
    presentationWindow(statsCollection, since(28)),
    presentationWindow(statsCollection, since(60)),
  ]);

  return {
    generatedAt: now.toISOString(),
    users: {
      total: totalUsers,
      // Viewer definition: known installs that have not uninstalled.
      activeInstalls: eventUsers === null ? null : Math.max(0, eventUsers - (uninstalledUsers || 0)),
      us: usUsers,
      premium: premiumUsers,
      sawPaywall: sawPaywallUsers,
    },
    presentations: { allTime: presAll, last7d: pres7, last28d: pres28, last60d: pres60 },
    installsLast28d: { installed: installed28d, uninstalled: uninstalled28d },
  };
}
