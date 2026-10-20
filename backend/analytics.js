import { sanitizeString } from './utils.js';

export const ALLOWED_EVENTS = new Set([
  'app_opened',
  'file_added',
  'file_removed',
  'template_dropdown_opened',
  'template_selected',
  'language_changed',
  'instructions_expanded',
  'generate_clicked',
  'generate_started',
  'generate_success',
  'generate_failed',
  'pptx_downloaded',
  'open_downloads_page',
  'feedback_positive',
  'feedback_negative',
  'report_submitted',
  'review_clicked',
  'limit_reached',
  'paywall_shown',
  'paywall_upgrade_clicked',
  'google_signin_completed',
  'subscription_activated',
  'premium_granted_admin',
  'installed',
  'uninstalled',
]);

export function sanitizeEventMetadata(metadata) {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return {};

  const safe = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (Object.keys(safe).length >= 10) break;
    const safeKey = sanitizeString(key, 40);
    if (!safeKey) continue;

    if (typeof value === 'number' && Number.isFinite(value)) {
      safe[safeKey] = value;
    } else if (typeof value === 'boolean') {
      safe[safeKey] = value;
    } else if (typeof value === 'string') {
      safe[safeKey] = sanitizeString(value, 200);
    }
  }

  return safe;
}