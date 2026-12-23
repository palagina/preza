const EXTOPS_WELCOME_URL = 'https://extpage.app/w/eanbrg3zm';
const EXTOPS_UNINSTALL_URL = 'https://extpage.app/u/eanbrg3zm';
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

// Register uninstall URL whenever the worker starts.
void chrome.runtime.setUninstallURL(EXTOPS_UNINSTALL_URL);

// Open welcome page on installation
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    void reportEvent('installed');
    chrome.tabs.create({ url: EXTOPS_WELCOME_URL });
  }
});

// Open new tab when extension icon is clicked
chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL('src/sidepanel/index.html') });
});

export {};
