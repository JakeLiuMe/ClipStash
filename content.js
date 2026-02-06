/**
 * ClipStash - Content Script
 * Monitors clipboard activity on pages
 */

(function() {
  'use strict';

  // Listen for copy events
  document.addEventListener('copy', async (e) => {
    // Small delay to let the clipboard populate
    setTimeout(async () => {
      try {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          chrome.runtime.sendMessage({ 
            action: 'addClip', 
            text: text 
          }).catch(() => {
            // Extension context may be invalidated
          });
        }
      } catch (err) {
        // Clipboard read may fail due to permissions
        // Fall back to selection
        const selection = window.getSelection()?.toString();
        if (selection && selection.trim()) {
          chrome.runtime.sendMessage({ 
            action: 'addClip', 
            text: selection 
          }).catch(() => {});
        }
      }
    }, 50);
  });

  // Listen for cut events too
  document.addEventListener('cut', async (e) => {
    setTimeout(async () => {
      try {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          chrome.runtime.sendMessage({ 
            action: 'addClip', 
            text: text 
          }).catch(() => {});
        }
      } catch (err) {
        const selection = window.getSelection()?.toString();
        if (selection && selection.trim()) {
          chrome.runtime.sendMessage({ 
            action: 'addClip', 
            text: selection 
          }).catch(() => {});
        }
      }
    }, 50);
  });

})();
