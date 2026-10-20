import express from 'express';
import { MongoClient, ObjectId } from 'mongodb';
import dotenv from 'dotenv';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

// MongoDB connection
const mongoClient = new MongoClient(process.env.MONGODB_URI);
let presentationsCollection;
let statsCollection;
let eventsCollection;
let installMonthlyCollection;
let usersCollection;

async function connectMongo() {
  try {
    await mongoClient.connect();
    const db = mongoClient.db('preza');
    presentationsCollection = db.collection('presentations');
    statsCollection = db.collection('daily_stats');
    eventsCollection = db.collection('user_events');
    installMonthlyCollection = db.collection('install_monthly_stats');
    usersCollection = db.collection('users');
    console.log('✅ Connected to MongoDB');
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error.message);
    process.exit(1);
  }
}

connectMongo();

// Middleware
app.use(cors());
app.use(express.json());
// Serve static files from the /public directory, regardless of CWD
app.use(express.static(path.join(__dirname, 'public')));

// Optional Basic Auth protection (for private deployments)
const viewerUser = process.env.VIEWER_USER;
const viewerPass = process.env.VIEWER_PASS;

if (viewerUser && viewerPass) {
  app.use((req, res, next) => {
    const authHeader = req.headers['authorization'] || '';
    const [scheme, encoded] = authHeader.split(' ');

    if (scheme !== 'Basic' || !encoded) {
      res.setHeader('WWW-Authenticate', 'Basic realm="Preza Viewer"');
      return res.status(401).send('Authentication required');
    }

    const decoded = Buffer.from(encoded, 'base64').toString('utf8');
    const [user, pass] = decoded.split(':');

    if (user === viewerUser && pass === viewerPass) {
      return next();
    }

    res.setHeader('WWW-Authenticate', 'Basic realm="Preza Viewer"');
    return res.status(401).send('Invalid credentials');
  });
}

// API: Get all presentations (metadata only)
app.get('/api/presentations', async (req, res) => {
  try {
    const presentations = await presentationsCollection
      .find({})
      .project({ 
        fileName: 1, 
        fileSize: 1, 
        themeId: 1, 
        slideCount: 1, 
        createdAt: 1,
        installationId: 1,
        inputText: 1,
        attachedFiles: 1,
        documentFiles: 1,
        imageFiles: 1,
        userHappy: 1,
        reportText: 1
      })
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();
    
    res.json({ success: true, presentations });
  } catch (error) {
    console.error('Error fetching presentations:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Usage statistics for last ~60 days with daily success/failure, grouped into weeks
app.get('/api/stats', async (req, res) => {
  try {
    if (!statsCollection) {
      return res.status(503).json({ success: false, error: 'Stats database not available' });
    }

    const now = new Date();
    const daysBack = 60;

    const today = new Date(now);
    today.setHours(0, 0, 0, 0);

    const cutoff = new Date(today);
    cutoff.setDate(cutoff.getDate() - daysBack + 1); // include today and previous daysBack-1 days

    const docs = await statsCollection
      .find({ date: { $gte: cutoff, $lte: today } })
      .toArray();

    const pad = (n) => String(n).padStart(2, '0');

    const startOfWeekUtc = (date) => {
      const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
      const day = d.getUTCDay(); // 0 (Sun) - 6 (Sat)
      const diff = (day + 6) % 7; // Monday as first day
      d.setUTCDate(d.getUTCDate() - diff);
      return d;
    };

    const weeksMap = new Map();
    let totalLast60Days = 0;

    // Month totals (UTC calendar months)
    const currentMonthYear = today.getUTCFullYear();
    const currentMonthIndex = today.getUTCMonth();
    const prevMonthDate = new Date(Date.UTC(currentMonthYear, currentMonthIndex - 1, 1));
    const prevMonthYear = prevMonthDate.getUTCFullYear();
    const prevMonthIndex = prevMonthDate.getUTCMonth();

    let currentMonthTotal = 0;
    let previousMonthTotal = 0;

    for (const doc of docs) {
      const date = new Date(doc.date);
      const dayKey = `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
      const weekStart = startOfWeekUtc(date);
      const weekKey = `${weekStart.getUTCFullYear()}-${pad(weekStart.getUTCMonth() + 1)}-${pad(weekStart.getUTCDate())}`;

      const week = weeksMap.get(weekKey) || { start: weekStart, days: [] };
      week.days.push({
        dateKey: dayKey,
        date: new Date(date),
        success: doc.success || 0,
        failure: doc.failure || 0,
        total: doc.total || (doc.success || 0) + (doc.failure || 0),
      });
      weeksMap.set(weekKey, week);

      const dayTotal = doc.total || 0;
      totalLast60Days += dayTotal;

      // Month buckets
      const y = date.getUTCFullYear();
      const m = date.getUTCMonth();
      if (y === currentMonthYear && m === currentMonthIndex) {
        currentMonthTotal += dayTotal;
      } else if (y === prevMonthYear && m === prevMonthIndex) {
        previousMonthTotal += dayTotal;
      }
    }

    const weeks = Array.from(weeksMap.entries())
      .map(([weekKey, week]) => {
        // Sort days within a week ascending by date
        week.days.sort((a, b) => a.date - b.date);
        const weekTotal = week.days.reduce(
          (acc, d) => {
            acc.success += d.success;
            acc.failure += d.failure;
            acc.total += d.total;
            return acc;
          },
          { success: 0, failure: 0, total: 0 }
        );

        // Compute week end (start + 6 days, but not beyond today)
        const start = week.start;
        const end = new Date(start);
        end.setUTCDate(end.getUTCDate() + 6);
        if (end > today) end.setTime(today.getTime());

        return {
          weekKey,
          start: start.toISOString(),
          end: end.toISOString(),
          total: weekTotal.total,
          success: weekTotal.success,
          failure: weekTotal.failure,
          days: week.days.map(d => ({
            dateKey: d.dateKey,
            date: d.date.toISOString(),
            success: d.success,
            failure: d.failure,
            total: d.total,
          })),
        };
      })
      .sort((a, b) => new Date(b.start) - new Date(a.start));

    res.json({
      success: true,
      weeks,
      totalLast60Days,
      windowDays: daysBack,
      currentMonthTotal,
      previousMonthTotal,
    });
  } catch (error) {
    console.error('Error generating stats:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Installation lifecycle stats (installs/uninstalls)
app.get('/api/install-stats', async (req, res) => {
  try {
    if (!eventsCollection || !installMonthlyCollection) {
      return res.status(503).json({ success: false, error: 'Events database not available' });
    }

    const now = new Date();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);

    const FOUR_WEEKS_DAYS = 28;
    const MONTHS_BACK = 6;
    const daysBack = FOUR_WEEKS_DAYS;

    const cutoff = new Date(today);
    cutoff.setDate(cutoff.getDate() - daysBack + 1);

    const docs = await eventsCollection
      .find({
        event: { $in: ['installed', 'uninstalled'] },
        createdAt: { $gte: cutoff, $lte: now },
      })
      .project({ event: 1, installationId: 1, createdAt: 1 })
      .toArray();

    const MS_PER_DAY = 24 * 60 * 60 * 1000;
    const last4WeeksInstalls = new Set();
    const last4WeeksUninstalls = new Set();

    const weeks = Array.from({ length: 4 }, (_, index) => {
      const end = new Date(today);
      end.setDate(end.getDate() - (index * 7));

      const start = new Date(end);
      start.setDate(start.getDate() - 6);

      return {
        index,
        start,
        end,
        installs: new Set(),
        uninstalls: new Set(),
      };
    });

    for (const doc of docs) {
      if (!doc.installationId || !doc.createdAt) continue;

      const eventDay = new Date(doc.createdAt);
      eventDay.setHours(0, 0, 0, 0);
      const dayDiff = Math.floor((today.getTime() - eventDay.getTime()) / MS_PER_DAY);

      if (dayDiff < 0) continue;

      if (dayDiff < FOUR_WEEKS_DAYS) {
        const weekIndex = Math.floor(dayDiff / 7);
        const week = weeks[weekIndex];
        if (!week) continue;

        if (doc.event === 'installed') {
          week.installs.add(doc.installationId);
          last4WeeksInstalls.add(doc.installationId);
        } else if (doc.event === 'uninstalled') {
          week.uninstalls.add(doc.installationId);
          last4WeeksUninstalls.add(doc.installationId);
        }
      }
    }

    const monthStarts = Array.from({ length: MONTHS_BACK }, (_, index) => {
      const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - index, 1));
      const monthKey = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      return { monthStart: d, monthKey };
    });

    const oldestMonthStart = monthStarts[monthStarts.length - 1].monthStart;
    const monthDocs = await installMonthlyCollection
      .aggregate([
        {
          $match: {
            monthStart: { $gte: oldestMonthStart },
            event: { $in: ['installed', 'uninstalled'] },
          },
        },
        {
          $group: {
            _id: { monthKey: '$monthKey', event: '$event' },
            count: { $sum: 1 },
          },
        },
      ])
      .toArray();

    const monthCounts = new Map();
    for (const item of monthDocs) {
      const key = `${item._id.monthKey}:${item._id.event}`;
      monthCounts.set(key, item.count || 0);
    }

    const months = monthStarts.map(({ monthStart, monthKey }) => ({
      monthKey,
      monthLabel: monthStart.toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }),
      monthStart: monthStart.toISOString(),
      installed: monthCounts.get(`${monthKey}:installed`) || 0,
      uninstalled: monthCounts.get(`${monthKey}:uninstalled`) || 0,
    }));

    const totals6Months = months.reduce(
      (acc, item) => {
        acc.installed += item.installed;
        acc.uninstalled += item.uninstalled;
        return acc;
      },
      { installed: 0, uninstalled: 0 }
    );

    const weekData = weeks.map((week) => ({
      label: `Week ${week.index + 1}`,
      start: week.start.toISOString(),
      end: week.end.toISOString(),
      installed: week.installs.size,
      uninstalled: week.uninstalls.size,
    }));

    res.json({
      success: true,
      last4Weeks: {
        installed: last4WeeksInstalls.size,
        uninstalled: last4WeeksUninstalls.size,
      },
      weeks: weekData,
      months,
      totals6Months,
      fourWeeksDays: FOUR_WEEKS_DAYS,
      monthlyWindowMonths: MONTHS_BACK,
    });
  } catch (error) {
    console.error('Error generating install stats:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Get specific presentation (with file data)
app.get('/api/presentations/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const presentation = await presentationsCollection.findOne({ _id: new ObjectId(id) });
    
    if (!presentation) {
      return res.status(404).json({ success: false, error: 'Presentation not found' });
    }
    
    res.json({ success: true, presentation });
  } catch (error) {
    console.error('Error fetching presentation:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Last 100 active users with their recent action timelines
app.get('/api/user-events', async (req, res) => {
  try {
    if (!eventsCollection) {
      return res.status(503).json({ success: false, error: 'Events database not available' });
    }

    // Group all events by user id so every action a user took ends up in a
    // single bucket. Events are collected in chronological order (oldest first)
    // so each user's card reads as a flow from first action to last.
    const users = await eventsCollection
      .aggregate([
        { $sort: { createdAt: 1 } },
        {
          $group: {
            _id: '$installationId',
            firstSeen: { $first: '$createdAt' },
            lastSeen: { $last: '$createdAt' },
            totalEvents: { $sum: 1 },
            uninstalled: {
              $max: { $cond: [{ $eq: ['$event', 'uninstalled'] }, 1, 0] },
            },
            // All events for the user, in chronological order (oldest -> newest)
            events: {
              $push: {
                event: '$event',
                metadata: '$metadata',
                createdAt: '$createdAt',
              },
            },
          },
        },
        { $sort: { lastSeen: -1 } },
        { $limit: 300 },
        {
          $lookup: {
            from: 'users',
            localField: 'installationId',
            foreignField: 'installationId',
            as: 'userRecord',
          },
        },
        {
          $project: {
            _id: 0,
            installationId: '$_id',
            lastSeen: 1,
            firstSeen: 1,
            totalEvents: 1,
            uninstalled: { $eq: ['$uninstalled', 1] },
            events: 1,
            country: { $ifNull: [{ $arrayElemAt: ['$userRecord.country', 0] }, null] },
            subscriptionStatus: { $ifNull: [{ $arrayElemAt: ['$userRecord.subscriptionStatus', 0] }, 'none'] },
            email: { $ifNull: [{ $arrayElemAt: ['$userRecord.email', 0] }, null] },
            extraQuota: { $ifNull: [{ $arrayElemAt: ['$userRecord.extraQuota', 0] }, 0] },
          },
        },
      ])
      .toArray();

    res.json({ success: true, users });
  } catch (error) {
    console.error('Error fetching user events:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Grant or revoke premium for a user (admin tool — protected by viewer Basic Auth).
// Does not touch Dodo: cancel the subscription there manually.
app.post('/api/users/:installationId/subscription', async (req, res) => {
  try {
    const { installationId } = req.params;
    if (!/^local:[0-9a-f-]{36}$/i.test(installationId)) {
      return res.status(400).json({ success: false, error: 'Invalid installation ID' });
    }
    const active = req.body?.active !== false; // default to granting
    const now = new Date();
    const set = active
      ? {
          subscriptionStatus: 'active',
          plan: 'admin_grant',
          currentPeriodEnd: new Date(now.getFullYear() + 10, now.getMonth(), now.getDate()),
          grantedByAdminAt: now,
        }
      : { subscriptionStatus: 'none' };

    const result = await usersCollection.updateOne(
      { installationId },
      { $set: set },
      { upsert: false }
    );
    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    // Record it in the timeline so the change is auditable.
    await eventsCollection.insertOne({
      installationId,
      event: active ? 'premium_granted_admin' : 'premium_revoked_admin',
      metadata: {},
      createdAt: now,
    });

    res.json({ success: true, subscriptionStatus: active ? 'active' : 'none' });
  } catch (error) {
    console.error('Error updating subscription:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Add (or remove, with a negative amount) extra presentations for a user (admin tool).
// The balance carries over between months and is spent only after the user's base allowance.
app.post('/api/users/:installationId/quota', async (req, res) => {
  try {
    const { installationId } = req.params;
    if (!/^local:[0-9a-f-]{36}$/i.test(installationId)) {
      return res.status(400).json({ success: false, error: 'Invalid installation ID' });
    }
    const amount = Number(req.body?.amount);
    if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > 1000) {
      return res.status(400).json({ success: false, error: 'Amount must be a non-zero whole number up to 1000' });
    }

    // Pipeline update keeps the balance from going below zero.
    const result = await usersCollection.updateOne(
      { installationId },
      [{ $set: { extraQuota: { $max: [0, { $add: [{ $ifNull: ['$extraQuota', 0] }, amount] }] } } }]
    );
    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    const user = await usersCollection.findOne({ installationId }, { projection: { extraQuota: 1 } });

    await eventsCollection.insertOne({
      installationId,
      event: 'quota_granted_admin',
      metadata: { amount, balance: user?.extraQuota || 0 },
      createdAt: new Date(),
    });

    res.json({ success: true, extraQuota: user?.extraQuota || 0 });
  } catch (error) {
    console.error('Error updating quota:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Delete presentation
app.delete('/api/presentations/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await presentationsCollection.deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, error: 'Presentation not found' });
    }

    res.json({ success: true, message: 'Presentation deleted' });
  } catch (error) {
    console.error('Error deleting presentation:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('Closing MongoDB connection...');
  await mongoClient.close();
  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`\n🚀 Presentation Viewer running on http://localhost:${PORT}`);
  console.log(`📊 Open in browser: http://localhost:${PORT}\n`);
});
