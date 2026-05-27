import { db } from '../db/mongo.js';
import { LIMITS, LIMITS_US_MONTHLY } from '../constants.js';

/**
 * Find-or-create the user record, check rate limits, and increment counters.
 * Returns { allowed, monthlyUsed, monthlyLeft, ... }
 */
export async function trackAndIncrementUser(installationId, presentationData, country) {
  const now = new Date();
  const oneMonth = 30 * 24 * 60 * 60 * 1000;

  // Mock: simulate exhausted limit for local testing
  if (process.env.MOCK_LIMIT_EXHAUSTED === 'true') {
    return { allowed: false, monthlyUsed: 999, monthlyLeft: 0, nextMonthlyReset: new Date(now.getTime() + oneMonth), isUS: true };
  }

  try {
    if (!db.usersCollection) throw new Error('MongoDB not connected');

    // Null-prototype query prevents prototype pollution
    const query = Object.create(null);
    query.installationId = installationId;

    const user = await db.usersCollection.findOneAndUpdate(
      query,
      {
        $setOnInsert: {
          installationId,
          monthlyUsed: 0,
          lastMonthlyReset: now,
          createdAt: now,
          presentations: [],
          ...(country ? { acquisitionCountry: country } : {}),
        },
      },
      { upsert: true, returnDocument: 'after' }
    );

    if (country && !user.acquisitionCountry) {
      await db.usersCollection.updateOne(
        { installationId },
        { $set: { acquisitionCountry: country } }
      );
      user.acquisitionCountry = country;
    }

    const userPlan        = user.plan || 'free';
    const effectiveCountry = user.acquisitionCountry || country || null;
    const isUS            = effectiveCountry === 'US';
    const maxMonthly      = userPlan === 'paid' ? 50  : (isUS ? LIMITS_US_MONTHLY : LIMITS.monthly);

    // First-ever request — use an atomic write to avoid double-counting under concurrency
    if (!user.lastRequest) {
      const updateResult = await db.usersCollection.findOneAndUpdate(
        { installationId, lastRequest: { $exists: false } },
        {
          $set:  { monthlyUsed: 1, lastRequest: now },
          $push: { presentations: { $each: [presentationData], $slice: -50 } },
          $inc:  { totalPresentations: 1 },
        },
        { returnDocument: 'after' }
      );

      if (updateResult) {
        console.log(`[MongoDB] New user: ${installationId} | 1/1 (country: ${effectiveCountry || 'unknown'})`);
        return { allowed: true, monthlyUsed: 1, monthlyLeft: maxMonthly - 1, isUS };
      }

      // Another concurrent request already wrote — re-read counters
      const refetched = await db.usersCollection.findOne({ installationId });
      if (refetched) {
        user.monthlyUsed    = refetched.monthlyUsed;
        user.lastRequest    = refetched.lastRequest;
        user.lastMonthlyReset = refetched.lastMonthlyReset;
      }
    }

    let monthlyUsed  = user.monthlyUsed || 0;
    let lastMonthlyReset = user.lastMonthlyReset ? new Date(user.lastMonthlyReset) : now;

    if (now - lastMonthlyReset >= oneMonth) {
      // Roll the reset date forward by whole months (handles multi-month gaps)
      while (now - lastMonthlyReset >= oneMonth) {
        lastMonthlyReset = new Date(lastMonthlyReset.getTime() + oneMonth);
      }
      monthlyUsed = 0;
    }

    if (monthlyUsed >= maxMonthly) {
      return {
        allowed: false,
        monthlyUsed,
        monthlyLeft: 0,
        nextMonthlyReset: new Date(lastMonthlyReset.getTime() + oneMonth),
        paywallEligible: true,
        isUS,
      };
    }

    monthlyUsed += 1;

    await db.usersCollection.updateOne(
      { installationId },
      {
        $set:  { monthlyUsed, lastMonthlyReset, lastRequest: now },
        $push: { presentations: { $each: [presentationData], $slice: -50 } },
        $inc:  { totalPresentations: 1 },
      }
    );

    console.log(
      `[MongoDB] Updated: ${installationId} | ${monthlyUsed}/${maxMonthly} monthly` +
      ` (country: ${effectiveCountry || 'unknown'})`
    );

    return {
      allowed: true,
      monthlyUsed,
      monthlyLeft: maxMonthly - monthlyUsed,
      nextMonthlyReset: new Date(lastMonthlyReset.getTime() + oneMonth),
      isUS,
    };
  } catch (err) {
    console.error('MongoDB error (user tracking):', err.message);
    return { allowed: true, monthlyUsed: 0, monthlyLeft: LIMITS.monthly, fallback: true };
  }
}
