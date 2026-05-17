import { Router } from 'express';
import OpenAI from 'openai';
import { getSystemPrompt, getUserPrompt } from '../prompts.js';
import { generateWithOpenAI } from '../ai/openaiClient.js';
import { generateWithGemini } from '../ai/geminiClient.js';
import {
  validateInstallationId,
  validateText,
  validateImages,
  sanitizeString,
  sanitizeErrorMessage,
  attemptJSONRepair,
} from '../utils.js';
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
  LIMITS,
  AVAILABLE_TEMPLATES,
} from '../constants.js';
import { db } from '../db/mongo.js';
import { verifyGoogleToken, isUserPaid, getCountryFromRequest } from '../lib/auth.js';
import { trackAndIncrementUser } from '../lib/userTracking.js';
import { moderateContent } from '../lib/moderation.js';
import { normalizeAIResponse } from '../lib/slideNormalizer.js';
import { enforceSlideRules } from '../lib/slideMix.js';
import { validateUserImageRefs, enrichSlidesWithImages } from '../lib/imageEnricher.js';
import { generatePptxFromTemplate } from '../lib/pptx.js';
import { trackPresentationStats } from '../lib/stats.js';

// Shared OpenAI instance (also used by routes that call AI directly)
export const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

const router = Router();

router.post('/generate', async (req, res) => {
  const installationId = req.headers['x-installation-id'];
  const ip = req.ip || req.socket.remoteAddress;
  const shouldTrack = installationId && validateInstallationId(installationId);

  console.log('\n' + '─'.repeat(80));
  console.log('🔵 NEW REQUEST');
  if (!shouldTrack) console.log(`[No Tracking] Request from IP ${ip} without valid installation ID`);

  // ── Input validation ──────────────────────────────────────────────────────
  const text = req.body.text;
  const textValidation = validateText(text);
  if (!textValidation.valid) return res.status(400).json({ error: textValidation.error });

  const images = req.body.images;
  const imagesValidation = validateImages(images);
  if (!imagesValidation.valid) return res.status(400).json({ error: imagesValidation.error });

  let hasImages = req.body.hasImages;
  if (hasImages !== undefined && typeof hasImages !== 'boolean') hasImages = Boolean(hasImages);

  let imageCount = req.body.imageCount;
  if (imageCount !== undefined && typeof imageCount !== 'number') {
    const parsed = Number(imageCount);
    if (!isNaN(parsed)) imageCount = parsed;
    else return res.status(400).json({ error: 'imageCount must be a number' });
  }
  if (images && images.length > 0 && (typeof imageCount !== 'number' || imageCount !== images.length)) {
    return res.status(400).json({ error: 'Image count mismatch' });
  }

  let aiProvider = typeof req.body.aiProvider === 'string' ? req.body.aiProvider.trim().toLowerCase() : 'openai';
  if (!['openai', 'gemini'].includes(aiProvider)) {
    return res.status(400).json({ error: 'aiProvider must be one of: openai, gemini' });
  }

  const aiModel = typeof req.body.aiModel === 'string' && req.body.aiModel.trim()
    ? sanitizeString(req.body.aiModel.trim(), 120)
    : (aiProvider === 'gemini' ? DEFAULT_GEMINI_MODEL : DEFAULT_OPENAI_MODEL);

  const fileName = req.body.fileName && typeof req.body.fileName === 'string'
    ? sanitizeString(req.body.fileName, 500)
    : undefined;

  let imageNames = req.body.imageNames;
  if (imageNames !== undefined) {
    if (!Array.isArray(imageNames)) return res.status(400).json({ error: 'imageNames must be an array' });
    if (imageNames.some(name => typeof name !== 'string')) return res.status(400).json({ error: 'All imageNames must be strings' });
    if (imageNames.length > 50) return res.status(400).json({ error: 'Too many image names' });
  }

  // Build presentation metadata for tracking
  const inputTypes = [];
  const inputData  = {};
  if (text && text.trim())                             { inputTypes.push('text');     inputData.textPreview = text.substring(0, 300); }
  if (fileName)                                        { inputTypes.push('document'); inputData.fileName = fileName; }
  if (imageNames && Array.isArray(imageNames) && imageNames.length > 0) {
    inputTypes.push('images');
    inputData.imageNames = imageNames.map(n => sanitizeString(n, 200)).join(', ');
  }

  const presentationData = { timestamp: new Date(), types: inputTypes, ...inputData, imageCount: imageCount || 0 };

  // ── Google identity — merge into the installationId document ────────────
  const googleTokenHeader = req.headers['x-google-token'];
  if (googleTokenHeader && db.usersCollection && installationId) {
    const googleIdentity = await verifyGoogleToken(String(googleTokenHeader));
    if (googleIdentity) {
      try {
        await db.usersCollection.updateOne(
          { installationId },
          {
            $set: { googleSub: googleIdentity.sub, email: googleIdentity.email, lastSeenAt: new Date() },
            $setOnInsert: { installationId, hourlyUsed: 0, monthlyUsed: 0, createdAt: new Date(), plan: 'free', presentations: [] },
          },
          { upsert: true }
        );
        console.log(`[Identity] Merged Google identity into user: ${installationId} (${googleIdentity.email})`);
      } catch (identityErr) {
        console.error('[Identity] Failed to merge Google identity:', identityErr.message);
      }
    } else {
      console.warn('[Identity] Received invalid/expired Google token — ignoring');
    }
  }

  // ── Paid status + rate limiting ───────────────────────────────────────────
  const isPaid = await isUserPaid(installationId);
  if (isPaid && db.usersCollection && installationId) {
    try { await db.usersCollection.updateOne({ installationId }, { $set: { plan: 'paid', lastSeenAt: new Date() } }); } catch { /* non-critical */ }
  }

  let installationCheck;
  if (shouldTrack) {
    if (isPaid) {
      installationCheck = { allowed: true, hourlyUsed: 0, monthlyUsed: 0, hourlyLeft: null, monthlyLeft: null };
    } else {
      const country = await getCountryFromRequest(req);
      installationCheck = await trackAndIncrementUser(installationId, presentationData, country);

      if (!installationCheck.allowed) {
        return res.status(429).json({
          error: 'Rate limit exceeded',
          message: installationCheck.hourlyLeft === 0
            ? `You've reached your hourly limit (${LIMITS.hourly} presentations per hour).`
            : `You've reached your monthly limit. Upgrade to continue.`,
          remaining: { hourlyLeft: installationCheck.hourlyLeft, monthlyLeft: installationCheck.monthlyLeft },
          nextHourlyReset:  installationCheck.nextHourlyReset,
          nextMonthlyReset: installationCheck.nextMonthlyReset,
          paywallEligible: true,
          isUS: installationCheck.isUS || false,
        });
      }
    }
  } else {
    installationCheck = { allowed: true, hourlyUsed: 0, monthlyUsed: 0, hourlyLeft: null, monthlyLeft: null };
  }

  try {
    // ── Content moderation ──────────────────────────────────────────────────
    const moderationResult = await moderateContent(openai, text);
    if (moderationResult.error) {
      console.log('⚠️  Moderation skipped:', moderationResult.error);
    } else if (!moderationResult.safe) {
      console.warn('Content flagged:', moderationResult.reason);
      return res.status(400).json({
        error:   'Content Policy Violation',
        message: 'Your content appears to violate our acceptable use policy.',
        details: moderationResult.categories,
      });
    } else {
      console.log('✅ Content passed moderation');
    }

    if (aiProvider === 'openai' && (!process.env.OPENAI_API_KEY || !openai)) {
      return res.status(500).json({ error: 'Server configuration error: OPENAI_API_KEY not configured' });
    }
    if (aiProvider === 'gemini' && !process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: 'Server configuration error: GEMINI_API_KEY not configured' });
    }

    // ── AI generation ───────────────────────────────────────────────────────
    const isDocument = !!(fileName && /\.(docx?|pdf|txt)$/i.test(fileName));
    const config      = { hasImages: hasImages || false, imageCount: imageCount || 0, isDocument };
    const systemPrompt = getSystemPrompt(config);
    const userPrompt   = getUserPrompt(text, config, fileName);

    const genResult = aiProvider === 'gemini'
      ? await generateWithGemini({ systemPrompt, userPrompt, modelName: aiModel })
      : await generateWithOpenAI({ openai, systemPrompt, userPrompt, model: aiModel });

    let generatedText = genResult?.generatedText;
    const usedModel   = genResult?.usedModel || aiModel;

    generatedText = generatedText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    generatedText = attemptJSONRepair(generatedText);

    const parsedResponse = JSON.parse(generatedText);

    if (!parsedResponse) {
      return res.status(500).json({ error: 'Failed to generate presentation', details: 'AI provider returned empty content.' });
    }

    console.log(`[AI] ✅ Successfully generated presentation using ${aiProvider} model (${usedModel})`);

    // ── Normalize → validate images → enforce mix → enrich ─────────────────
    if (parsedResponse.slides && Array.isArray(parsedResponse.slides)) {
      parsedResponse.slides = normalizeAIResponse(parsedResponse.slides);
      validateUserImageRefs(parsedResponse.slides, images);
      parsedResponse.slides = enforceSlideRules(parsedResponse.slides);
      parsedResponse.slides = await enrichSlidesWithImages(parsedResponse.slides, images);
    }

    // ── Filename generation ─────────────────────────────────────────────────
    presentationData.slideCount = parsedResponse.slides?.length || 0;
    let filename        = 'presentation.pptx';
    let filenameEncoded = 'presentation.pptx';

    if (parsedResponse.slides?.length > 0) {
      const firstTitle = parsedResponse.slides[0]?.title || '';
      if (firstTitle) {
        const sanitized = firstTitle
          .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
          .replace(/\s+/g, '_')
          .replace(/_{2,}/g, '_')
          .trim()
          .substring(0, 100);
        if (sanitized.length > 0) {
          const asciiSafe = sanitized.replace(/[^\x00-\x7F]/g, '_').replace(/_{2,}/g, '_');
          filename        = asciiSafe ? `${asciiSafe}.pptx` : 'presentation.pptx';
          filenameEncoded = encodeURIComponent(sanitized).replace(/['()]/g, escape).replace(/\*/g, '%2A') + '.pptx';
        }
      }
    }
    presentationData.filename        = filename;
    presentationData.filenameEncoded = filenameEncoded;

    console.log(`\x1b[32m✅ SUCCESS\x1b[0m | User: ${installationId || 'untracked'} | Model: ${usedModel} | Slides: ${presentationData.slideCount} | Input: ${presentationData.types.join('+')}`);
    await trackPresentationStats('success', installationId);

    // ── PPTX generation ─────────────────────────────────────────────────────
    const templateId = req.body.templateId && typeof req.body.templateId === 'string'
      ? sanitizeString(req.body.templateId, 100)
      : 'presentation_generator_v1';

    if (!AVAILABLE_TEMPLATES.some(t => t.id === templateId)) {
      return res.status(400).json({ error: `Unknown templateId: "${templateId}"` });
    }

    let pptxBuffer;
    try {
      pptxBuffer = await generatePptxFromTemplate({ templateId, slides: parsedResponse.slides });
    } catch (pyErr) {
      console.error('[Template] ❌ Python subprocess failed:', pyErr.message);
      if (res.headersSent) return;
      return res.status(500).json({ error: 'Template generation failed', message: pyErr.message });
    }

    if (res.headersSent) return;

    // ── Send response ───────────────────────────────────────────────────────
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    res.setHeader('Content-Disposition',
      `attachment; filename="${presentationData.filename}"; filename*=UTF-8''${presentationData.filenameEncoded}`
    );
    if (shouldTrack) {
      res.setHeader('X-Hourly-Left',  String(installationCheck.hourlyLeft));
      res.setHeader('X-Monthly-Left', String(installationCheck.monthlyLeft));
    }

    // Save to MongoDB presentations collection
    if (db.presentationsCollection) {
      try {
        const attachedFiles = [];
        if (fileName) attachedFiles.push({ name: fileName });
        if (Array.isArray(imageNames)) imageNames.forEach(n => attachedFiles.push({ name: n }));

        const record = {
          fileName:       sanitizeString(presentationData.filename, 500),
          themeId:        sanitizeString(templateId, 50),
          slideCount:     presentationData.slideCount || 0,
          installationId: installationId || 'anonymous',
          fileData:       pptxBuffer.toString('base64'),
          fileSize:       pptxBuffer.length,
          inputText:      text ? sanitizeString(text, 1000) : undefined,
          attachedFiles:  attachedFiles.length > 0 ? attachedFiles : undefined,
          createdAt:      new Date(),
        };
        const insertResult = await db.presentationsCollection.insertOne(record);
        res.setHeader('X-Presentation-Id', String(insertResult.insertedId));
        console.log(`[Presentations] Saved: ${record.fileName} (${record.fileSize} bytes)`);
      } catch (saveErr) {
        console.error('[Presentations] Failed to save:', saveErr.message);
      }
    }

    return res.status(200).send(pptxBuffer);

  } catch (error) {
    console.error(`\x1b[31m❌ FAILED\x1b[0m | User: ${installationId || 'untracked'} | Error: ${error.message}`);
    await trackPresentationStats('failure', installationId);

    if (res.headersSent) return;
    if (error.message?.includes('API key')) {
      return res.status(500).json({ error: 'Server configuration error', message: 'Please contact support' });
    }
    return res.status(500).json({
      error:   'Failed to generate presentation',
      message: sanitizeErrorMessage(error),
    });
  }
});

export default router;
