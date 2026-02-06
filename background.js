/**
 * ClipStash - Background Service Worker
 * Manages clipboard history storage and retrieval
 */

const MAX_HISTORY = 100;  // Free tier
const MAX_HISTORY_PRO = 1000;  // Pro tier (future)

// Initialize storage
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(['history', 'settings'], (data) => {
    if (!data.history) {
      chrome.storage.local.set({ history: [] });
    }
    if (!data.settings) {
      chrome.storage.local.set({ 
        settings: {
          maxHistory: MAX_HISTORY,
          autoClear: false,
          autoClearDays: 7,
          showNotification: false
        }
      });
    }
  });
});

// Listen for messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'addClip') {
    addToHistory(message.text).then(() => sendResponse({ success: true }));
    return true;
  }
  
  if (message.action === 'getHistory') {
    chrome.storage.local.get('history', (data) => {
      sendResponse(data.history || []);
    });
    return true;
  }
  
  if (message.action === 'deleteClip') {
    deleteFromHistory(message.id).then(() => sendResponse({ success: true }));
    return true;
  }
  
  if (message.action === 'clearHistory') {
    chrome.storage.local.set({ history: [] }).then(() => sendResponse({ success: true }));
    return true;
  }
  
  if (message.action === 'pinClip') {
    pinClip(message.id).then(() => sendResponse({ success: true }));
    return true;
  }
  
  if (message.action === 'copyClip') {
    copyToClipboard(message.text).then(() => sendResponse({ success: true }));
    return true;
  }
  
  if (message.action === 'getSettings') {
    chrome.storage.local.get('settings', (data) => {
      sendResponse(data.settings);
    });
    return true;
  }
  
  if (message.action === 'updateSettings') {
    chrome.storage.local.set({ settings: message.settings }).then(() => sendResponse({ success: true }));
    return true;
  }
});

async function addToHistory(text) {
  if (!text || text.trim().length === 0) return;
  
  const { history = [], settings = {} } = await chrome.storage.local.get(['history', 'settings']);
  
  // Don't add duplicates (check last 10)
  const recentTexts = history.slice(0, 10).map(h => h.text);
  if (recentTexts.includes(text)) return;
  
  const newClip = {
    id: Date.now().toString(),
    text: text.substring(0, 10000), // Limit size
    preview: text.substring(0, 100),
    createdAt: Date.now(),
    pinned: false,
    type: detectType(text)
  };
  
  // Add to beginning
  history.unshift(newClip);
  
  // Keep pinned items, trim others
  const pinned = history.filter(h => h.pinned);
  const unpinned = history.filter(h => !h.pinned);
  const maxUnpinned = (settings.maxHistory || MAX_HISTORY) - pinned.length;
  
  const trimmed = [...pinned, ...unpinned.slice(0, maxUnpinned)];
  
  await chrome.storage.local.set({ history: trimmed });
}

async function deleteFromHistory(id) {
  const { history = [] } = await chrome.storage.local.get('history');
  const filtered = history.filter(h => h.id !== id);
  await chrome.storage.local.set({ history: filtered });
}

async function pinClip(id) {
  const { history = [] } = await chrome.storage.local.get('history');
  const updated = history.map(h => {
    if (h.id === id) {
      return { ...h, pinned: !h.pinned };
    }
    return h;
  });
  await chrome.storage.local.set({ history: updated });
}

async function copyToClipboard(text) {
  // Use offscreen document for clipboard write in MV3
  try {
    await chrome.offscreen?.createDocument({
      url: 'offscreen.html',
      reasons: ['CLIPBOARD'],
      justification: 'Write to clipboard'
    });
  } catch (e) {
    // Document might already exist
  }
  
  // Fallback: use tabs API to execute in active tab
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (text) => navigator.clipboard.writeText(text),
      args: [text]
    });
  }
}

function detectType(text) {
  // Detect content type for better display
  if (/^https?:\/\//i.test(text)) return 'url';
  if (/^[\w.-]+@[\w.-]+\.\w+$/.test(text)) return 'email';
  if (/^\d{10,}$/.test(text.replace(/\D/g, ''))) return 'phone';
  if (/^#[0-9a-f]{3,8}$/i.test(text)) return 'color';
  if (/^\{[\s\S]*\}$/.test(text) || /^\[[\s\S]*\]$/.test(text)) return 'json';
  if (text.includes('\n') && text.length > 200) return 'code';
  return 'text';
}

// Auto-clear old clips (if enabled)
chrome.alarms.create('autoClear', { periodInMinutes: 60 * 24 }); // Daily

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'autoClear') {
    const { history = [], settings = {} } = await chrome.storage.local.get(['history', 'settings']);
    
    if (!settings.autoClear) return;
    
    const cutoff = Date.now() - (settings.autoClearDays * 24 * 60 * 60 * 1000);
    const filtered = history.filter(h => h.pinned || h.createdAt > cutoff);
    
    await chrome.storage.local.set({ history: filtered });
  }
});
