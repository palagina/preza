import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { db } from '../db/mongo.js';
import { sanitizeString, sanitizeErrorMessage } from '../utils.js';

const router = Router();

// ── POST /api/presentations ───────────────────────────────────────────────────

router.post('/presentations', async (req, res) => {
  const installationId = req.headers['x-installation-id'];

  try {
    const { fileName, presentationTitle, themeId, slideCount } = req.body;

    if (!db.presentationsCollection) {
      return res.status(503).json({ error: 'Database not available' });
    }

    const presentation = {
      fileName:       sanitizeString(fileName || presentationTitle || 'presentation', 500),
      themeId:        sanitizeString(themeId, 50),
      slideCount:     slideCount || 0,
      installationId: installationId || 'anonymous',
      createdAt:      new Date(),
    };

    const result = await db.presentationsCollection.insertOne(presentation);
    res.json({ success: true, id: result.insertedId, message: 'Presentation saved successfully' });
  } catch (error) {
    console.error('[Presentations] Save error:', { error: error.message, installationId: installationId || 'anonymous' });
    res.status(500).json({ error: 'Failed to save presentation', message: sanitizeErrorMessage(error) });
  }
});

// ── GET /api/presentations (admin) ───────────────────────────────────────────

router.get('/presentations', async (req, res) => {
  const adminKey = req.headers['x-admin-key'];
  if (!adminKey || adminKey !== process.env.ADMIN_KEY) {
    return res.status(403).json({ error: 'Unauthorized - Admin access required' });
  }

  try {
    if (!db.presentationsCollection) {
      return res.status(503).json({ error: 'Database not available' });
    }

    const presentations = await db.presentationsCollection
      .find({}, { projection: { fileName: 1, themeId: 1, slideCount: 1, createdAt: 1 } })
      .sort({ createdAt: -1 })
      .limit(10)
      .toArray();

    res.json({ success: true, count: presentations.length, presentations });
  } catch (error) {
    console.error('[Presentations] Fetch error:', error.message);
    res.status(500).json({ error: 'Failed to fetch presentations', message: sanitizeErrorMessage(error) });
  }
});

// ── GET /api/presentations/:id (admin) ───────────────────────────────────────

router.get('/presentations/:id', async (req, res) => {
  const adminKey = req.headers['x-admin-key'];
  if (!adminKey || adminKey !== process.env.ADMIN_KEY) {
    return res.status(403).json({ error: 'Unauthorized - Admin access required' });
  }

  try {
    const { id } = req.params;
    if (!db.presentationsCollection) {
      return res.status(503).json({ error: 'Database not available' });
    }

    const presentation = await db.presentationsCollection.findOne({ _id: new ObjectId(id) });
    if (!presentation) return res.status(404).json({ error: 'Presentation not found' });

    res.json({ success: true, presentation });
  } catch (error) {
    console.error('[Presentations] Fetch single error:', error.message);
    res.status(500).json({ error: 'Failed to fetch presentation', message: sanitizeErrorMessage(error) });
  }
});

// ── PATCH /api/presentations/:id/feedback ────────────────────────────────────

router.patch('/presentations/:id/feedback', async (req, res) => {
  try {
    const { id } = req.params;
    const { userHappy, reportText } = req.body;

    if (!db.presentationsCollection) {
      return res.status(503).json({ error: 'Database not available' });
    }

    const updateFields = {};
    if (typeof userHappy === 'boolean') {
      updateFields.userHappy = userHappy;
      console.log('Feedback positive?', userHappy);
    }
    if (reportText && typeof reportText === 'string') {
      updateFields.reportText = sanitizeString(reportText, 5000);
      console.log('User feedback:', updateFields);
    }
    if (Object.keys(updateFields).length === 0) {
      return res.status(400).json({ error: 'No valid feedback fields provided' });
    }

    const result = await db.presentationsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateFields }
    );
    if (result.matchedCount === 0) return res.status(404).json({ error: 'Presentation not found' });

    res.json({ success: true, message: 'Feedback updated successfully' });
  } catch (error) {
    console.error('[Presentations] Update feedback error:', {
      error: error.message,
      stack: error.stack,
      presentationId: req.params.id,
      hasUserHappy:  typeof req.body.userHappy === 'boolean',
      hasReportText: !!req.body.reportText,
    });
    res.status(500).json({ error: 'Failed to update feedback', message: sanitizeErrorMessage(error) });
  }
});

export default router;
