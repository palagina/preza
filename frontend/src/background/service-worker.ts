// Background service worker for Chrome Extension
console.log('Preza background service worker loaded');

// Open welcome page on installation
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.tabs.create({ url: 'https://limbotools.tilda.ws/preza' });
  }
});

// Open new tab when extension icon is clicked
chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL('index.html') });
});

// Listen for messages from the side panel
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  console.log('Background received message:', message);
  
  if (message.type === 'PROCESS_DOCUMENT') {
    // Handle document processing
    processDocument(message.payload)
      .then(result => sendResponse({ success: true, data: result }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true; // Keep channel open for async response
  }
});

async function processDocument(payload: any) {
  // This will be called from the side panel
  // Processing happens here to avoid blocking the UI
  console.log('Processing document in background', payload);
  
  // Return a promise that resolves when processing is complete
  return new Promise((resolve) => {
    // Processing logic will be added here
    setTimeout(() => {
      resolve({ message: 'Document processed successfully' });
    }, 1000);
  });
}

export {};
