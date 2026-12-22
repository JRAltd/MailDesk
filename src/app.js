'use strict';

// --- DOM Elements ---
const railExpanded = document.getElementById('rail-expanded');
const railCollapsed = document.getElementById('rail-collapsed');
const collapsedDot = document.getElementById('collapsed-unread-dot');
const accountListEl = document.getElementById('account-list');
const addAccountBtn = document.getElementById('add-account-btn');
const railSettingsBtn = document.getElementById('rail-settings-btn');
const railCollapseBtn = document.getElementById('rail-collapse-btn');
const railExpandBtn = document.getElementById('rail-expand-btn');

const activeAccountChip = document.getElementById('active-account-chip');
const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');
const searchClearBtn = document.getElementById('search-clear-btn');
const refreshBtn = document.getElementById('refresh-btn');
const topThemesBtn = document.getElementById('top-themes-btn');
const topSettingsBtn = document.getElementById('top-settings-btn');

const setupView = document.getElementById('setup-view');
const importJsonBtn = document.getElementById('import-json-btn');
const setupClientIdInput = document.getElementById('setup-client-id');
const setupClientSecretInput = document.getElementById('setup-client-secret');
const setupErrorEl = document.getElementById('setup-error');
const saveSetupBtn = document.getElementById('save-setup-btn');

const signinView = document.getElementById('signin-view');
const signinAccountBadge = document.getElementById('signin-account-badge');
const signinHeading = document.getElementById('signin-heading');
const googleSigninBtn = document.getElementById('google-signin-btn');
const signinWaiting = document.getElementById('signin-waiting');
const signinCancelBtn = document.getElementById('signin-cancel-btn');
const signinErrorEl = document.getElementById('signin-error');
const reconfigureOauthLink = document.getElementById('reconfigure-oauth-link');

const mailView = document.getElementById('mail-view');
const composeBtn = document.getElementById('compose-btn');
const systemFoldersNav = document.getElementById('system-folders');
const customLabelsSection = document.getElementById('custom-labels-section');
const customLabelsList = document.getElementById('custom-labels-list');

const listPane = document.getElementById('list-pane');
const selectAllCb = document.getElementById('select-all-cb');
const bulkActionsEl = document.getElementById('bulk-actions');
const bulkArchiveBtn = document.getElementById('bulk-archive-btn');
const bulkDeleteBtn = document.getElementById('bulk-delete-btn');
const bulkReadBtn = document.getElementById('bulk-read-btn');
const bulkUnreadBtn = document.getElementById('bulk-unread-btn');
const listTitleEl = document.getElementById('list-title');
const listStatusEl = document.getElementById('list-status');
const categoryTabsEl = document.getElementById('category-tabs');
const threadListEl = document.getElementById('thread-list');
const loadMoreWrap = document.getElementById('load-more-wrap');
const loadMoreBtn = document.getElementById('load-more-btn');

const threadPane = document.getElementById('thread-pane');
const threadBackBtn = document.getElementById('thread-back-btn');
const threadArchiveBtn = document.getElementById('thread-archive-btn');
const threadDeleteBtn = document.getElementById('thread-delete-btn');
const threadUnreadBtn = document.getElementById('thread-unread-btn');
const threadStarBtn = document.getElementById('thread-star-btn');
const threadReplyTopBtn = document.getElementById('thread-reply-top-btn');
const threadContentEl = document.getElementById('thread-content');

const composeWindow = document.getElementById('compose-window');
const composeHeader = document.getElementById('compose-header');
const composeTitle = document.getElementById('compose-title');
const composeMinBtn = document.getElementById('compose-min-btn');
const composeCloseBtn = document.getElementById('compose-close-btn');
const composeTo = document.getElementById('compose-to');
const toggleCcBtn = document.getElementById('toggle-cc-btn');
const composeCcRow = document.getElementById('compose-cc-row');
const composeBccRow = document.getElementById('compose-bcc-row');
const composeCc = document.getElementById('compose-cc');
const composeBcc = document.getElementById('compose-bcc');
const composeSubject = document.getElementById('compose-subject');
const composeText = document.getElementById('compose-text');
const composeAttachmentsEl = document.getElementById('compose-attachments');
const composeSendBtn = document.getElementById('compose-send-btn');
const composeAttachBtn = document.getElementById('compose-attach-btn');
const composeDraftBtn = document.getElementById('compose-draft-btn');
const composeDiscardBtn = document.getElementById('compose-discard-btn');

const modalBackdrop = document.getElementById('modal-backdrop');
const accountModal = document.getElementById('account-modal');
const accountModalTitle = document.getElementById('account-modal-title');
const modalAccountName = document.getElementById('modal-account-name');
const modalColorGrid = document.getElementById('modal-color-grid');
const modalAccountDelete = document.getElementById('modal-account-delete');
const modalAccountCancel = document.getElementById('modal-account-cancel');
const modalAccountSave = document.getElementById('modal-account-save');

const settingsModal = document.getElementById('settings-modal');
const tabThemesBtn = document.getElementById('tab-themes-btn');
const tabGeneralBtn = document.getElementById('tab-general-btn');
const settingsTabThemes = document.getElementById('settings-tab-themes');
const settingsTabGeneral = document.getElementById('settings-tab-general');
const modeSegmented = document.getElementById('mode-segmented');
const themePresetGrid = document.getElementById('theme-preset-grid');
const accentColorGrid = document.getElementById('accent-color-grid');
const densitySegmented = document.getElementById('density-segmented');
const setCloseTray = document.getElementById('set-close-tray');
const setStartMin = document.getElementById('set-start-min');
const setNotifications = document.getElementById('set-notifications');
const setBadges = document.getElementById('set-badges');
const settingsOauthStatus = document.getElementById('settings-oauth-status');
const settingsEditOauthBtn = document.getElementById('settings-edit-oauth-btn');
const settingsDoneBtn = document.getElementById('settings-done-btn');

const THEME_PRESETS = [
  { id: 'gmail', name: 'Gmail Classic', light: { rail: '#e9eef6', bg: '#ffffff', accent: '#0b57d0' }, dark: { rail: '#14171d', bg: '#1b1e24', accent: '#60a5fa' } },
  { id: 'midnight', name: 'Midnight Slate', light: { rail: '#dfe8f6', bg: '#f9fbff', accent: '#1d4ed8' }, dark: { rail: '#0c1322', bg: '#111827', accent: '#38bdf8' } },
  { id: 'ocean', name: 'Ocean Breeze', light: { rail: '#dfeff2', bg: '#ffffff', accent: '#0e7490' }, dark: { rail: '#091a20', bg: '#0d2128', accent: '#22d3ee' } },
  { id: 'forest', name: 'Forest Pine', light: { rail: '#e1efe6', bg: '#ffffff', accent: '#15803d' }, dark: { rail: '#0c1911', bg: '#112117', accent: '#4ade80' } },
  { id: 'sunset', name: 'Sunset Coral', light: { rail: '#f8e8de', bg: '#ffffff', accent: '#ea580c' }, dark: { rail: '#1d1314', bg: '#241819', accent: '#fb923c' } },
  { id: 'amethyst', name: 'Royal Amethyst', light: { rail: '#eae4fc', bg: '#ffffff', accent: '#7c3aed' }, dark: { rail: '#151022', bg: '#1b152b', accent: '#a78bfa' } },
  { id: 'nord', name: 'Nordic Frost', light: { rail: '#e0e5ee', bg: '#f8fafc', accent: '#5e81ac' }, dark: { rail: '#272d38', bg: '#2e3440', accent: '#88c0d0' } },
  { id: 'contrast', name: 'High Contrast', light: { rail: '#e4e4e7', bg: '#ffffff', accent: '#0044cc' }, dark: { rail: '#050505', bg: '#0a0a0a', accent: '#60a5fa' } },
];

const ACCENT_OPTIONS = [
  { hex: '#2563EB', hover: '#1D4ED8', name: 'Cobalt' },
  { hex: '#DC2626', hover: '#B91C1C', name: 'Crimson' },
  { hex: '#059669', hover: '#047857', name: 'Emerald' },
  { hex: '#7C3AED', hover: '#6D28D9', name: 'Violet' },
  { hex: '#EA580C', hover: '#C2410C', name: 'Coral' },
  { hex: '#0891B2', hover: '#0E7490', name: 'Cyan' },
  { hex: '#DB2777', hover: '#BE185D', name: 'Rose' },
  { hex: '#D97706', hover: '#B45309', name: 'Amber' },
];

const toastEl = document.getElementById('toast');
const badgeCanvas = document.getElementById('badge-canvas');

// --- App Runtime State ---
let appState = null;
let forceSetupMode = false;
let currentAccountId = '';
let currentLabel = 'INBOX';
let currentLabelName = 'Inbox';
let currentCategory = 'CATEGORY_PERSONAL';
let currentQuery = '';
let threads = [];
let nextPageToken = '';
let selectedThreadIds = new Set();
let activeThread = null;
let isLoadingThreads = false;
let lastBadgeKey = null;
let toastTimer = null;

// Compose state
let composeContext = { threadId: '', inReplyTo: '', references: '' };
let composeAttachments = [];

// Modal state
let editingAccountId = null;
let selectedColor = '#2563EB';

// --- Helpers ---
function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 3200);
}

function getInitials(name, email) {
  const src = (name || email || 'M').trim();
  const words = src.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

function formatDateShort(ts) {
  const d = new Date(ts);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  if (d.getFullYear() === now.getFullYear()) {
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateFull(ts) {
  return new Date(ts).toLocaleString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function linkifyText(text) {
  const escaped = escapeHtml(text);
  return escaped.replace(
    /(https?:\/\/[^\s<]+)/gi,
    '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>'
  );
}

function getActiveAccount() {
  if (!appState) return null;
  return appState.accounts.find((a) => a.id === appState.activeAccountId) || appState.accounts[0] || null;
}

// --- Windows Taskbar Unread Badge Canvas ---
function updateTaskbarOverlayBadge(totalUnread, showUnreadBadge) {
  const key = showUnreadBadge ? String(totalUnread) : 'off';
  if (key === lastBadgeKey) return;
  lastBadgeKey = key;

  if (!showUnreadBadge || totalUnread <= 0) {
    window.maildesk.sendOverlayBadge(null, '');
    return;
  }

  const ctx = badgeCanvas.getContext('2d');
  ctx.clearRect(0, 0, 32, 32);

  ctx.beginPath();
  ctx.arc(16, 16, 15.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(16, 16, 13.5, 0, Math.PI * 2);
  ctx.fillStyle = '#dc2626';
  ctx.fill();

  const text = totalUnread > 99 ? '99+' : String(totalUnread);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = text.length >= 3 ? 11 : text.length === 2 ? 14 : 16;
  ctx.font = `700 ${fontSize}px "Segoe UI", Arial, sans-serif`;
  ctx.fillText(text, 16, 16.5);

  window.maildesk.sendOverlayBadge(
    badgeCanvas.toDataURL('image/png'),
    `${totalUnread} unread ${totalUnread === 1 ? 'conversation' : 'conversations'}`
  );
}

function applyAppearance(state) {
  const isDark = state.effectiveTheme === 'dark';
  const styleId = state.settings?.themeStyle || 'gmail';
  const density = state.settings?.density || 'comfortable';
  const customAccent = state.settings?.accentColor || '';

  // Remove old style-* and density-* classes cleanly
  const toRemove = Array.from(document.body.classList).filter(
    (c) => c.startsWith('style-') || c.startsWith('density-')
  );
  if (toRemove.length) document.body.classList.remove(...toRemove);

  document.body.classList.toggle('theme-dark', isDark);
  if (styleId && styleId !== 'gmail') {
    document.body.classList.add(`style-${styleId}`);
  }
  document.body.classList.add(`density-${density}`);

  // Optional custom accent override
  if (customAccent) {
    const match = ACCENT_OPTIONS.find((a) => a.hex.toLowerCase() === customAccent.toLowerCase());
    document.body.style.setProperty('--accent', customAccent);
    document.body.style.setProperty('--accent-hover', match ? match.hover : customAccent);
    document.body.style.setProperty('--compose-bg', customAccent);
    document.body.style.setProperty('--compose-fg', '#ffffff');
    document.body.style.setProperty('--compose-hover', match ? match.hover : customAccent);
  } else {
    document.body.style.removeProperty('--accent');
    document.body.style.removeProperty('--accent-hover');
    document.body.style.removeProperty('--compose-bg');
    document.body.style.removeProperty('--compose-fg');
    document.body.style.removeProperty('--compose-hover');
  }

  // Keep Theme Picker UI in sync if modal is open
  if (!settingsModal.classList.contains('hidden')) {
    renderThemeControls(state);
  }
}

function renderThemeControls(state) {
  const s = state.settings || {};
  const mode = s.theme || 'system';
  const styleId = s.themeStyle || 'gmail';
  const accent = s.accentColor || '';
  const density = s.density || 'comfortable';
  const previewDark = state.effectiveTheme === 'dark';

  modeSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });

  densitySegmented.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.density === density);
  });

  themePresetGrid.innerHTML = '';
  for (const preset of THEME_PRESETS) {
    const pal = previewDark ? preset.dark : preset.light;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `theme-card${preset.id === styleId ? ' selected' : ''}`;
    card.innerHTML = `
      <div class="theme-preview">
        <div class="theme-preview-rail" style="background:${pal.rail}">
          <span class="theme-preview-dot" style="background:${pal.accent}"></span>
          <span class="theme-preview-dot" style="background:${pal.accent};opacity:0.45"></span>
        </div>
        <div class="theme-preview-main" style="background:${pal.bg}">
          <div class="theme-preview-pill" style="background:${pal.accent}"></div>
          <div class="theme-preview-line" style="background:${pal.accent}"></div>
          <div class="theme-preview-line" style="background:${pal.accent};width:65%"></div>
        </div>
      </div>
      <span class="theme-card-name">${escapeHtml(preset.name)}</span>
    `;
    card.addEventListener('click', () => {
      window.maildesk.updateSettings({ themeStyle: preset.id });
    });
    themePresetGrid.appendChild(card);
  }

  accentColorGrid.innerHTML = '';
  const defaultBtn = document.createElement('button');
  defaultBtn.type = 'button';
  defaultBtn.className = `accent-chip${!accent ? ' selected' : ''}`;
  defaultBtn.textContent = 'Default';
  defaultBtn.addEventListener('click', () => {
    window.maildesk.updateSettings({ accentColor: '' });
  });
  accentColorGrid.appendChild(defaultBtn);

  for (const opt of ACCENT_OPTIONS) {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = `accent-dot${accent.toLowerCase() === opt.hex.toLowerCase() ? ' selected' : ''}`;
    dot.style.backgroundColor = opt.hex;
    dot.title = opt.name;
    dot.addEventListener('click', () => {
      window.maildesk.updateSettings({ accentColor: opt.hex });
    });
    accentColorGrid.appendChild(dot);
  }
}

// --- Render Shell & Rail ---
function renderShell(state) {
  const prevAccountId = currentAccountId;
  const prevSignedIn = getActiveAccount()?.signedIn;
  appState = state;

  applyAppearance(state);

  const collapsed = Boolean(state.settings?.sidebarCollapsed);
  railExpanded.classList.toggle('hidden', collapsed);
  railCollapsed.classList.toggle('hidden', !collapsed);
  collapsedDot.classList.toggle('hidden', !(state.totalUnread > 0 && state.settings?.showUnreadBadge));

  // Render account icons
  accountListEl.innerHTML = '';
  state.accounts.forEach((acc, idx) => {
    const item = document.createElement('div');
    item.className = `account-item${acc.id === state.activeAccountId ? ' active' : ''}`;

    const indicator = document.createElement('span');
    indicator.className = 'account-indicator';
    item.appendChild(indicator);

    const btn = document.createElement('button');
    btn.className = 'account-btn';
    btn.style.backgroundColor = acc.color || '#2563EB';
    const shortcut = idx < 9 ? ` (Ctrl+${idx + 1})` : '';
    btn.title = `${acc.name}${shortcut}\n${acc.email || 'Not signed in'}${acc.unreadCount > 0 ? `\n${acc.unreadCount} unread` : ''}\nRight-click for options`;

    if (acc.avatarUrl) {
      const img = document.createElement('img');
      img.className = 'account-avatar';
      img.src = acc.avatarUrl;
      img.alt = acc.name;
      img.onerror = () => {
        img.remove();
        btn.textContent = getInitials(acc.name, acc.email);
      };
      btn.appendChild(img);
    } else {
      btn.textContent = getInitials(acc.name, acc.email);
    }

    if (acc.unreadCount > 0 && state.settings?.showUnreadBadge) {
      const badge = document.createElement('span');
      badge.className = 'account-badge';
      badge.textContent = acc.unreadCount > 99 ? '99+' : String(acc.unreadCount);
      btn.appendChild(badge);
    }

    btn.addEventListener('click', () => window.maildesk.switchAccount(acc.id));
    btn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      window.maildesk.showAccountContextMenu(acc.id);
    });

    item.appendChild(btn);
    accountListEl.appendChild(item);
  });

  updateTaskbarOverlayBadge(state.totalUnread || 0, Boolean(state.settings?.showUnreadBadge));

  const activeAcc = getActiveAccount();
  currentAccountId = activeAcc ? activeAcc.id : '';
  activeAccountChip.textContent = activeAcc ? (activeAcc.email || activeAcc.name) : '';

  // Determine which primary view to show
  if (!state.oauthConfigured || forceSetupMode) {
    setupView.classList.remove('hidden');
    signinView.classList.add('hidden');
    mailView.classList.add('hidden');
    if (state.oauthClientId && !setupClientIdInput.value) {
      setupClientIdInput.value = state.oauthClientId;
    }
    return;
  }

  setupView.classList.add('hidden');

  if (!activeAcc || !activeAcc.signedIn) {
    signinView.classList.remove('hidden');
    mailView.classList.add('hidden');
    signinAccountBadge.style.backgroundColor = activeAcc?.color || '#2563EB';
    signinAccountBadge.textContent = getInitials(activeAcc?.name, activeAcc?.email);
    signinHeading.textContent = `Sign in to ${activeAcc?.name || 'Gmail'}`;
    return;
  }

  signinView.classList.add('hidden');
  mailView.classList.remove('hidden');

  // If account switched or just finished signing in, load labels & inbox!
  if (prevAccountId !== currentAccountId || !prevSignedIn) {
    activeThread = null;
    currentLabel = 'INBOX';
    currentLabelName = 'Inbox';
    currentCategory = 'CATEGORY_PERSONAL';
    currentQuery = '';
    searchInput.value = '';
    searchClearBtn.classList.add('hidden');
    highlightActiveFolder();
    highlightActiveCategory();
    showListPane();
    loadLabelsAndThreads();
  }
}

// --- Labels & Threads ---
function highlightActiveFolder() {
  for (const el of document.querySelectorAll('.folder-item')) {
    el.classList.toggle('active', !currentQuery && el.dataset.label === currentLabel);
  }
  categoryTabsEl.classList.toggle('hidden', Boolean(currentQuery) || currentLabel !== 'INBOX');
  listTitleEl.textContent = currentQuery ? `Search: "${currentQuery}"` : currentLabelName;
}

function highlightActiveCategory() {
  for (const el of categoryTabsEl.querySelectorAll('.cat-tab')) {
    el.classList.toggle('active', el.dataset.category === currentCategory);
  }
}

async function loadLabels() {
  if (!currentAccountId) return;
  try {
    const res = await window.maildesk.listLabels(currentAccountId);
    const sys = res?.system || {};

    const setCount = (id, val) => {
      const el = document.getElementById(`count-${id}`);
      if (el) el.textContent = val > 0 ? String(val) : '';
    };
    setCount('INBOX', sys.INBOX?.threadsUnread ?? sys.INBOX?.messagesUnread ?? 0);
    setCount('DRAFT', sys.DRAFT?.messagesTotal ?? 0);
    setCount('SPAM', sys.SPAM?.threadsUnread ?? 0);
    setCount('STARRED', sys.STARRED?.threadsUnread ?? 0);

    const custom = res?.custom || [];
    customLabelsList.innerHTML = '';
    if (custom.length > 0) {
      customLabelsSection.classList.remove('hidden');
      for (const lbl of custom) {
        const btn = document.createElement('button');
        btn.className = `folder-item${!currentQuery && currentLabel === lbl.id ? ' active' : ''}`;
        btn.dataset.label = lbl.id;
        btn.innerHTML = `
          <span class="label-dot" style="background:${escapeHtml(lbl.color || '#64748b')}"></span>
          <span class="folder-name">${escapeHtml(lbl.name)}</span>
          <span class="folder-count">${lbl.threadsUnread > 0 ? lbl.threadsUnread : ''}</span>
        `;
        btn.addEventListener('click', () => {
          currentLabel = lbl.id;
          currentLabelName = lbl.name;
          currentQuery = '';
          searchInput.value = '';
          searchClearBtn.classList.add('hidden');
          highlightActiveFolder();
          showListPane();
          loadThreads(false);
        });
        customLabelsList.appendChild(btn);
      }
    } else {
      customLabelsSection.classList.add('hidden');
    }
  } catch (err) {
    console.error('Failed to load labels:', err);
  }
}

async function loadThreads(append = false, quiet = false) {
  if (!currentAccountId || isLoadingThreads) return;
  isLoadingThreads = true;
  if (!append && !quiet) {
    selectedThreadIds.clear();
    updateBulkBar();
    threadListEl.innerHTML = `<div class="empty-state"><div class="spinner"></div><div>Loading conversations...</div></div>`;
  }
  listStatusEl.textContent = 'Syncing...';

  try {
    const res = await window.maildesk.listThreads(currentAccountId, {
      labelId: currentLabel,
      category: currentLabel === 'INBOX' && !currentQuery ? currentCategory : '',
      query: currentQuery,
      pageToken: append ? nextPageToken : '',
      maxResults: 30,
    });

    threads = append ? [...threads, ...(res.threads || [])] : (res.threads || []);
    nextPageToken = res.nextPageToken || '';
    renderThreadList();
    listStatusEl.textContent = threads.length ? `${threads.length} loaded` : '';
  } catch (err) {
    listStatusEl.textContent = 'Sync error';
    if (!quiet) {
      threadListEl.innerHTML = `<div class="empty-state"><strong>Could not load mail</strong><div class="muted">${escapeHtml(err.message)}</div></div>`;
    }
  } finally {
    isLoadingThreads = false;
  }
}

async function loadLabelsAndThreads() {
  await Promise.all([loadLabels(), loadThreads(false)]);
}

function updateBulkBar() {
  const count = selectedThreadIds.size;
  bulkActionsEl.classList.toggle('hidden', count === 0);
  listTitleEl.classList.toggle('hidden', count > 0);
  selectAllCb.checked = count > 0 && count === threads.length;
}

function renderThreadList() {
  threadListEl.innerHTML = '';
  loadMoreWrap.classList.toggle('hidden', !nextPageToken);

  if (threads.length === 0) {
    threadListEl.innerHTML = `
      <div class="empty-state">
        <div style="font-size:32px;">&#128236;</div>
        <strong>No conversations here</strong>
        <div class="muted">${currentQuery ? 'Try a different search query.' : `Your ${escapeHtml(currentLabelName)} is empty.`}</div>
      </div>
    `;
    return;
  }

  for (const t of threads) {
    const row = document.createElement('div');
    const isSel = selectedThreadIds.has(t.id);
    row.className = `thread-row${t.isUnread ? ' unread' : ''}${isSel ? ' selected' : ''}`;

    const cbWrap = document.createElement('label');
    cbWrap.className = 'checkbox-wrap';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = isSel;
    cb.addEventListener('click', (e) => e.stopPropagation());
    cb.addEventListener('change', () => {
      if (cb.checked) selectedThreadIds.add(t.id);
      else selectedThreadIds.delete(t.id);
      row.classList.toggle('selected', cb.checked);
      updateBulkBar();
    });
    cbWrap.appendChild(cb);
    row.appendChild(cbWrap);

    const starBtn = document.createElement('button');
    starBtn.className = `star-btn${t.isStarred ? ' starred' : ''}`;
    starBtn.innerHTML = t.isStarred ? '&#9733;' : '&#9734;';
    starBtn.title = t.isStarred ? 'Unstar' : 'Star';
    starBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const nextStar = !t.isStarred;
      t.isStarred = nextStar;
      starBtn.className = `star-btn${nextStar ? ' starred' : ''}`;
      starBtn.innerHTML = nextStar ? '&#9733;' : '&#9734;';
      await window.maildesk.modifyThread(currentAccountId, t.id, {
        addLabelIds: nextStar ? ['STARRED'] : [],
        removeLabelIds: nextStar ? [] : ['STARRED'],
      });
    });
    row.appendChild(starBtn);

    const senderEl = document.createElement('div');
    senderEl.className = 'thread-sender';
    senderEl.innerHTML = `${escapeHtml(t.fromName)}${t.messageCount > 1 ? `<span class="msg-count">${t.messageCount}</span>` : ''}`;
    row.appendChild(senderEl);

    const bodyCol = document.createElement('div');
    bodyCol.className = 'thread-body-col';
    bodyCol.innerHTML = `
      <span class="thread-subject">${escapeHtml(t.subject)}</span>
      <span class="thread-snippet">&mdash; ${escapeHtml(t.snippet)}</span>
    `;
    row.appendChild(bodyCol);

    const meta = document.createElement('div');
    meta.className = 'thread-meta';
    if (t.hasAttachment) {
      const att = document.createElement('span');
      att.title = 'Has attachment';
      att.innerHTML = '&#128206;';
      meta.appendChild(att);
    }

    const hoverActions = document.createElement('div');
    hoverActions.className = 'row-hover-actions';

    const archBtn = document.createElement('button');
    archBtn.className = 'row-action-btn';
    archBtn.textContent = 'Archive';
    archBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      archiveThreads([t.id]);
    });

    const delBtn = document.createElement('button');
    delBtn.className = 'row-action-btn';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      trashThreads([t.id]);
    });

    const readBtn = document.createElement('button');
    readBtn.className = 'row-action-btn';
    readBtn.textContent = t.isUnread ? 'Mark Read' : 'Unread';
    readBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleReadThreads([t.id], !t.isUnread);
    });

    hoverActions.append(archBtn, delBtn, readBtn);
    meta.appendChild(hoverActions);

    const dateEl = document.createElement('span');
    dateEl.className = 'thread-date';
    dateEl.textContent = formatDateShort(t.internalDate);
    meta.appendChild(dateEl);

    row.appendChild(meta);
    row.addEventListener('click', () => openThread(t.id));
    threadListEl.appendChild(row);
  }
}

// --- Thread Actions ---
async function archiveThreads(ids) {
  threads = threads.filter((t) => !ids.includes(t.id));
  ids.forEach((id) => selectedThreadIds.delete(id));
  updateBulkBar();
  renderThreadList();
  showToast(ids.length > 1 ? `${ids.length} conversations archived` : 'Conversation archived');
  await Promise.all(
    ids.map((id) => window.maildesk.modifyThread(currentAccountId, id, { removeLabelIds: ['INBOX'] }))
  );
  loadLabels();
}

async function trashThreads(ids) {
  threads = threads.filter((t) => !ids.includes(t.id));
  ids.forEach((id) => selectedThreadIds.delete(id));
  updateBulkBar();
  renderThreadList();
  showToast(ids.length > 1 ? `${ids.length} conversations moved to Trash` : 'Conversation moved to Trash');
  await Promise.all(
    ids.map((id) =>
      currentLabel === 'TRASH'
        ? window.maildesk.deleteThreadPermanently(currentAccountId, id)
        : window.maildesk.trashThread(currentAccountId, id)
    )
  );
  loadLabels();
}

async function toggleReadThreads(ids, markUnread) {
  for (const t of threads) {
    if (ids.includes(t.id)) t.isUnread = markUnread;
  }
  ids.forEach((id) => selectedThreadIds.delete(id));
  updateBulkBar();
  renderThreadList();
  await Promise.all(
    ids.map((id) =>
      window.maildesk.modifyThread(currentAccountId, id, {
        addLabelIds: markUnread ? ['UNREAD'] : [],
        removeLabelIds: markUnread ? [] : ['UNREAD'],
      })
    )
  );
  loadLabels();
}

// --- Thread Reader ---
function showListPane() {
  activeThread = null;
  threadPane.classList.add('hidden');
  listPane.classList.remove('hidden');
}

async function openThread(threadId) {
  listPane.classList.add('hidden');
  threadPane.classList.remove('hidden');
  threadContentEl.innerHTML = `<div class="empty-state"><div class="spinner"></div><div>Loading conversation...</div></div>`;

  try {
    const thread = await window.maildesk.getThread(currentAccountId, threadId);
    activeThread = thread;
    threadStarBtn.textContent = thread.isStarred ? 'Unstar' : 'Star';
    renderThreadView(thread);

    // Mark as read automatically when opening an unread thread
    if (thread.isUnread) {
      const listItem = threads.find((t) => t.id === threadId);
      if (listItem) listItem.isUnread = false;
      renderThreadList();
      window.maildesk.modifyThread(currentAccountId, threadId, { removeLabelIds: ['UNREAD'] }).then(loadLabels);
    }
  } catch (err) {
    threadContentEl.innerHTML = `<div class="empty-state"><strong>Failed to load conversation</strong><div class="muted">${escapeHtml(err.message)}</div></div>`;
  }
}

function buildSafeIframeDoc(rawHtml) {
  // Inject <base target="_blank"> so clicking any link opens safely in Windows default browser via setWindowOpenHandler
  const baseTag = '<base target="_blank" />';
  const styleReset = `<style>
    body { margin: 0; padding: 14px; font-family: "Segoe UI", Arial, sans-serif; font-size: 14px; line-height: 1.5; color: #1f1f1f; background: #ffffff; word-wrap: break-word; overflow-x: auto; }
    img { max-width: 100%; height: auto; }
    a { color: #0b57d0; }
  </style>`;
  if (/<head[^>]*>/i.test(rawHtml)) {
    return rawHtml.replace(/<head[^>]*>/i, (m) => `${m}${baseTag}${styleReset}`);
  }
  return `<!DOCTYPE html><html><head><meta charset="UTF-8">${baseTag}${styleReset}</head><body>${rawHtml}</body></html>`;
}

function renderThreadView(thread) {
  threadContentEl.innerHTML = '';

  const headerBlock = document.createElement('div');
  headerBlock.className = 'thread-header-block';
  headerBlock.innerHTML = `<h2>${escapeHtml(thread.subject)}</h2>`;
  threadContentEl.appendChild(headerBlock);

  const totalMsgs = thread.messages.length;
  thread.messages.forEach((msg, index) => {
    const isLatest = index === totalMsgs - 1;
    const card = document.createElement('article');
    card.className = `msg-card${isLatest ? '' : ' collapsed'}`;

    const hdr = document.createElement('div');
    hdr.className = 'msg-header';
    hdr.innerHTML = `
      <div class="msg-avatar">${escapeHtml(getInitials(msg.fromName, msg.fromEmail))}</div>
      <div class="msg-sender-info">
        <div class="msg-sender-line">
          <span class="msg-sender-name">${escapeHtml(msg.fromName)}</span>
          <span class="msg-sender-email">&lt;${escapeHtml(msg.fromEmail)}&gt;</span>
        </div>
        <div class="msg-to-line">to ${escapeHtml(msg.toRaw || 'me')}${msg.ccRaw ? ` &middot; cc ${escapeHtml(msg.ccRaw)}` : ''}</div>
      </div>
      <div class="msg-time">${escapeHtml(formatDateFull(msg.internalDate))}</div>
    `;
    hdr.addEventListener('click', () => card.classList.toggle('collapsed'));
    card.appendChild(hdr);

    const bodyWrap = document.createElement('div');
    bodyWrap.className = 'msg-body-container';

    if (msg.html) {
      const iframe = document.createElement('iframe');
      iframe.className = 'email-iframe';
      iframe.setAttribute('sandbox', 'allow-popups allow-popups-to-escape-sandbox');
      iframe.srcdoc = buildSafeIframeDoc(msg.html);
      // Auto-size iframe height smoothly via resize/load fallback
      iframe.style.height = '420px';
      iframe.addEventListener('load', () => {
        try {
          const h = iframe.contentDocument?.documentElement?.scrollHeight;
          if (h && h > 100) iframe.style.height = `${Math.min(h + 24, 1800)}px`;
        } catch (_) {
          // Sandboxed opaque origin — keep clean scrollable height
        }
      });
      bodyWrap.appendChild(iframe);
    } else {
      const pre = document.createElement('div');
      pre.className = 'email-plaintext';
      pre.innerHTML = linkifyText(msg.text || msg.snippet || '(Empty message)');
      bodyWrap.appendChild(pre);
    }

    if (msg.attachments && msg.attachments.length > 0) {
      const attBar = document.createElement('div');
      attBar.className = 'attachments-bar';
      for (const att of msg.attachments) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'att-chip';
        chip.innerHTML = `<span>&#128206;</span><span>${escapeHtml(att.filename)}</span><span class="muted-xs">(${formatBytes(att.size)})</span>`;
        chip.addEventListener('click', async () => {
          try {
            showToast(`Downloading ${att.filename}...`);
            const res = await window.maildesk.saveAttachment(currentAccountId, msg.id, att.attachmentId, att.filename);
            if (!res.canceled) showToast(`Saved ${att.filename}`);
          } catch (err) {
            showToast(`Download failed: ${err.message}`);
          }
        });
        attBar.appendChild(chip);
      }
      bodyWrap.appendChild(attBar);
    }

    card.appendChild(bodyWrap);
    threadContentEl.appendChild(card);
  });

  // Reply / Reply All / Forward actions at bottom of thread
  const lastMsg = thread.messages[thread.messages.length - 1];
  if (lastMsg) {
    const actions = document.createElement('div');
    actions.className = 'thread-reply-actions';

    const replyBtn = document.createElement('button');
    replyBtn.className = 'btn btn-secondary';
    replyBtn.textContent = 'Reply';
    replyBtn.addEventListener('click', () => openReplyCompose(lastMsg, false));

    const replyAllBtn = document.createElement('button');
    replyAllBtn.className = 'btn btn-secondary';
    replyAllBtn.textContent = 'Reply All';
    replyAllBtn.addEventListener('click', () => openReplyCompose(lastMsg, true));

    const fwdBtn = document.createElement('button');
    fwdBtn.className = 'btn btn-secondary';
    fwdBtn.textContent = 'Forward';
    fwdBtn.addEventListener('click', () => openForwardCompose(lastMsg));

    actions.append(replyBtn, replyAllBtn, fwdBtn);
    threadContentEl.appendChild(actions);
  }
}

// --- Compose & Reply ---
function openCompose({ title = 'New Message', to = '', cc = '', subject = '', body = '', threadId = '', inReplyTo = '', references = '' } = {}) {
  composeTitle.textContent = title;
  composeTo.value = to;
  composeCc.value = cc;
  composeBcc.value = '';
  composeSubject.value = subject;
  composeText.value = body;
  composeContext = { threadId, inReplyTo, references };
  composeAttachments = [];
  renderComposeAttachments();

  composeCcRow.classList.toggle('hidden', !cc);
  composeBccRow.classList.add('hidden');
  composeWindow.classList.remove('hidden', 'minimized');

  setTimeout(() => {
    if (!to) composeTo.focus();
    else composeText.focus();
  }, 20);
}

function openReplyCompose(msg, replyAll) {
  const myEmail = (getActiveAccount()?.email || '').toLowerCase();
  const subject = /^re:/i.test(msg.subject) ? msg.subject : `Re: ${msg.subject}`;
  let cc = '';
  if (replyAll) {
    const others = `${msg.toRaw || ''}, ${msg.ccRaw || ''}`
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !s.toLowerCase().includes(myEmail) && !s.toLowerCase().includes(msg.fromEmail.toLowerCase()));
    cc = others.join(', ');
  }
  const refs = [msg.referencesHeader, msg.messageIdHeader].filter(Boolean).join(' ').trim();
  openCompose({
    title: replyAll ? 'Reply All' : 'Reply',
    to: msg.fromEmail || msg.fromRaw,
    cc,
    subject,
    body: `\n\n--- On ${formatDateFull(msg.internalDate)}, ${msg.fromName} wrote: ---\n${(msg.text || msg.snippet || '').slice(0, 1200)}`,
    threadId: msg.threadId,
    inReplyTo: msg.messageIdHeader,
    references: refs,
  });
  composeText.setSelectionRange(0, 0);
}

function openForwardCompose(msg) {
  const subject = /^fwd:/i.test(msg.subject) ? msg.subject : `Fwd: ${msg.subject}`;
  openCompose({
    title: 'Forward',
    to: '',
    subject,
    body: `\n\n---------- Forwarded message ---------\nFrom: ${msg.fromRaw}\nDate: ${formatDateFull(msg.internalDate)}\nSubject: ${msg.subject}\n\n${msg.text || msg.snippet || ''}`,
  });
}

function renderComposeAttachments() {
  composeAttachmentsEl.innerHTML = '';
  composeAttachmentsEl.classList.toggle('hidden', composeAttachments.length === 0);
  composeAttachments.forEach((att, idx) => {
    const pill = document.createElement('span');
    pill.className = 'compose-att-pill';
    pill.innerHTML = `<span>${escapeHtml(att.name)} (${formatBytes(att.size)})</span>`;
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.innerHTML = '&times;';
    rm.addEventListener('click', () => {
      composeAttachments.splice(idx, 1);
      renderComposeAttachments();
    });
    pill.appendChild(rm);
    composeAttachmentsEl.appendChild(pill);
  });
}

async function sendCurrentCompose() {
  const to = composeTo.value.trim();
  if (!to) {
    showToast('Please enter at least one recipient in the To field.');
    composeTo.focus();
    return;
  }

  composeSendBtn.disabled = true;
  composeSendBtn.textContent = 'Sending...';
  try {
    await window.maildesk.sendMessage(currentAccountId, {
      to,
      cc: composeCc.value.trim(),
      bcc: composeBcc.value.trim(),
      subject: composeSubject.value.trim(),
      bodyText: composeText.value,
      threadId: composeContext.threadId,
      inReplyTo: composeContext.inReplyTo,
      references: composeContext.references,
      attachmentPaths: composeAttachments.map((a) => a.path),
    });
    composeWindow.classList.add('hidden');
    showToast('Message sent!');
    if (activeThread && activeThread.id === composeContext.threadId) {
      openThread(activeThread.id);
    } else if (currentLabel === 'SENT') {
      loadThreads(false, true);
    }
  } catch (err) {
    showToast(`Send failed: ${err.message}`);
  } finally {
    composeSendBtn.disabled = false;
    composeSendBtn.textContent = 'Send';
  }
}

// --- Modals ---
function closeModals() {
  modalBackdrop.classList.add('hidden');
  accountModal.classList.add('hidden');
  settingsModal.classList.add('hidden');
}

function openAccountModal(accountId = null) {
  editingAccountId = accountId;
  const existing = accountId ? appState.accounts.find((a) => a.id === accountId) : null;
  accountModalTitle.textContent = existing ? 'Edit Account' : 'Add Gmail Account';
  modalAccountSave.textContent = existing ? 'Save Changes' : 'Add Account';
  modalAccountName.value = existing ? existing.name : '';

  const used = new Set(appState.accounts.map((a) => a.color));
  selectedColor = existing ? existing.color : appState.colors.find((c) => !used.has(c)) || appState.colors[0];

  modalColorGrid.innerHTML = '';
  for (const c of appState.colors) {
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = `color-swatch${c === selectedColor ? ' selected' : ''}`;
    sw.style.backgroundColor = c;
    sw.addEventListener('click', () => {
      selectedColor = c;
      modalColorGrid.querySelectorAll('.color-swatch').forEach((el) => el.classList.toggle('selected', el === sw));
    });
    modalColorGrid.appendChild(sw);
  }

  modalAccountDelete.classList.toggle('hidden', !(existing && appState.accounts.length > 1));
  settingsModal.classList.add('hidden');
  accountModal.classList.remove('hidden');
  modalBackdrop.classList.remove('hidden');
  setTimeout(() => { modalAccountName.focus(); modalAccountName.select(); }, 20);
}

function setSettingsTab(tab) {
  const showThemes = tab === 'themes';
  tabThemesBtn.classList.toggle('active', showThemes);
  tabGeneralBtn.classList.toggle('active', !showThemes);
  settingsTabThemes.classList.toggle('hidden', !showThemes);
  settingsTabGeneral.classList.toggle('hidden', showThemes);
}

function openSettingsModal(initialTab = 'general') {
  const s = appState.settings;
  setCloseTray.checked = Boolean(s.closeToTray);
  setStartMin.checked = Boolean(s.startMinimized);
  setNotifications.checked = Boolean(s.desktopNotifications);
  setBadges.checked = Boolean(s.showUnreadBadge);
  settingsOauthStatus.textContent = appState.oauthConfigured
    ? `Client ID: ${appState.oauthClientId.slice(0, 26)}...`
    : 'Not configured yet';

  renderThemeControls(appState);
  setSettingsTab(initialTab);

  accountModal.classList.add('hidden');
  settingsModal.classList.remove('hidden');
  modalBackdrop.classList.remove('hidden');
}

// --- Event Wiring ---
document.querySelectorAll('[data-external]').forEach((btn) => {
  btn.addEventListener('click', () => window.maildesk.openExternal(btn.dataset.external));
});

importJsonBtn.addEventListener('click', async () => {
  setupErrorEl.classList.add('hidden');
  try {
    const res = await window.maildesk.importCredentialsJson();
    if (!res.canceled) {
      forceSetupMode = false;
      showToast('Google OAuth credentials imported!');
      const next = await window.maildesk.getState();
      renderShell(next);
    }
  } catch (err) {
    setupErrorEl.textContent = err.message;
    setupErrorEl.classList.remove('hidden');
  }
});

saveSetupBtn.addEventListener('click', async () => {
  setupErrorEl.classList.add('hidden');
  const clientId = setupClientIdInput.value.trim();
  const clientSecret = setupClientSecretInput.value.trim();
  if (!clientId) {
    setupErrorEl.textContent = 'Please enter your Google OAuth Client ID (or import credentials.json).';
    setupErrorEl.classList.remove('hidden');
    return;
  }
  await window.maildesk.saveOAuthConfig({ clientId, clientSecret });
  forceSetupMode = false;
  showToast('Google OAuth credentials saved!');
  renderShell(await window.maildesk.getState());
});

async function triggerSignInFlow() {
  if (!currentAccountId) return;
  signinErrorEl.classList.add('hidden');
  googleSigninBtn.classList.add('hidden');
  signinWaiting.classList.remove('hidden');

  try {
    const updated = await window.maildesk.signInAccount(currentAccountId);
    renderShell(updated);
    showToast('Signed in to Gmail!');
  } catch (err) {
    signinErrorEl.textContent = err.message;
    signinErrorEl.classList.remove('hidden');
  } finally {
    signinWaiting.classList.add('hidden');
    googleSigninBtn.classList.remove('hidden');
  }
}

googleSigninBtn.addEventListener('click', triggerSignInFlow);
signinCancelBtn.addEventListener('click', () => window.maildesk.cancelSignIn());
reconfigureOauthLink.addEventListener('click', () => {
  forceSetupMode = true;
  renderShell(appState);
});

// Rail & Topbar controls
addAccountBtn.addEventListener('click', () => openAccountModal(null));
railSettingsBtn.addEventListener('click', () => openSettingsModal('general'));
topThemesBtn.addEventListener('click', () => openSettingsModal('themes'));
topSettingsBtn.addEventListener('click', () => openSettingsModal('general'));
railCollapseBtn.addEventListener('click', () => window.maildesk.toggleSidebar());
railExpandBtn.addEventListener('click', () => window.maildesk.toggleSidebar());
refreshBtn.addEventListener('click', () => {
  window.maildesk.refreshAllAccounts();
  if (getActiveAccount()?.signedIn) loadLabelsAndThreads();
});

// Search
searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  currentQuery = searchInput.value.trim();
  searchClearBtn.classList.toggle('hidden', !currentQuery);
  highlightActiveFolder();
  showListPane();
  loadThreads(false);
});
searchInput.addEventListener('input', () => {
  searchClearBtn.classList.toggle('hidden', !searchInput.value);
});
searchClearBtn.addEventListener('click', () => {
  searchInput.value = '';
  currentQuery = '';
  searchClearBtn.classList.add('hidden');
  highlightActiveFolder();
  showListPane();
  loadThreads(false);
});

// System Folders
systemFoldersNav.querySelectorAll('.folder-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    currentLabel = btn.dataset.label;
    currentLabelName = btn.querySelector('.folder-name').textContent;
    currentQuery = '';
    searchInput.value = '';
    searchClearBtn.classList.add('hidden');
    highlightActiveFolder();
    showListPane();
    loadThreads(false);
  });
});

// Category tabs
categoryTabsEl.querySelectorAll('.cat-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    currentCategory = tab.dataset.category;
    highlightActiveCategory();
    loadThreads(false);
  });
});

// Bulk selection & actions
selectAllCb.addEventListener('change', () => {
  selectedThreadIds.clear();
  if (selectAllCb.checked) threads.forEach((t) => selectedThreadIds.add(t.id));
  updateBulkBar();
  renderThreadList();
});
bulkArchiveBtn.addEventListener('click', () => archiveThreads(Array.from(selectedThreadIds)));
bulkDeleteBtn.addEventListener('click', () => trashThreads(Array.from(selectedThreadIds)));
bulkReadBtn.addEventListener('click', () => toggleReadThreads(Array.from(selectedThreadIds), false));
bulkUnreadBtn.addEventListener('click', () => toggleReadThreads(Array.from(selectedThreadIds), true));
loadMoreBtn.addEventListener('click', () => loadThreads(true));

// Thread reader toolbar
threadBackBtn.addEventListener('click', showListPane);
threadArchiveBtn.addEventListener('click', () => {
  if (!activeThread) return;
  const id = activeThread.id;
  showListPane();
  archiveThreads([id]);
});
threadDeleteBtn.addEventListener('click', () => {
  if (!activeThread) return;
  const id = activeThread.id;
  showListPane();
  trashThreads([id]);
});
threadUnreadBtn.addEventListener('click', () => {
  if (!activeThread) return;
  const id = activeThread.id;
  showListPane();
  toggleReadThreads([id], true);
});
threadStarBtn.addEventListener('click', async () => {
  if (!activeThread) return;
  const next = !activeThread.isStarred;
  activeThread.isStarred = next;
  threadStarBtn.textContent = next ? 'Unstar' : 'Star';
  const item = threads.find((t) => t.id === activeThread.id);
  if (item) item.isStarred = next;
  await window.maildesk.modifyThread(currentAccountId, activeThread.id, {
    addLabelIds: next ? ['STARRED'] : [],
    removeLabelIds: next ? [] : ['STARRED'],
  });
});
threadReplyTopBtn.addEventListener('click', () => {
  if (!activeThread || !activeThread.messages.length) return;
  openReplyCompose(activeThread.messages[activeThread.messages.length - 1], false);
});

// Compose wiring
composeBtn.addEventListener('click', () => openCompose());
composeHeader.addEventListener('click', (e) => {
  if (e.target.closest('button')) return;
  composeWindow.classList.toggle('minimized');
});
composeMinBtn.addEventListener('click', () => composeWindow.classList.toggle('minimized'));
composeCloseBtn.addEventListener('click', () => composeWindow.classList.add('hidden'));
composeDiscardBtn.addEventListener('click', () => {
  composeWindow.classList.add('hidden');
  showToast('Draft discarded');
});
toggleCcBtn.addEventListener('click', () => {
  composeCcRow.classList.toggle('hidden');
  composeBccRow.classList.toggle('hidden');
});
composeAttachBtn.addEventListener('click', async () => {
  const files = await window.maildesk.pickAttachments();
  if (files && files.length) {
    composeAttachments = [...composeAttachments, ...files];
    renderComposeAttachments();
  }
});
composeSendBtn.addEventListener('click', sendCurrentCompose);
composeDraftBtn.addEventListener('click', async () => {
  try {
    await window.maildesk.saveDraft(currentAccountId, {
      to: composeTo.value.trim(),
      cc: composeCc.value.trim(),
      bcc: composeBcc.value.trim(),
      subject: composeSubject.value.trim(),
      bodyText: composeText.value,
      threadId: composeContext.threadId,
      attachmentPaths: composeAttachments.map((a) => a.path),
    });
    composeWindow.classList.add('hidden');
    showToast('Draft saved');
    loadLabels();
  } catch (err) {
    showToast(`Could not save draft: ${err.message}`);
  }
});

// Modal wiring
modalBackdrop.addEventListener('click', (e) => {
  if (e.target === modalBackdrop) closeModals();
});
modalAccountCancel.addEventListener('click', closeModals);
modalAccountSave.addEventListener('click', async () => {
  const name = modalAccountName.value.trim() || 'Account';
  if (editingAccountId) {
    await window.maildesk.updateAccount({ id: editingAccountId, name, color: selectedColor });
  } else {
    await window.maildesk.addAccount({ name, color: selectedColor });
  }
  closeModals();
});
modalAccountName.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') modalAccountSave.click();
});
modalAccountDelete.addEventListener('click', async () => {
  if (editingAccountId) {
    const ok = await window.maildesk.removeAccount(editingAccountId);
    if (ok) closeModals();
  }
});

tabThemesBtn.addEventListener('click', () => setSettingsTab('themes'));
tabGeneralBtn.addEventListener('click', () => setSettingsTab('general'));
modeSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => window.maildesk.updateSettings({ theme: btn.dataset.mode }));
});
densitySegmented.querySelectorAll('.seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => window.maildesk.updateSettings({ density: btn.dataset.density }));
});

setCloseTray.addEventListener('change', () => window.maildesk.updateSettings({ closeToTray: setCloseTray.checked }));
setStartMin.addEventListener('change', () => window.maildesk.updateSettings({ startMinimized: setStartMin.checked }));
setNotifications.addEventListener('change', () => window.maildesk.updateSettings({ desktopNotifications: setNotifications.checked }));
setBadges.addEventListener('change', () => window.maildesk.updateSettings({ showUnreadBadge: setBadges.checked }));
settingsEditOauthBtn.addEventListener('click', () => {
  closeModals();
  forceSetupMode = true;
  renderShell(appState);
});
settingsDoneBtn.addEventListener('click', closeModals);

// Keyboard shortcuts (Gmail-inspired!)
window.addEventListener('keydown', (e) => {
  const tag = (document.activeElement?.tagName || '').toLowerCase();
  const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';

  if (e.key === 'Escape') {
    if (!modalBackdrop.classList.contains('hidden')) {
      closeModals();
    } else if (activeThread && !isTyping) {
      showListPane();
    }
    return;
  }

  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !composeWindow.classList.contains('hidden')) {
    e.preventDefault();
    sendCurrentCompose();
    return;
  }

  if (isTyping || !getActiveAccount()?.signedIn) return;

  if (e.key === 'c' && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    openCompose();
  } else if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    searchInput.focus();
  } else if (e.key === 'e' && activeThread) {
    e.preventDefault();
    threadArchiveBtn.click();
  } else if (e.key === '#' && activeThread) {
    e.preventDefault();
    threadDeleteBtn.click();
  } else if (e.key === 'r' && activeThread && !e.ctrlKey) {
    e.preventDefault();
    threadReplyTopBtn.click();
  }
});

// Commands from Main Process (Tray / Menu / Notifications)
window.maildesk.onCommand((cmd) => {
  if (!cmd) return;
  if (cmd.type === 'compose' && getActiveAccount()?.signedIn) {
    openCompose();
  } else if (cmd.type === 'refresh' && getActiveAccount()?.signedIn) {
    loadLabelsAndThreads();
  } else if (cmd.type === 'refresh-inbox-quiet' && cmd.accountId === currentAccountId && !activeThread && currentLabel === 'INBOX' && !currentQuery) {
    loadLabels();
    loadThreads(false, true);
  } else if (cmd.type === 'open-add-account') {
    openAccountModal(null);
  } else if (cmd.type === 'open-edit-account') {
    openAccountModal(cmd.accountId);
  } else if (cmd.type === 'open-settings') {
    openSettingsModal('general');
  } else if (cmd.type === 'open-themes') {
    openSettingsModal('themes');
  } else if (cmd.type === 'trigger-signin') {
    triggerSignInFlow();
  } else if (cmd.type === 'open-thread' && cmd.threadId) {
    setTimeout(() => openThread(cmd.threadId), 150);
  }
});

window.maildesk.onStateChanged(renderShell);
window.maildesk.getState().then(renderShell);
