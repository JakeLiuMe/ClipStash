/**
 * ClipStash - Content Script
 * Monitors clipboard activity on pages
 */

(function() {
  'use strict';

  // Sensitive sites where clipboard capture is disabled for security
  const EXCLUDED_DOMAINS = [
    'accounts.google.com',
    'login.microsoftonline.com',
    'signin.aws.amazon.com',
    'vault.bitwarden.com',
    '1password.com',
    'lastpass.com',
    'dashlane.com',
    'keepersecurity.com',
    'bank', // Matches any URL containing 'bank'
    'banking',
    'chase.com',
    'wellsfargo.com',
    'bankofamerica.com',
    'paypal.com',
    'venmo.com',
    'stripe.com/login',
    'github.com/settings/tokens',
    'console.aws.amazon.com',
    'cloud.google.com/console'
  ];

  // Check if current site is excluded
  function isExcludedSite() {
    const hostname = window.location.hostname.toLowerCase();
    const href = window.location.href.toLowerCase();
    return EXCLUDED_DOMAINS.some(domain => 
      hostname.includes(domain) || href.includes(domain)
    );
  }

  // Skip clipboard capture on sensitive sites
  if (isExcludedSite()) {
    console.log('[ClipStash] Clipboard capture disabled on sensitive site');
    return;
  }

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
