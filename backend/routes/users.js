import { Router } from 'express';
import { db } from '../db/mongo.js';
import { validateInstallationId, sanitizeErrorMessage } from '../utils.js';
import { LIMITS } from '../constants.js';

const router = Router();

// In-memory rate limiters (cleaned up by server.js interval)
const limitsEndpointRateLimit = new Map();
const reviewBonusAttempts     = new Map();

function checkLimitsRateLimit(ip) {
  const now = Date.now();
  const requests = limitsEndpointRateLimit.get(ip) || [];
  const recent = requests.filter(t => now - t < 60000);
  if (recent.length >= 30) return false;
  recent.push(now);
  limitsEndpointRateLimit.set(ip, recent);
  return true;
}

/** Call this from the server cleanup interval to purge stale entries. */
export function cleanup() {
  const cutoff = Date.now() - 3600000;
  for (const [key, times] of limitsEndpointRateLimit) {
    const fresh = times.filter(t => t > cutoff);
    if (fresh.length === 0) limitsEndpointRateLimit.delete(key);
    else limitsEndpointRateLimit.set(key, fresh);
  }
  for (const [key, times] of reviewBonusAttempts) {
    const fresh = times.filter(t => t > cutoff);
    if (fresh.length === 0) reviewBonusAttempts.delete(key);
    else reviewBonusAttempts.set(key, fresh);
  }
}

// ── GET /api/limits ───────────────────────────────────────────────────────────

router.get('/limits', async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress;
  if (!checkLimitsRateLimit(ip)) {
    return res.status(429).json({ error: 'Too many requests' });
  }

  const installationId = req.headers['x-installation-id'];
  const now = new Date();

  if (!installationId || !validateInstallationId(installationId)) {
    return res.json({
      hourlyUsed: 0, monthlyUsed: 0,
      hourlyLeft: LIMITS.hourly, monthlyLeft: LIMITS.monthly,
      lastHourlyReset: now, lastMonthlyReset: now,
      tracked: false,
    });
  }

  try {
    const oneHour  = 3600000;
    const oneMonth = 30 * 24 * 60 * 60 * 1000;

    const user = await db.usersCollection.findOneAndUpdate(
      { installationId },
      {
        $setOnInsert: {
          installationId, hourlyUsed: 0, monthlyUsed: 0,
          lastHourlyReset: now, lastMonthlyReset: now, createdAt: now,
        },
      },
      { upsert: true, returnDocument: 'after' }
    );

    if (!user.hourlyUsed && !user.monthlyUsed) {
      return res.json({
        hourlyUsed: 0, monthlyUsed: 0,
        hourlyLeft:  user.plan === 'paid' ? 100 : LIMITS.hourly,
        monthlyLeft: user.plan === 'paid' ? 50  : LIMITS.monthly,
        lastHourlyReset: now, lastMonthlyReset: now,
        tracked: true,
      });
    }

    let hourlyUsed   = user.hourlyUsed  || 0;
    let monthlyUsed  = user.monthlyUsed || 0;
    let lastHourlyReset  = user.lastHourlyReset  ? new Date(user.lastHourlyReset)  : now;
    let lastMonthlyReset = user.lastMonthlyReset ? new Date(user.lastMonthlyReset) : now;
    let needsUpdate = false;

    if (now - lastHourlyReset  >= oneHour)  { hourlyUsed  = 0; lastHourlyReset  = now; needsUpdate = true; }
    if (now - lastMonthlyReset >= oneMonth) { monthlyUsed = 0; lastMonthlyReset = now; needsUpdate = true; }

    if (needsUpdate) {
      await db.usersCollection.updateOne(
        { installationId },
        { $set: { hourlyUsed, monthlyUsed, lastHourlyReset, lastMonthlyReset } }
      );
    }

    const currentHourlyLimit  = user.plan === 'paid' ? 100 : LIMITS.hourly;
    const currentMonthlyLimit = user.plan === 'paid' ? 50  : LIMITS.monthly;

    res.json({
      hourlyUsed,
      monthlyUsed,
      hourlyLeft:  Math.max(0, currentHourlyLimit  - hourlyUsed),
      monthlyLeft: Math.max(0, currentMonthlyLimit - monthlyUsed),
      lastHourlyReset,
      lastMonthlyReset,
      nextHourlyReset:  new Date(lastHourlyReset.getTime()  + oneHour),
      nextMonthlyReset: new Date(lastMonthlyReset.getTime() + oneMonth),
      rated:   user.rated || false,
      tracked: true,
    });
  } catch (err) {
    console.error('Error fetching limits:', err.message);
    res.json({
      hourlyUsed: 0, monthlyUsed: 0,
      hourlyLeft: LIMITS.hourly, monthlyLeft: LIMITS.monthly,
      lastHourlyReset: now, lastMonthlyReset: now,
      tracked: false, error: 'Could not fetch user data',
    });
  }
});

// ── POST /api/reset-limits (admin) ────────────────────────────────────────────

router.post('/reset-limits', async (req, res) => {
  const adminKey = req.headers['x-admin-key'];
  if (!adminKey || adminKey !== process.env.ADMIN_KEY) {
    return res.status(403).json({ error: 'Unauthorized - Admin access required' });
  }
  const installationId = req.headers['x-installation-id'] || req.body.installationId;
  if (!installationId)                          return res.status(400).json({ error: 'Missing installation ID' });
  if (!validateInstallationId(installationId))  return res.status(400).json({ error: 'Invalid installation ID format' });

  try {
    const now = new Date();
    await db.usersCollection.updateOne(
      { installationId },
      { $set: { hourlyUsed: 0, monthlyUsed: 0, lastHourlyReset: now, lastMonthlyReset: now } },
      { upsert: false }
    );
    console.log(`[Admin] Reset limits for user: ${installationId}`);
    res.json({ success: true, message: 'Limits reset', hourlyUsed: 0, monthlyUsed: 0 });
  } catch (err) {
    console.error('Error resetting limits:', err.message);
    res.status(500).json({ error: 'Failed to reset limits', message: sanitizeErrorMessage(err) });
  }
});

// ── POST /api/grant-review-bonus ──────────────────────────────────────────────

router.post('/grant-review-bonus', async (req, res) => {
  const installationId = req.headers['x-installation-id'];
  const ip = req.ip || req.socket.remoteAddress;

  if (!installationId)                         return res.status(400).json({ error: 'Missing installation ID' });
  if (!validateInstallationId(installationId)) return res.status(400).json({ error: 'Invalid installation ID format' });

  // Rate limit: max 3 attempts per hour per IP
  const now = Date.now();
  const attempts = reviewBonusAttempts.get(ip) || [];
  const recent   = attempts.filter(t => now - t < 3600000);
  if (recent.length >= 3) {
    return res.status(429).json({ error: 'Too many attempts', message: 'Please wait before trying again' });
  }
  recent.push(now);
  reviewBonusAttempts.set(ip, recent);

  try {
    const nowDate = new Date();
    const user = await db.usersCollection.findOneAndUpdate(
      { installationId },
      {
        $setOnInsert: {
          installationId, hourlyUsed: 0, monthlyUsed: 0,
          lastHourlyReset: nowDate, lastMonthlyReset: nowDate,
          createdAt: nowDate, presentations: [],
        },
      },
      { upsert: true, returnDocument: 'before' }
    );

    if (user?.rated) {
      return res.status(400).json({ error: 'Bonus already claimed', message: 'You have already claimed your review bonus' });
    }
    if (!user?.presentations?.length) {
      return res.status(400).json({ error: 'Eligibility not met', message: 'Please create at least one presentation before claiming the review bonus' });
    }
    if (nowDate - new Date(user.createdAt) < 5 * 60 * 1000) {
      return res.status(400).json({ error: 'Account too new', message: 'Please wait a few minutes before claiming the bonus' });
    }

    const bonusAmount = 5;
    await db.usersCollection.updateOne(
      { installationId },
      { $set: { rated: true }, $inc: { monthlyUsed: -bonusAmount } }
    );
    res.json({ success: true, message: `Thank you! You've received ${bonusAmount} bonus presentations`, bonusAmount });
  } catch (err) {
    console.error('Error granting review bonus:', err.message);
    res.status(500).json({ error: 'Failed to grant bonus', message: sanitizeErrorMessage(err) });
  }
});

export default router;
