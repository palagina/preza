// Open welcome page on installation and record install date for paywall gating
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: 'https://limbotools.tilda.ws/preza' });
    const installDate = new Date().toISOString();
    chrome.storage.sync.set({ installDate });
  }
});

// Open new tab when extension icon is clicked
chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL('index.html') });
});

// Allow side panel to open tabs.
// MV3 side panels cannot call chrome.tabs.create() directly — the "tabs" API
// is only available to the service worker. To open the paywall checkout URL,
// the side panel sends an OPEN_TAB message here and the service worker opens
// the tab on its behalf. Requires the "tabs" permission in manifest.json.
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'OPEN_TAB' && typeof message.url === 'string') {
    chrome.tabs.create({ url: message.url });
    sendResponse({ ok: true });
  }
  return false;
});

// Detect payment success: when the backend /payment/success page loads,
// notify the side panel so it can update paid state, then close the tab.
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (
    changeInfo.status === 'complete' &&
    tab.url?.includes('/payment/success')
  ) {
    // Tell all extension pages (side panel) the payment succeeded
    chrome.runtime.sendMessage({ type: 'PAYMENT_SUCCESS' }).catch(() => {});
    // Give the user a moment to see the success page, then close it
    setTimeout(() => chrome.tabs.remove(tabId).catch(() => {}), 2000);
  }
});

export {};
