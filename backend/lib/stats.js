import { db } from '../db/mongo.js';

// In-memory stats (last 48 h kept for memory efficiency)
export const presentationStats = [];

export async function trackPresentationStats(status, installationId = null) {
  const excludedIds = process.env.EXCLUDED_INSTALLATION_IDS?.split(',').map(id => id.trim()) || [];
  if (installationId && excludedIds.includes(installationId)) {
    console.log(`[Stats] Skipping tracking for excluded installation: ${installationId}`);
    return;
  }

  presentationStats.push({ status, timestamp: Date.now() });

  if (db.statsCollection) {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const updateFields = status === 'success'
        ? { $inc: { success: 1, total: 1 } }
        : { $inc: { failure: 1, total: 1 } };

      await db.statsCollection.updateOne(
        { date: today },
        {
          ...updateFields,
          $setOnInsert: { date: today, createdAt: new Date() },
        },
        { upsert: true }
      );
    } catch (error) {
      console.error('[Stats] Error saving to MongoDB:', error.message);
    }
  }
}

export async function getStats() {
  let last7days = [];

  if (db.statsCollection) {
    try {
      const todayDate = new Date();
      todayDate.setHours(0, 0, 0, 0);
      const sevenDaysAgo = new Date(todayDate);
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const dailyStats = await db.statsCollection.aggregate([
        { $match: { date: { $gte: sevenDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
            success: { $sum: '$success' },
            failure: { $sum: '$failure' },
            total: { $sum: '$total' },
            dateObj: { $first: '$date' },
          },
        },
        { $sort: { _id: -1 } },
        { $limit: 7 },
        { $project: { date: '$dateObj', success: 1, failure: 1, total: 1, _id: 0 } },
      ]).toArray();

      if (dailyStats.length > 0) {
        last7days = dailyStats.map(day => ({
          date: day.date,
          success: day.success || 0,
          failure: day.failure || 0,
          total: day.total || 0,
        }));
      }
    } catch (error) {
      console.error('[Stats] Error fetching from MongoDB:', error.message);
    }
  }

  return { last7days };
}

/** Remove in-memory stats older than 48 hours. */
export function cleanup() {
  const twoDaysAgo = Date.now() - 48 * 60 * 60 * 1000;
  const valid = presentationStats.filter(s => s.timestamp >= twoDaysAgo);
  presentationStats.length = 0;
  presentationStats.push(...valid);
}
