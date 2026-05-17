import { Router } from 'express';
import { createHmac, timingSafeEqual } from 'crypto';
import express from 'express';
import {
  MONETIZE_ENABLED,
  MONETIZE_PAYWALL_ID,
  MONETIZE_WEBHOOK_SECRET,
  MONETIZE_API_SECRET,
} from '../constants.js';
import { db } from '../db/mongo.js';
import { verifyGoogleToken } from '../lib/auth.js';
import { validateInstallationId } from '../utils.js';
import { notifyCheckoutOpened, notifyWebhookEvent } from '../lib/notify.js';

const router = Router();

// ── Bootstrap config ──────────────────────────────────────────────────────────

router.get('/paywall/bootstrap', (req, res) => {
  const installationId = req.headers['x-installation-id'];
  const validInstallationId = installationId && validateInstallationId(installationId);

  const hasMonetizeConfig = Boolean(MONETIZE_PAYWALL_ID && MONETIZE_API_SECRET);
  const paywallEnabled = MONETIZE_ENABLED && hasMonetizeConfig;

  res.json({
    provider: 'monetize',
    enabled: paywallEnabled,
    configured: hasMonetizeConfig,
    reason: paywallEnabled ? null : (!MONETIZE_ENABLED ? 'feature_disabled' : 'missing_config'),
    paywallId: paywallEnabled ? MONETIZE_PAYWALL_ID : '',
    policy: { usOnly: true, legacyAlwaysFree: true, removeHourlyLimit: true },
    session: {
      hasInstallationId: Boolean(validInstallationId),
      installIdType: validInstallationId
        ? String(installationId).split(':')[0]
        : 'unknown',
    },
    readiness: { hasWebhookSecret: Boolean(MONETIZE_WEBHOOK_SECRET) },
  });
});

// ── Paid status ───────────────────────────────────────────────────────────────

router.get('/user/paid', async (req, res) => {
  const installationId = req.headers['x-installation-id'];
  if (!installationId || !validateInstallationId(installationId)) {
    return res.json({ paid: false });
  }
  try {
    const user = db.usersCollection
      ? await db.usersCollection.findOne(
          { installationId },
          { projection: { plan: 1 } }
        )
      : null;
    return res.json({ paid: user?.plan === 'paid' });
  } catch {
    return res.json({ paid: false });
  }
});

// ── Prices ────────────────────────────────────────────────────────────────────

router.get('/paywall/prices', async (req, res) => {
  if (!MONETIZE_API_SECRET || !MONETIZE_PAYWALL_ID) {
    return res.status(503).json({ error: 'Paywall not configured' });
  }
  try {
    const resp = await fetch(
      `https://appbox.space/api/v1/paywall/${encodeURIComponent(MONETIZE_PAYWALL_ID)}/prices`,
      {
        headers: { 'Content-Type': 'application/json', 'x-api-key': MONETIZE_API_SECRET },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!resp.ok) return res.status(resp.status).json({ error: 'Failed to fetch prices' });
    const data = await resp.json();
    const prices = (data.data || []).map(p => ({
      id: String(p.id),
      name: p.interval === 'lifetime' ? 'Lifetime' : p.interval === 'year' ? 'Annual' : 'Monthly',
      amount: p.unit_amount,
      currency: 'USD',
      interval: p.interval,
    }));
    res.json({ prices });
  } catch (err) {
    console.error('[Paywall] Prices fetch error:', err.message);
    res.status(500).json({ error: 'Failed to fetch prices' });
  }
});

// ── Checkout ──────────────────────────────────────────────────────────────────

router.post('/paywall/checkout', async (req, res) => {
  if (!MONETIZE_API_SECRET || !MONETIZE_PAYWALL_ID) {
    return res.status(503).json({ error: 'Paywall not configured' });
  }

  const installationId = req.headers['x-installation-id'];
  if (!installationId || !validateInstallationId(installationId)) {
    return res.status(400).json({ error: 'Missing installation ID' });
  }

  const { priceId, ignoreActivePurchase } = req.body || {};
  if (!priceId || typeof priceId !== 'string' || priceId.length > 128) {
    return res.status(400).json({ error: 'Missing or invalid priceId' });
  }

  let email = '';
  const googleToken = req.headers['x-google-token'];
  if (googleToken && typeof googleToken === 'string') {
    const identity = await verifyGoogleToken(googleToken);
    if (identity?.email) email = identity.email;
  }

  // email is required by the appbox API — fall back to a placeholder keyed on installationId
  if (!email) {
    email = `${installationId.replace(/[^a-zA-Z0-9]/g, '')}@preza.user`;
  }

  try {
    const resp = await fetch(
      `https://appbox.space/api/v1/paywall/${encodeURIComponent(MONETIZE_PAYWALL_ID)}/start-checkout`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': MONETIZE_API_SECRET },
        body: JSON.stringify({
          email,
          priceId,
          successUrl: 'https://preza-backend.onrender.com/payment/success',
          errorUrl:   'https://limbotools.tilda.ws/preza?payment=error',
          shopUrl:    'https://limbotools.tilda.ws/preza',
          ignoreActivePurchase: Boolean(ignoreActivePurchase),
          userMeta:   { installationId },
        }),
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!resp.ok) {
      const body = await resp.text();
      console.error('[Paywall] Checkout error:', resp.status, body);
      if (resp.status === 409) return res.status(409).json({ error: 'You already have an active subscription.' });
      return res.status(resp.status).json({ error: 'Checkout creation failed' });
    }
    const data = await resp.json();
    const checkoutUrl = data.checkoutUrl || data.checkout_url || data.url;
    if (!checkoutUrl) return res.status(502).json({ error: 'No checkout URL returned' });

    // Mark that this user has opened the paywall (intent to pay)
    if (db.usersCollection) {
      db.usersCollection.updateOne(
        { installationId },
        { $set: { paywallOpened: true, lastSeenAt: new Date() } },
        { upsert: true }
      ).catch(() => {});
    }

    // Fire-and-forget notification
    notifyCheckoutOpened({ installationId, email: email.endsWith('@preza.user') ? null : email, priceId }).catch(() => {});

    res.json({ checkoutUrl });
  } catch (err) {
    console.error('[Paywall] Checkout error:', err.message);
    res.status(500).json({ error: 'Checkout creation failed' });
  }
});

// ── Customer Portal ───────────────────────────────────────────────────────────

router.post('/paywall/customer-portal', async (req, res) => {
  if (!MONETIZE_API_SECRET || !MONETIZE_PAYWALL_ID) {
    return res.status(503).json({ error: 'Paywall not configured' });
  }

  const installationId = req.headers['x-installation-id'];
  if (!installationId || !validateInstallationId(installationId)) {
    return res.status(400).json({ error: 'Missing installation ID' });
  }

  let email = '';
  const googleToken = req.headers['x-google-token'];
  if (googleToken && typeof googleToken === 'string') {
    const identity = await verifyGoogleToken(googleToken);
    if (identity?.email) email = identity.email;
  }

  if (!email) {
    email = `${installationId.replace(/[^a-zA-Z0-9]/g, '')}@preza.user`;
  }

  try {
    const resp = await fetch(
      `https://appbox.space/api/v1/paywall/${encodeURIComponent(MONETIZE_PAYWALL_ID)}/get-customer-portal`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': MONETIZE_API_SECRET },
        body: JSON.stringify({
          email,
          userMeta: { installationId },
        }),
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!resp.ok) {
      const body = await resp.text();
      console.error('[Paywall] Customer portal error:', resp.status, body);
      if (resp.status === 409) return res.status(409).json({ error: 'Active purchase conflict.' });
      return res.status(resp.status).json({ error: 'Failed to generate customer portal' });
    }
    const data = await resp.json();
    if (!data.url) return res.status(502).json({ error: 'No portal URL returned' });
    res.json({ portalUrl: data.url });
  } catch (err) {
    console.error('[Paywall] Customer portal error:', err.message);
    res.status(500).json({ error: 'Failed to generate customer portal' });
  }
});

// ── Webhook ───────────────────────────────────────────────────────────────────
// Must be registered with express.raw() — the caller (server.js) mounts this
// after applying raw body parsing on this specific path.

router.post(
  '/monetize/webhook',
  express.raw({ type: 'application/json', limit: '1mb' }),
  async (req, res) => {
    try {
      const sig = req.headers['x-monetize-signature'];
      if (MONETIZE_WEBHOOK_SECRET) {
        if (!sig || typeof sig !== 'string') {
          console.warn('[Webhook] Missing signature header');
          return res.status(401).send('Missing signature');
        }
        const hmac = createHmac('sha256', MONETIZE_WEBHOOK_SECRET)
          .update(req.body)
          .digest('hex');
        const expected = Buffer.from(hmac, 'hex');
        const received = Buffer.from(sig.replace(/^sha256=/, ''), 'hex');
        if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
          console.warn('[Webhook] Signature mismatch');
          return res.status(401).send('Invalid signature');
        }
      }

      const payload = JSON.parse(req.body.toString('utf8'));
      const event = payload.event || payload.type;
      const data = payload.data || {};
      const installationId =
        data.userMeta?.installationId || data.user_meta?.installationId;

      // appbox sends the customer email at data.email or data.user?.email
      const webhookEmail = data.email || data.user?.email || null;

      console.log('[Webhook] Monetize event:', event, 'installationId:', installationId);

      // Notify for every event — fire-and-forget
      notifyWebhookEvent({ event, installationId, email: webhookEmail }).catch(() => {});

      if (db.usersCollection && installationId) {
        const PAID_EVENTS = [
          'payment.completed',
          'subscription.created',
          'subscription_created',
          'subscription.updated',
          'subscription_updated',
        ];
        const UNPAID_EVENTS = [
          'subscription.cancelled',
          'subscription_cancelled',
          'refund.created',
          'refund_created',
        ];

        if (PAID_EVENTS.includes(event)) {
          const hasRealEmail = webhookEmail && !webhookEmail.endsWith('@preza.user');
          await db.usersCollection.updateOne(
            { installationId },
            [{
              $set: {
                plan: 'paid',
                lastSeenAt: new Date(),
                // Only fill email if not already set — Google OAuth email takes priority
                email: {
                  $cond: [
                    { $and: [{ $eq: [{ $ifNull: ['$email', ''] }, ''] }, { $literal: hasRealEmail }] },
                    webhookEmail,
                    { $ifNull: ['$email', '$$REMOVE'] },
                  ],
                },
              },
            }]
          );
          console.log('[Webhook] Marked paid for installationId:', installationId);
        } else if (UNPAID_EVENTS.includes(event)) {
          await db.usersCollection.updateOne(
            { installationId },
            { $set: { plan: 'free', lastSeenAt: new Date() } }
          );
          console.log('[Webhook] Marked free for installationId:', installationId);
        }
      }

      res.status(200).json({ received: true });
    } catch (err) {
      console.error('[Webhook] Error:', err.message);
      res.status(500).send('Webhook error');
    }
  }
);

// Legacy alias
router.post('/webhooks/monetize', (req, res) =>
  res.redirect(307, '/api/monetize/webhook')
);

export default router;
