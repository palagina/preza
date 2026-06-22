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

async function connectMongo() {
  try {
    await mongoClient.connect();
    const db = mongoClient.db('preza');
    presentationsCollection = db.collection('presentations');
    statsCollection = db.collection('daily_stats');
    eventsCollection = db.collection('user_events');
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
          $project: {
            _id: 0,
            installationId: '$_id',
            lastSeen: 1,
            firstSeen: 1,
            totalEvents: 1,
            uninstalled: { $eq: ['$uninstalled', 1] },
            events: 1,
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
