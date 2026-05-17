/**
 * Lightweight email notifications via Resend REST API.
 * All functions are no-ops when RESEND_API_KEY or NOTIFY_EMAIL_TO are not set.
 */

const RESEND_API_KEY    = process.env.RESEND_API_KEY    || '';
const NOTIFY_EMAIL_TO   = process.env.NOTIFY_EMAIL_TO   || '';
const NOTIFY_EMAIL_FROM = process.env.NOTIFY_EMAIL_FROM || 'onboarding@resend.dev';

async function sendEmail(subject, html) {
  if (!RESEND_API_KEY || !NOTIFY_EMAIL_TO) return;
  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: NOTIFY_EMAIL_FROM,
        to: [NOTIFY_EMAIL_TO],
        subject,
        html,
      }),
      signal: AbortSignal.timeout(6000),
    });
    if (!resp.ok) {
      const body = await resp.text();
      console.warn('[Notify] Resend error:', resp.status, body);
    }
  } catch (err) {
    console.warn('[Notify] Failed to send email:', err.message);
  }
}

function row(label, value) {
  return `<tr>
    <td style="padding:4px 12px 4px 0;color:#6b7280;font-size:13px;white-space:nowrap">${label}</td>
    <td style="padding:4px 0;font-size:13px;font-weight:600;color:#111">${value ?? '—'}</td>
  </tr>`;
}

function emailTemplate(title, color, rows) {
  return `<!DOCTYPE html><html><body style="margin:0;padding:24px;font-family:sans-serif;background:#f3f4f6">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.08)">
    <div style="background:${color};padding:20px 24px">
      <p style="margin:0;font-size:16px;font-weight:700;color:#fff">${title}</p>
    </div>
    <div style="padding:20px 24px">
      <table style="border-collapse:collapse;width:100%">
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div style="padding:12px 24px;background:#f9fafb;font-size:11px;color:#9ca3af">Preza · automated payment notification</div>
  </div>
</body></html>`;
}

// ── Per-event config ──────────────────────────────────────────────────────────

const EVENT_META = {
  // Checkout intent
  'checkout.opened':        { emoji: '🛒', label: 'Checkout opened',           color: '#3b82f6' },
  // Payment success
  'payment.completed':      { emoji: '✅', label: 'Payment completed',          color: '#22c55e' },
  // Subscription lifecycle
  'subscription.created':   { emoji: '🎉', label: 'Subscription created',       color: '#22c55e' },
  'subscription_created':   { emoji: '🎉', label: 'Subscription created',       color: '#22c55e' },
  'subscription.updated':   { emoji: '🔄', label: 'Subscription updated',       color: '#a855f7' },
  'subscription_updated':   { emoji: '🔄', label: 'Subscription updated',       color: '#a855f7' },
  'subscription.cancelled': { emoji: '❌', label: 'Subscription cancelled',     color: '#ef4444' },
  'subscription_cancelled': { emoji: '❌', label: 'Subscription cancelled',     color: '#ef4444' },
  // Refunds
  'refund.created':         { emoji: '↩️', label: 'Refund issued',              color: '#f97316' },
  'refund_created':         { emoji: '↩️', label: 'Refund issued',              color: '#f97316' },
  // Trials
  'trial.started':          { emoji: '🕐', label: 'Trial started',              color: '#0ea5e9' },
  'trial.ended':            { emoji: '⏰', label: 'Trial ended',                color: '#64748b' },
  // Payment failures
  'payment.failed':         { emoji: '💳', label: 'Payment failed',             color: '#ef4444' },
  'payment_failed':         { emoji: '💳', label: 'Payment failed',             color: '#ef4444' },
};

function metaFor(event) {
  return EVENT_META[event] ?? { emoji: '📬', label: event, color: '#6b7280' };
}

// ── Public API ────────────────────────────────────────────────────────────────

/** User opened the checkout (intent to pay) */
export async function notifyCheckoutOpened({ installationId, email, priceId }) {
  const { emoji, label, color } = metaFor('checkout.opened');
  const html = emailTemplate(
    `${emoji} ${label}`,
    color,
    row('Installation ID', installationId) +
    row('Email', email || '—') +
    row('Price ID', priceId) +
    row('Time', new Date().toUTCString()),
  );
  await sendEmail(`${emoji} Preza: ${label}`, html);
}

/**
 * Generic per-webhook-event notification.
 * Called for every event that arrives at the webhook — successful or not.
 */
export async function notifyWebhookEvent({ event, installationId, email, extra = {} }) {
  const { emoji, label, color } = metaFor(event);
  let extraRows = '';
  for (const [k, v] of Object.entries(extra)) {
    if (v !== undefined && v !== null) extraRows += row(k, v);
  }
  const html = emailTemplate(
    `${emoji} ${label}`,
    color,
    row('Event', event) +
    row('Installation ID', installationId || '—') +
    row('Email', email || '—') +
    extraRows +
    row('Time', new Date().toUTCString()),
  );
  await sendEmail(`${emoji} Preza: ${label}`, html);
}

// Keep legacy named exports so existing callers don't break
export async function notifyPaymentSuccess(args) {
  return notifyWebhookEvent(args);
}
export async function notifyPaymentFailed(args) {
  return notifyWebhookEvent(args);
}


async function sendEmail(subject, html) {
  if (!RESEND_API_KEY || !NOTIFY_EMAIL_TO) return;
  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: NOTIFY_EMAIL_FROM,
        to: [NOTIFY_EMAIL_TO],
        subject,
        html,
      }),
      signal: AbortSignal.timeout(6000),
    });
    if (!resp.ok) {
      const body = await resp.text();
      console.warn('[Notify] Resend error:', resp.status, body);
    }
  } catch (err) {
    console.warn('[Notify] Failed to send email:', err.message);
  }
}

function row(label, value) {
  return `<tr>
    <td style="padding:4px 12px 4px 0;color:#6b7280;font-size:13px;white-space:nowrap">${label}</td>
    <td style="padding:4px 0;font-size:13px;font-weight:600;color:#111">${value ?? '—'}</td>
  </tr>`;
}

function emailTemplate(title, color, rows) {
  return `<!DOCTYPE html><html><body style="margin:0;padding:24px;font-family:sans-serif;background:#f3f4f6">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.08)">
    <div style="background:${color};padding:20px 24px">
      <p style="margin:0;font-size:16px;font-weight:700;color:#fff">${title}</p>
    </div>
    <div style="padding:20px 24px">
      <table style="border-collapse:collapse;width:100%">
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div style="padding:12px 24px;background:#f9fafb;font-size:11px;color:#9ca3af">Preza · automated payment notification</div>
  </div>
</body></html>`;
}

/** User opened the checkout (intent to pay) */
export async function notifyCheckoutOpened({ installationId, email, priceId }) {
  const html = emailTemplate(
    '🛒 Checkout opened',
    '#3b82f6',
    row('Installation ID', installationId) +
    row('Email', email || '—') +
    row('Price ID', priceId) +
    row('Time', new Date().toUTCString()),
  );
  await sendEmail('💳 Preza: checkout opened', html);
}

/** Payment succeeded (webhook) */
export async function notifyPaymentSuccess({ installationId, email, event }) {
  const html = emailTemplate(
    '✅ Payment successful',
    '#22c55e',
    row('Installation ID', installationId) +
    row('Email', email || '—') +
    row('Event', event) +
    row('Time', new Date().toUTCString()),
  );
  await sendEmail('✅ Preza: payment successful', html);
}

/** Payment failed / refunded / cancelled (webhook) */
export async function notifyPaymentFailed({ installationId, email, event }) {
  const html = emailTemplate(
    '❌ Payment failed / cancelled',
    '#ef4444',
    row('Installation ID', installationId) +
    row('Email', email || '—') +
    row('Event', event) +
    row('Time', new Date().toUTCString()),
  );
  await sendEmail('❌ Preza: payment failed/cancelled', html);
}
