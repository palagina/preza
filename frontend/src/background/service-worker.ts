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

export {};
