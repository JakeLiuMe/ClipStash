/**
 * ClipStash - Popup Script
 * Handles UI for clipboard history management
 */

document.addEventListener('DOMContentLoaded', async () => {
  const elements = {
    clipsList: document.getElementById('clipsList'),
    searchInput: document.getElementById('searchInput'),
    clearBtn: document.getElementById('clearBtn'),
    settingsBtn: document.getElementById('settingsBtn'),
    clipCount: document.getElementById('clipCount')
  };

  let allClips = [];

  // Load and render clips
  await loadClips();

  // Search functionality
  elements.searchInput.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase();
    const filtered = allClips.filter(clip => 
      clip.text.toLowerCase().includes(query) ||
      clip.type.includes(query)
    );
    renderClips(filtered);
  });

  // Clear all
  elements.clearBtn.addEventListener('click', async () => {
    if (confirm('Clear all clipboard history? Pinned items will also be removed.')) {
      await chrome.runtime.sendMessage({ action: 'clearHistory' });
      await loadClips();
      showToast('History cleared');
    }
  });

  // Settings (placeholder for future)
  elements.settingsBtn.addEventListener('click', () => {
    showToast('Settings coming in Pro version!');
  });

  async function loadClips() {
    allClips = await chrome.runtime.sendMessage({ action: 'getHistory' });
    renderClips(allClips);
    elements.clipCount.textContent = `${allClips.length} clips`;
  }

  function renderClips(clips) {
    if (!clips || clips.length === 0) {
      elements.clipsList.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📋</div>
          <div>No clips yet</div>
          <div style="font-size: 12px; margin-top: 8px;">Copy something to get started!</div>
        </div>
      `;
      return;
    }

    // Sort: pinned first, then by date
    const sorted = [...clips].sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return b.createdAt - a.createdAt;
    });

    elements.clipsList.innerHTML = sorted.map(clip => `
      <div class="clip-item ${clip.pinned ? 'pinned' : ''}" data-id="${clip.id}">
        <div class="clip-header">
          <span class="clip-type ${clip.type}">${clip.type}</span>
          <span class="clip-time">${formatTime(clip.createdAt)}</span>
        </div>
        <div class="clip-text">${escapeHtml(clip.preview || clip.text.substring(0, 100))}</div>
        <div class="clip-actions">
          <button class="pin-btn ${clip.pinned ? 'pinned' : ''}" data-action="pin" title="Pin">📌</button>
          <button data-action="delete" title="Delete">🗑️</button>
        </div>
      </div>
    `).join('');

    // Add event listeners
    elements.clipsList.querySelectorAll('.clip-item').forEach(item => {
      const clipId = item.dataset.id;
      const clip = clips.find(c => c.id === clipId);

      // Click to copy
      item.addEventListener('click', async (e) => {
        if (e.target.closest('.clip-actions')) return;
        
        await chrome.runtime.sendMessage({ action: 'copyClip', text: clip.text });
        showToast('Copied! ✓');
      });

      // Pin button
      item.querySelector('[data-action="pin"]').addEventListener('click', async (e) => {
        e.stopPropagation();
        await chrome.runtime.sendMessage({ action: 'pinClip', id: clipId });
        await loadClips();
      });

      // Delete button
      item.querySelector('[data-action="delete"]').addEventListener('click', async (e) => {
        e.stopPropagation();
        await chrome.runtime.sendMessage({ action: 'deleteClip', id: clipId });
        await loadClips();
        showToast('Deleted');
      });
    });
  }

  function formatTime(timestamp) {
    const diff = Date.now() - timestamp;
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return new Date(timestamp).toLocaleDateString();
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function showToast(message) {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.2s';
      setTimeout(() => toast.remove(), 200);
    }, 1500);
  }

  // Auto-refresh every 2 seconds when popup is open
  setInterval(loadClips, 2000);
});
