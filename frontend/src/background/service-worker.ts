const UNINSTALL_FORM_URL = 'https://forms.gle/aCfo48TFPcuQ2KXA7';
// Hardcoded here (not imported) so the standalone service-worker tsc compile
// in the build does not depend on Vite's import.meta.env types.
const BACKEND_URL = 'https://preza.onrender.com';

// Read or create the installation id directly from chrome.storage.local using
// the same `local:<uuid>` format as the side panel, so ids stay consistent.
function getInstallationId(): Promise<string> {
  return new Promise((resolve) => {
    try {
      chrome.storage.local.get('installationId', (result) => {
        if (chrome.runtime?.lastError || !result?.installationId) {
          const newId = `local:${crypto.randomUUID()}`;
          chrome.storage.local.set({ installationId: newId }, () => resolve(newId));
          return;
        }
        resolve(result.installationId);
      });
    } catch {
      resolve(`local:${crypto.randomUUID()}`);
    }
  });
}

// Point the uninstall URL at our backend, including the installation id, so the
// server can record the uninstall moment and then redirect the user to the
// feedback form. Falls back to the raw feedback form if anything fails.
async function configureUninstallFeedbackUrl(): Promise<void> {
  try {
    let target = UNINSTALL_FORM_URL;
    try {
      const installationId = await getInstallationId();
      target = `${BACKEND_URL}/api/uninstall?id=${encodeURIComponent(installationId)}`;
    } catch {
      // Use the plain feedback form if we cannot resolve the installation id.
    }
    await chrome.runtime.setUninstallURL(target);
  } catch (error) {
    // Keep this non-fatal so other extension behavior is unaffected.
    console.warn('Failed to set uninstall URL', error);
  }
}

// Best-effort report of a lifecycle event from the background worker.
async function reportEvent(event: string): Promise<void> {
  try {
    const installationId = await getInstallationId();
    await fetch(`${BACKEND_URL}/api/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-installation-id': installationId,
      },
      body: JSON.stringify({ event }),
      keepalive: true,
    });
  } catch {
    // Analytics failures must never break the extension.
  }
}

// Configure uninstall feedback URL whenever the worker starts.
void configureUninstallFeedbackUrl();

// Open welcome page on installation
chrome.runtime.onInstalled.addListener((details) => {
  void configureUninstallFeedbackUrl();

  if (details.reason === 'install') {
    void reportEvent('installed');
    chrome.tabs.create({ url: 'https://limbotools.tilda.ws/preza' });
  }
});

// Open new tab when extension icon is clicked
chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL('src/sidepanel/index.html') });
});

export {};
