// Lightweight, best-effort user behaviour analytics.
// Sends named events to the backend so we can understand how users interact
// with the extension and at which point they leave / uninstall.

import { getBackendUrl } from './config';
import { getOrCreateInstallationId } from './limitsUtil';

const BACKEND_URL = getBackendUrl();

export type AppEvent =
  | 'app_opened'
  | 'file_added'
  | 'file_removed'
  | 'template_dropdown_opened'
  | 'template_selected'
  | 'language_changed'
  | 'instructions_expanded'
  | 'generate_clicked'
  | 'generate_started'
  | 'generate_success'
  | 'generate_failed'
  | 'pptx_downloaded'
  | 'open_downloads_page'
  | 'feedback_positive'
  | 'feedback_negative'
  | 'report_submitted'
  | 'review_clicked'
  | 'review_prompt_clicked'
  | 'review_prompt_dismissed'
  | 'limit_reached'
  | 'paywall_shown'
  | 'paywall_upgrade_clicked'
  | 'google_signin_completed';

/**
 * Fire-and-forget event report. Never throws and never blocks the UI.
 */
export async function trackEvent(
  event: AppEvent,
  metadata: Record<string, string | number | boolean> = {}
): Promise<void> {
  try {
    const installationId = await getOrCreateInstallationId();
    await fetch(`${BACKEND_URL}/api/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-installation-id': installationId,
      },
      body: JSON.stringify({ event, metadata }),
      keepalive: true,
    });
  } catch {
    // Analytics must never affect the user experience
  }
}
