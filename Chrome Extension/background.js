const API_URL = 'https://phishguard-svm-email-api-2026.onrender.com/predict';

// Existing page information listener + new message scanner
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

  if (message.type === 'PHISHGUARD_PAGE_INFO') {
    console.log('PhishGuard Page Information:', message.data);
  }

  if (message.type === 'PHISHGUARD_SCAN_TEXT') {
    (async () => {
      try {
        const email = (message.text || '').trim();

        if (!email) {
          throw new Error('No text selected for scanning.');
        }

        const response = await fetch(API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ email })
        });

        if (!response.ok) {
          throw new Error(`API request failed: ${response.status}`);
        }

        const result = await response.json();

        sendResponse({
          success: true,
          result: result
        });

      } catch (error) {
        sendResponse({
          success: false,
          error: error.message
        });
      }
    })();

    return true;
  }
});

// Right-click menu
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'phishguard-scan-text',
    title: 'Scan with PhishGuard',
    contexts: ['selection']
  });
});

// Scan selected text
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'phishguard-scan-text' && tab.id) {
    chrome.tabs.sendMessage(tab.id, {
      type: 'PHISHGUARD_SCAN_SELECTED_TEXT',
      text: info.selectionText
    });
  }
});
