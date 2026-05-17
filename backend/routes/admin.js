import { Router } from 'express';
import { mongoClient, db } from '../db/mongo.js';
import { getStats } from '../lib/stats.js';
import { AVAILABLE_TEMPLATES } from '../constants.js';

const router = Router();

// ── GET /api/stats (admin) ────────────────────────────────────────────────────

router.get('/stats', async (req, res) => {
  const adminKey = req.headers['x-admin-key'];
  if (!adminKey || adminKey !== process.env.ADMIN_KEY) {
    return res.status(403).json({ error: 'Unauthorized - Admin access required' });
  }

  const stats = await getStats();
  res.json({
    ...stats,
    timestamp: new Date().toISOString(),
    successRateToday: stats.today.total > 0
      ? ((stats.today.success   / stats.today.total)     * 100).toFixed(1) + '%'
      : 'N/A',
    successRateYesterday: stats.yesterday.total > 0
      ? ((stats.yesterday.success / stats.yesterday.total) * 100).toFixed(1) + '%'
      : 'N/A',
  });
});

// ── GET /health ───────────────────────────────────────────────────────────────

router.get('/health', async (req, res) => {
  try {
    let mongoStatus  = 'disconnected';
    let mongoLatency = null;

    if (db.usersCollection) {
      const start = Date.now();
      await mongoClient.db('preza').admin().ping();
      mongoLatency  = Date.now() - start;
      mongoStatus   = 'connected';
    }

    res.json({
      status:      'healthy',
      timestamp:   new Date().toISOString(),
      uptime:      process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      database: {
        status:  mongoStatus,
        latency: mongoLatency ? `${mongoLatency}ms` : null,
      },
      memory: {
        used:  `${Math.round(process.memoryUsage().heapUsed  / 1024 / 1024)}MB`,
        total: `${Math.round(process.memoryUsage().heapTotal / 1024 / 1024)}MB`,
      },
    });
  } catch (error) {
    console.error('[Health Check] Error:', error.message);
    res.status(503).json({ status: 'unhealthy', error: 'Database connection failed', timestamp: new Date().toISOString() });
  }
});

// ── GET /api/templates ────────────────────────────────────────────────────────

router.get('/templates', (req, res) => {
  res.status(200).json({ templates: AVAILABLE_TEMPLATES });
});

export default router;
