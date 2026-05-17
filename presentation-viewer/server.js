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
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3000';

// MongoDB connection
const mongoClient = new MongoClient(process.env.MONGODB_URI);
let presentationsCollection;
let statsCollection;
let usersCollection;

async function connectMongo() {
  try {
    await mongoClient.connect();
    const db = mongoClient.db('preza');
    presentationsCollection = db.collection('presentations');
    statsCollection = db.collection('daily_stats');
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

// API: Download presentation as file
app.get('/api/presentations/:id/download', async (req, res) => {
  try {
    const { id } = req.params;
    const presentation = await presentationsCollection.findOne({ _id: new ObjectId(id) });
    
    if (!presentation) {
      return res.status(404).json({ success: false, error: 'Presentation not found' });
    }
    
    // Decode base64 to binary
    const buffer = Buffer.from(presentation.fileData, 'base64');
    
    // Aggressive filename sanitization to prevent header errors
    // Replace problematic Unicode characters (fancy quotes, etc.)
    const sanitizedFileName = (presentation.fileName || 'presentation.pptx')
      .replace(/[\u201C\u201D\u201E\u201F\u2033\u2036]/g, '') // Remove fancy quotes (", ", „, ‟, ″, ‶)
      .replace(/[\u2018\u2019\u201A\u201B]/g, '') // Remove fancy single quotes (', ', ‚, ‛)
      .replace(/[\x00-\x1F\x7F]/g, '') // Remove control characters
      .replace(/[<>:"|?*\\\/]/g, '_') // Replace unsafe filesystem chars
      .replace(/["'`]/g, '') // Remove all regular quote characters
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim()
      .substring(0, 200) || 'presentation.pptx'; // Fallback if empty after sanitization
    
    // Properly encode for RFC 5987 (UTF-8 encoding in headers)
    const encodedFileName = encodeURIComponent(sanitizedFileName)
      .replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
    
    // Set headers for file download (use only filename* for UTF-8 support)
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodedFileName}`);
    res.setHeader('Content-Length', buffer.length);
    
    res.send(buffer);
  } catch (error) {
    console.error('Error downloading presentation:', error);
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

// API: Get paginated users list
const VALID_USER_SORT_KEYS = new Set([
  'installationId', 'email', 'googleSub', 'plan', 'acquisitionCountry',
  'hourlyUsed', 'monthlyUsed', 'presentations', 'totalPresentations', 'lastRequest', 'lastSeenAt', 'createdAt',
]);

app.get('/api/users', async (req, res) => {
  try {
    if (!usersCollection) {
      return res.status(503).json({ success: false, error: 'Users database not available' });
    }

    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = 100;
    const skip = (page - 1) * limit;

    const rawSortKey = req.query.sortKey;
    const sortKey = VALID_USER_SORT_KEYS.has(rawSortKey) ? rawSortKey : 'createdAt';
    const sortDir = req.query.sortDir === 'asc' ? 1 : -1;

    const projectStage = {
      $project: {
        installationId: 1, email: 1, googleSub: 1, plan: 1,
        acquisitionCountry: 1, hourlyUsed: 1, monthlyUsed: 1,
        lastHourlyReset: 1, lastMonthlyReset: 1, lastRequest: 1,
        lastSeenAt: 1, createdAt: 1, presentations: 1, totalPresentations: 1,
        _presentationsCount: { $size: { $ifNull: ['$presentations', []] } },
      },
    };

    const mongoSortKey = (sortKey === 'presentations') ? '_presentationsCount' : sortKey;

    const [usersRaw, total] = await Promise.all([
      usersCollection.aggregate([
        projectStage,
        { $sort: { [mongoSortKey]: sortDir } },
        { $skip: skip },
        { $limit: limit },
      ]).toArray(),
      usersCollection.countDocuments({}),
    ]);

    // Strip internal sort field before sending
    const users = usersRaw.map(({ _presentationsCount, ...u }) => u);

    res.json({
      success: true,
      users,
      total,
      page,
      totalPages: Math.ceil(total / limit),
      sortKey,
      sortDir: sortDir === 1 ? 'asc' : 'desc',
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Search users by installationId or email
app.get('/api/users/search', async (req, res) => {
  try {
    if (!usersCollection) {
      return res.status(503).json({ success: false, error: 'Users database not available' });
    }

    const q = (req.query.q || '').trim();
    if (!q) return res.json({ success: true, users: [] });

    // Escape special regex chars to prevent ReDoS
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = { $regex: escaped, $options: 'i' };

    const users = await usersCollection
      .find({ $or: [{ installationId: regex }, { email: regex }] })
      .project({
        installationId: 1, email: 1, googleSub: 1, plan: 1,
        acquisitionCountry: 1, hourlyUsed: 1, monthlyUsed: 1,
        lastRequest: 1, lastSeenAt: 1, createdAt: 1, totalPresentations: 1,
      })
      .limit(50)
      .toArray();

    res.json({ success: true, users });
  } catch (error) {
    console.error('Error searching users:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Expose config to browser
app.get('/api/config', (req, res) => {
  res.json({ backendUrl: BACKEND_URL });
});

// API: Customer portal proxy
app.post('/api/customer-portal', async (req, res) => {
  const { installationId } = req.body || {};
  if (!installationId || typeof installationId !== 'string') {
    return res.status(400).json({ error: 'Missing installationId' });
  }
  try {
    const resp = await fetch(`${BACKEND_URL}/api/paywall/customer-portal`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-installation-id': installationId,
      },
    });
    const data = await resp.json();
    if (!resp.ok) return res.status(resp.status).json(data);
    res.json(data);
  } catch (err) {
    console.error('Customer portal proxy error:', err.message);
    res.status(500).json({ error: 'Failed to generate portal URL' });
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
