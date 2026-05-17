import { db } from '../db/mongo.js';
import { LIMITS, LIMITS_US_MONTHLY } from '../constants.js';

/**
 * Find-or-create the user record, check rate limits, and increment counters.
 * Returns { allowed, hourlyUsed, monthlyUsed, hourlyLeft, monthlyLeft, ... }
 */
export async function trackAndIncrementUser(installationId, presentationData, country) {
  const now = new Date();
  const oneHour  = 3600000;
  const oneMonth = 30 * 24 * 60 * 60 * 1000;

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
          hourlyUsed: 0,
          monthlyUsed: 0,
          lastHourlyReset: now,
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
    const maxHourly       = userPlan === 'paid' ? 100 : LIMITS.hourly;
    const maxMonthly      = userPlan === 'paid' ? 50  : (isUS ? LIMITS_US_MONTHLY : LIMITS.monthly);

    // First-ever request — use an atomic write to avoid double-counting under concurrency
    if (!user.lastRequest) {
      const updateResult = await db.usersCollection.findOneAndUpdate(
        { installationId, lastRequest: { $exists: false } },
        {
          $set:  { hourlyUsed: 1, monthlyUsed: 1, lastRequest: now },
          $push: { presentations: { $each: [presentationData], $slice: -50 } },
          $inc:  { totalPresentations: 1 },
        },
        { returnDocument: 'after' }
      );

      if (updateResult) {
        console.log(`[MongoDB] New user: ${installationId} | 1/1 (country: ${effectiveCountry || 'unknown'})`);
        return { allowed: true, hourlyUsed: 1, monthlyUsed: 1, hourlyLeft: maxHourly - 1, monthlyLeft: maxMonthly - 1, isUS };
      }

      // Another concurrent request already wrote — re-read counters
      const refetched = await db.usersCollection.findOne({ installationId });
      if (refetched) {
        user.hourlyUsed     = refetched.hourlyUsed;
        user.monthlyUsed    = refetched.monthlyUsed;
        user.lastRequest    = refetched.lastRequest;
        user.lastHourlyReset  = refetched.lastHourlyReset;
        user.lastMonthlyReset = refetched.lastMonthlyReset;
      }
    }

    let hourlyUsed   = user.hourlyUsed  || 0;
    let monthlyUsed  = user.monthlyUsed || 0;
    let lastHourlyReset  = user.lastHourlyReset  ? new Date(user.lastHourlyReset)  : now;
    let lastMonthlyReset = user.lastMonthlyReset ? new Date(user.lastMonthlyReset) : now;

    if (now - lastHourlyReset  >= oneHour)  { hourlyUsed  = 0; lastHourlyReset  = now; }
    if (now - lastMonthlyReset >= oneMonth) { monthlyUsed = 0; lastMonthlyReset = now; }

    if (hourlyUsed >= maxHourly || monthlyUsed >= maxMonthly) {
      return {
        allowed: false,
        hourlyUsed,
        monthlyUsed,
        hourlyLeft:  Math.max(0, maxHourly  - hourlyUsed),
        monthlyLeft: Math.max(0, maxMonthly - monthlyUsed),
        nextHourlyReset:  new Date(lastHourlyReset.getTime()  + oneHour),
        nextMonthlyReset: new Date(lastMonthlyReset.getTime() + oneMonth),
        paywallEligible: true,
        isUS,
      };
    }

    hourlyUsed  += 1;
    monthlyUsed += 1;

    await db.usersCollection.updateOne(
      { installationId },
      {
        $set:  { hourlyUsed, monthlyUsed, lastHourlyReset, lastMonthlyReset, lastRequest: now },
        $push: { presentations: { $each: [presentationData], $slice: -50 } },
        $inc:  { totalPresentations: 1 },
      }
    );

    console.log(
      `[MongoDB] Updated: ${installationId} | ${hourlyUsed}/${maxHourly} hourly, ${monthlyUsed}/${maxMonthly} monthly` +
      ` (country: ${effectiveCountry || 'unknown'})`
    );

    return {
      allowed: true,
      hourlyUsed,
      monthlyUsed,
      hourlyLeft:  maxHourly  - hourlyUsed,
      monthlyLeft: maxMonthly - monthlyUsed,
      nextHourlyReset:  new Date(lastHourlyReset.getTime()  + oneHour),
      nextMonthlyReset: new Date(lastMonthlyReset.getTime() + oneMonth),
      isUS,
    };
  } catch (err) {
    console.error('MongoDB error (user tracking):', err.message);
    return { allowed: true, hourlyUsed: 0, monthlyUsed: 0, hourlyLeft: LIMITS.hourly, monthlyLeft: LIMITS.monthly, fallback: true };
  }
}
