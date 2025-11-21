// Background service worker for Chrome Extension
console.log('Preza background service worker loaded');

// Open side panel when extension icon is clicked
chrome.action.onClicked.addListener((tab) => {
  if (tab.id) {
    chrome.sidePanel.open({ tabId: tab.id });
  }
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
  
  if (message.type === 'GET_API_KEY') {
    // Retrieve API key from storage
    chrome.storage.local.get(['geminiApiKey'], (result) => {
      sendResponse({ success: true, apiKey: result.geminiApiKey });
    });
    return true;
  }
  
  if (message.type === 'SAVE_API_KEY') {
    // Save API key to storage
    chrome.storage.local.set({ geminiApiKey: message.apiKey }, () => {
      sendResponse({ success: true });
    });
    return true;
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
