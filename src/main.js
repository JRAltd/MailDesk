'use strict';

const fs = require('fs');
const path = require('path');
const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  Notification,
  ipcMain,
  nativeImage,
  nativeTheme,
  shell,
  dialog,
  clipboard,
} = require('electron');

const { ConfigStore, DEFAULT_COLORS } = require('./store');
const { signInWithGoogle, cancelPendingOAuth, parseCredentialsJson } = require('./oauth');
const { GmailClient } = require('./gmail-api');

const APP_ID = 'com.maildesk.app';
app.setAppUserModelId(APP_ID);

// Single-instance lock
if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

const ASSETS_DIR = path.join(__dirname, '..', 'assets');
const ICON_PATH = path.join(ASSETS_DIR, 'icon.ico');
const ICON_PNG_PATH = path.join(ASSETS_DIR, 'icon.png');
const TRAY_ICON_PATH = path.join(ASSETS_DIR, 'tray-icon.png');
const TRAY_ICON_UNREAD_PATH = path.join(ASSETS_DIR, 'tray-icon-unread.png');

const POLL_INTERVAL_MS = 35 * 1000;

let store = null;
let gmail = null;
let mainWindow = null;
let tray = null;
let pollTimer = null;
let isQuitting = false;

/** @type {Map<string, number>} */
const unreadCounts = new Map();
/** @type {Map<string, Set<string>>} */
const seenUnreadIds = new Map();

function logDiagnostic(message) {
  try {
    const logPath = path.join(app.getPath('userData'), 'maildesk.log');
    fs.appendFileSync(logPath, `[${new Date().toISOString()}] ${message}\n`, 'utf8');
  } catch (_) {}
}

function isSafeExternalUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

function getEffectiveTheme() {
  const pref = store.getSettings().theme || 'system';
  if (pref === 'light' || pref === 'dark') return pref;
  return nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
}

function getTotalUnreadCount() {
  let total = 0;
  for (const acc of store.getAccounts()) {
    total += unreadCounts.get(acc.id) || 0;
  }
  return total;
}

function getAppState() {
  const oauth = store.getOAuthConfig();
  const accounts = store.getPublicAccounts().map((acc) => ({
    ...acc,
    unreadCount: unreadCounts.get(acc.id) || 0,
  }));
  return {
    oauthConfigured: Boolean(oauth.clientId),
    oauthClientId: oauth.clientId,
    oauthHasSecret: Boolean(oauth.clientSecret),
    accounts,
    activeAccountId: store.getActiveAccountId(),
    settings: store.getSettings(),
    effectiveTheme: getEffectiveTheme(),
    totalUnread: getTotalUnreadCount(),
    colors: DEFAULT_COLORS,
  };
}

function broadcastState() {
  const state = getAppState();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('app:state-changed', state);
  }
  updateTrayState();
  updateWindowTitle();
}

function sendCommandToRenderer(cmd) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('app:command', cmd);
  }
}

function updateWindowTitle() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const activeAcc = store.getAccount(store.getActiveAccountId());
  const total = getTotalUnreadCount();
  const prefix = total > 0 ? `(${total}) ` : '';
  const suffix = activeAcc ? ` — ${activeAcc.name}` : '';
  mainWindow.setTitle(`${prefix}MailDesk${suffix}`);
}

function showAndFocusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  if (!mainWindow.isVisible()) mainWindow.show();
  mainWindow.focus();
}

function quitApp() {
  isQuitting = true;
  cancelPendingOAuth();
  if (pollTimer) clearInterval(pollTimer);
  app.quit();
}

async function pollAccount(account, isInitial = false) {
  if (!account || !account.encryptedTokens) {
    unreadCounts.set(account.id, 0);
    return;
  }

  try {
    const count = await gmail.getInboxUnreadCount(account.id);
    const prevCount = unreadCounts.get(account.id) || 0;
    unreadCounts.set(account.id, count);

    // Check for newly arrived unread messages for desktop toast notifications
    if (store.getSettings().desktopNotifications && count > 0) {
      const latest = await gmail.fetchLatestUnreadMessages(account.id, 5);
      let seenSet = seenUnreadIds.get(account.id);
      if (!seenSet) {
        seenSet = new Set(latest.map((m) => m.id));
        seenUnreadIds.set(account.id, seenSet);
      } else if (!isInitial) {
        const brandNew = latest.filter((m) => !seenSet.has(m.id));
        for (const m of latest) seenSet.add(m.id);

        // Cap seen set size
        if (seenSet.size > 200) {
          seenUnreadIds.set(account.id, new Set(Array.from(seenSet).slice(-100)));
        }

        if (brandNew.length > 0 && Notification.isSupported()) {
          const newest = brandNew[0];
          const notif = new Notification({
            title: brandNew.length > 1
              ? `${account.name}: ${brandNew.length} new emails`
              : `${newest.fromName} (${account.name})`,
            body: `${newest.subject}\n${newest.snippet}`.trim(),
            icon: ICON_PNG_PATH,
          });
          notif.on('click', () => {
            showAndFocusMainWindow();
            store.setActiveAccountId(account.id);
            broadcastState();
            sendCommandToRenderer({ type: 'open-thread', accountId: account.id, threadId: newest.threadId });
          });
          notif.show();
        }
      }
    }

    if (prevCount !== count) {
      broadcastState();
      if (!isInitial && account.id === store.getActiveAccountId()) {
        sendCommandToRenderer({ type: 'refresh-inbox-quiet', accountId: account.id });
      }
    }
  } catch (err) {
    if (err.code === 'AUTH_REVOKED') {
      logDiagnostic(`Auth revoked for account ${account.id}: ${err.message}`);
    }
  }
}

async function pollAllAccounts(isInitial = false) {
  if (!store.hasOAuthConfig()) return;
  for (const acc of store.getAccounts()) {
    if (acc.encryptedTokens) {
      await pollAccount(acc, isInitial);
    }
  }
  broadcastState();
}

function buildApplicationMenu() {
  const accounts = store.getPublicAccounts();
  const activeId = store.getActiveAccountId();

  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Compose New Email',
          accelerator: 'CmdOrCtrl+N',
          click: () => {
            showAndFocusMainWindow();
            sendCommandToRenderer({ type: 'compose' });
          },
        },
        {
          label: 'Add Gmail Account...',
          accelerator: 'CmdOrCtrl+Shift+N',
          click: () => {
            showAndFocusMainWindow();
            sendCommandToRenderer({ type: 'open-add-account' });
          },
        },
        { type: 'separator' },
        {
          label: 'Settings...',
          accelerator: 'CmdOrCtrl+,',
          click: () => {
            showAndFocusMainWindow();
            sendCommandToRenderer({ type: 'open-settings' });
          },
        },
        { type: 'separator' },
        {
          label: 'Hide to System Tray',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) mainWindow.hide();
          },
        },
        {
          label: 'Quit MailDesk',
          accelerator: 'CmdOrCtrl+Q',
          click: () => quitApp(),
        },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Check for New Mail',
          accelerator: 'CmdOrCtrl+R',
          click: () => sendCommandToRenderer({ type: 'refresh' }),
        },
        {
          label: 'Toggle Account Sidebar',
          accelerator: 'CmdOrCtrl+Shift+B',
          click: () => {
            store.updateSettings({ sidebarCollapsed: !store.getSettings().sidebarCollapsed });
            broadcastState();
          },
        },
        {
          label: 'Themes & Appearance...',
          accelerator: 'CmdOrCtrl+Shift+T',
          click: () => {
            showAndFocusMainWindow();
            sendCommandToRenderer({ type: 'open-themes' });
          },
        },
        { type: 'separator' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { role: 'resetZoom' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Accounts',
      submenu: [
        ...accounts.map((acc, idx) => ({
          label: `${acc.name}${acc.email ? ` (${acc.email})` : ''}`,
          type: 'radio',
          checked: acc.id === activeId,
          accelerator: idx < 9 ? `CmdOrCtrl+${idx + 1}` : undefined,
          click: () => {
            store.setActiveAccountId(acc.id);
            broadcastState();
          },
        })),
        { type: 'separator' },
        {
          label: 'Add Gmail Account...',
          click: () => {
            showAndFocusMainWindow();
            sendCommandToRenderer({ type: 'open-add-account' });
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function updateTrayState() {
  if (!tray) return;

  const totalUnread = getTotalUnreadCount();
  const showBadge = store.getSettings().showUnreadBadge;
  const iconPath = totalUnread > 0 && showBadge ? TRAY_ICON_UNREAD_PATH : TRAY_ICON_PATH;
  tray.setImage(nativeImage.createFromPath(iconPath));

  const tooltip =
    totalUnread > 0
      ? `MailDesk — ${totalUnread} unread ${totalUnread === 1 ? 'conversation' : 'conversations'}`
      : 'MailDesk — No unread mail';
  tray.setToolTip(tooltip);

  const accounts = store.getPublicAccounts();
  const activeId = store.getActiveAccountId();
  const settings = store.getSettings();
  const isVisible = mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible();

  const accountItems = accounts.map((acc) => {
    const count = unreadCounts.get(acc.id) || 0;
    const badge = count > 0 ? ` (${count})` : '';
    return {
      label: `${acc.name}${badge}`,
      type: 'radio',
      checked: acc.id === activeId,
      click: () => {
        showAndFocusMainWindow();
        store.setActiveAccountId(acc.id);
        broadcastState();
      },
    };
  });

  const trayMenu = Menu.buildFromTemplate([
    {
      label: isVisible ? 'Hide MailDesk' : 'Open MailDesk',
      click: () => {
        if (isVisible) mainWindow.hide();
        else showAndFocusMainWindow();
        updateTrayState();
      },
    },
    {
      label: 'Compose New Email',
      click: () => {
        showAndFocusMainWindow();
        sendCommandToRenderer({ type: 'compose' });
      },
    },
    {
      label: 'Check for New Mail',
      click: () => {
        pollAllAccounts(false);
        sendCommandToRenderer({ type: 'refresh' });
      },
    },
    { type: 'separator' },
    { label: 'Accounts', enabled: false },
    ...accountItems,
    {
      label: '+ Add Gmail Account...',
      click: () => {
        showAndFocusMainWindow();
        sendCommandToRenderer({ type: 'open-add-account' });
      },
    },
    { type: 'separator' },
    {
      label: 'Close to System Tray',
      type: 'checkbox',
      checked: settings.closeToTray,
      click: (item) => {
        store.updateSettings({ closeToTray: item.checked });
        broadcastState();
      },
    },
    {
      label: 'Settings...',
      click: () => {
        showAndFocusMainWindow();
        sendCommandToRenderer({ type: 'open-settings' });
      },
    },
    { type: 'separator' },
    {
      label: 'Quit MailDesk',
      click: () => quitApp(),
    },
  ]);

  tray.setContextMenu(trayMenu);
  buildApplicationMenu();
}

function createTray() {
  tray = new Tray(nativeImage.createFromPath(TRAY_ICON_PATH));

  tray.on('click', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isVisible() && mainWindow.isFocused()) {
      mainWindow.hide();
    } else {
      showAndFocusMainWindow();
    }
    updateTrayState();
  });

  tray.on('double-click', () => {
    showAndFocusMainWindow();
    updateTrayState();
  });

  updateTrayState();
}

function attachContextMenu(webContents) {
  webContents.on('context-menu', (_event, params) => {
    const template = [];

    if (params.misspelledWord) {
      if (params.dictionarySuggestions.length > 0) {
        for (const suggestion of params.dictionarySuggestions.slice(0, 5)) {
          template.push({
            label: suggestion,
            click: () => webContents.replaceMisspelling(suggestion),
          });
        }
      } else {
        template.push({ label: 'No spelling suggestions', enabled: false });
      }
      template.push({
        label: `Add "${params.misspelledWord}" to dictionary`,
        click: () => webContents.session.addWordToSpellCheckerDictionary(params.misspelledWord),
      });
      template.push({ type: 'separator' });
    }

    if (params.linkURL && isSafeExternalUrl(params.linkURL)) {
      template.push({
        label: 'Open Link in Default Browser',
        click: () => shell.openExternal(params.linkURL),
      });
      template.push({
        label: 'Copy Link Address',
        click: () => clipboard.writeText(params.linkURL),
      });
      template.push({ type: 'separator' });
    }

    if (params.isEditable) {
      template.push(
        { label: 'Cut', role: 'cut', enabled: params.editFlags.canCut },
        { label: 'Copy', role: 'copy', enabled: params.editFlags.canCopy },
        { label: 'Paste', role: 'paste', enabled: params.editFlags.canPaste },
        { type: 'separator' },
        { label: 'Select All', role: 'selectAll', enabled: params.editFlags.canSelectAll }
      );
    } else if (params.selectionText) {
      template.push({ label: 'Copy', role: 'copy' });
    }

    if (template.length > 0) {
      Menu.buildFromTemplate(template).popup({ window: mainWindow });
    }
  });
}

function createMainWindow() {
  const bounds = store.getWindowBounds();
  const settings = store.getSettings();

  mainWindow = new BrowserWindow({
    width: bounds.width || 1360,
    height: bounds.height || 880,
    x: typeof bounds.x === 'number' ? bounds.x : undefined,
    y: typeof bounds.y === 'number' ? bounds.y : undefined,
    minWidth: 820,
    minHeight: 540,
    show: false,
    icon: ICON_PATH,
    title: 'MailDesk',
    autoHideMenuBar: true,
    backgroundColor: getEffectiveTheme() === 'dark' ? '#111318' : '#f6f8fc',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'app.html'));
  attachContextMenu(mainWindow.webContents);

  // Route any target="_blank" links (including inside sandboxed email iframes) to Windows default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Prevent accidental navigation away from the MailDesk app shell
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) {
      event.preventDefault();
      if (isSafeExternalUrl(url)) shell.openExternal(url);
    }
  });

  const saveBounds = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const isMaximized = mainWindow.isMaximized();
    if (!isMaximized && !mainWindow.isMinimized()) {
      store.setWindowBounds({ ...mainWindow.getBounds(), isMaximized: false });
    } else if (isMaximized) {
      store.setWindowBounds({ isMaximized: true });
    }
  };

  mainWindow.on('resize', saveBounds);
  mainWindow.on('move', saveBounds);
  mainWindow.on('maximize', saveBounds);
  mainWindow.on('unmaximize', saveBounds);
  mainWindow.on('show', () => updateTrayState());
  mainWindow.on('hide', () => updateTrayState());

  mainWindow.on('close', (event) => {
    if (!isQuitting && store.getSettings().closeToTray) {
      event.preventDefault();
      mainWindow.hide();
      updateTrayState();

      if (!store.getSettings().firstCloseNotified) {
        store.updateSettings({ firstCloseNotified: true });
        if (Notification.isSupported()) {
          new Notification({
            title: 'MailDesk is still running',
            body: 'MailDesk minimized to the system tray so you keep receiving unread email alerts. Right-click the tray icon to Quit.',
            icon: ICON_PNG_PATH,
          }).show();
        }
      }
    }
  });

  mainWindow.once('ready-to-show', () => {
    if (bounds.isMaximized) mainWindow.maximize();
    if (!settings.startMinimized) mainWindow.show();
    broadcastState();
  });
}

function registerIpcHandlers() {
  ipcMain.handle('app:get-state', () => getAppState());

  ipcMain.handle('app:toggle-sidebar', () => {
    store.updateSettings({ sidebarCollapsed: !store.getSettings().sidebarCollapsed });
    broadcastState();
    return getAppState();
  });

  ipcMain.handle('app:open-external', (_event, url) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
  });

  ipcMain.on('app:overlay-badge', (_event, { dataUrl, description }) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (!dataUrl || !store.getSettings().showUnreadBadge) {
      mainWindow.setOverlayIcon(null, '');
      return;
    }
    try {
      mainWindow.setOverlayIcon(nativeImage.createFromDataURL(dataUrl), description || 'Unread emails');
    } catch (err) {
      logDiagnostic(`setOverlayIcon error: ${err.message}`);
    }
  });

  // OAuth Config & Sign-In
  ipcMain.handle('oauth:save-config', (_event, { clientId, clientSecret }) => {
    const existing = store.getOAuthConfig();
    store.setOAuthConfig({
      clientId: clientId !== undefined ? clientId : existing.clientId,
      clientSecret: clientSecret !== undefined ? clientSecret : existing.clientSecret,
    });
    broadcastState();
    return getAppState();
  });

  ipcMain.handle('oauth:import-json', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Google Cloud OAuth Credentials JSON',
      filters: [{ name: 'JSON Files', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (result.canceled || !result.filePaths.length) {
      return { canceled: true };
    }
    const raw = fs.readFileSync(result.filePaths[0], 'utf8');
    const parsed = parseCredentialsJson(raw);
    store.setOAuthConfig(parsed);
    broadcastState();
    return { canceled: false, clientId: parsed.clientId, hasSecret: Boolean(parsed.clientSecret) };
  });

  ipcMain.handle('oauth:sign-in', async (_event, accountId) => {
    const acc = store.getAccount(accountId);
    if (!acc) throw new Error('Account not found.');
    const { clientId, clientSecret } = store.getOAuthConfig();
    if (!clientId) {
      throw new Error('Please configure your Google Cloud OAuth Client ID first.');
    }

    const { tokens, profile } = await signInWithGoogle({
      clientId,
      clientSecret,
      loginHint: acc.email || '',
    });

    store.saveTokens(accountId, tokens);

    // If userinfo didn't return email, query Gmail profile
    let email = profile.email;
    if (!email) {
      try {
        const gp = await gmail.getProfile(accountId);
        email = gp?.emailAddress || '';
      } catch (_) {}
    }

    store.updateAccount(accountId, {
      email,
      displayName: profile.displayName || acc.displayName,
      avatarUrl: profile.avatarUrl || acc.avatarUrl,
    });

    showAndFocusMainWindow();
    await pollAccount(store.getAccount(accountId), true);
    broadcastState();
    return getAppState();
  });

  ipcMain.handle('oauth:cancel', () => {
    cancelPendingOAuth();
  });

  ipcMain.handle('oauth:sign-out', (_event, accountId) => {
    store.clearTokens(accountId);
    unreadCounts.set(accountId, 0);
    seenUnreadIds.delete(accountId);
    broadcastState();
    return getAppState();
  });

  // Account management
  ipcMain.handle('account:switch', (_event, accountId) => {
    store.setActiveAccountId(accountId);
    broadcastState();
    return getAppState();
  });

  ipcMain.handle('account:add', (_event, { name, color }) => {
    const acc = store.addAccount({ name, color });
    broadcastState();
    return { account: acc, state: getAppState() };
  });

  ipcMain.handle('account:update', (_event, { id, name, color }) => {
    store.updateAccount(id, { name, color });
    broadcastState();
    return getAppState();
  });

  ipcMain.handle('account:remove', async (_event, accountId) => {
    const acc = store.getAccount(accountId);
    if (!acc || store.getAccounts().length <= 1) return false;
    const res = await dialog.showMessageBox(mainWindow, {
      type: 'warning',
      buttons: ['Cancel', 'Remove Account'],
      defaultId: 0,
      cancelId: 0,
      title: 'Remove Account',
      message: `Remove "${acc.name}" from MailDesk?`,
      detail: 'This removes the account and its local sign-in token from MailDesk. Your Gmail messages are not affected.',
    });
    if (res.response !== 1) return false;

    store.removeAccount(accountId);
    unreadCounts.delete(accountId);
    seenUnreadIds.delete(accountId);
    broadcastState();
    return true;
  });

  ipcMain.handle('account:context-menu', (_event, accountId) => {
    const acc = store.getAccount(accountId);
    if (!acc) return;
    const canDelete = store.getAccounts().length > 1;
    const signedIn = Boolean(acc.encryptedTokens);

    const menu = Menu.buildFromTemplate([
      {
        label: `Switch to ${acc.name}`,
        click: () => {
          store.setActiveAccountId(accountId);
          broadcastState();
        },
      },
      {
        label: 'Edit Name & Color...',
        click: () => sendCommandToRenderer({ type: 'open-edit-account', accountId }),
      },
      { type: 'separator' },
      signedIn
        ? {
            label: 'Sign Out of This Account',
            click: () => {
              store.clearTokens(accountId);
              unreadCounts.set(accountId, 0);
              seenUnreadIds.delete(accountId);
              broadcastState();
            },
          }
        : {
            label: 'Sign In with Google...',
            click: () => {
              store.setActiveAccountId(accountId);
              broadcastState();
              sendCommandToRenderer({ type: 'trigger-signin', accountId });
            },
          },
      {
        label: 'Remove Account...',
        enabled: canDelete,
        click: async () => {
          const res = await dialog.showMessageBox(mainWindow, {
            type: 'warning',
            buttons: ['Cancel', 'Remove Account'],
            defaultId: 0,
            cancelId: 0,
            title: 'Remove Account',
            message: `Remove "${acc.name}" from MailDesk?`,
            detail: 'This removes the account and its local sign-in token from MailDesk. Your Gmail messages are not affected.',
          });
          if (res.response === 1) {
            store.removeAccount(accountId);
            unreadCounts.delete(accountId);
            seenUnreadIds.delete(accountId);
            broadcastState();
          }
        },
      },
    ]);
    menu.popup({ window: mainWindow });
  });

  ipcMain.handle('settings:update', (_event, patch) => {
    store.updateSettings(patch);
    if (patch.showUnreadBadge === false && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setOverlayIcon(null, '');
    }
    broadcastState();
    return getAppState();
  });

  // Gmail API handlers
  ipcMain.handle('gmail:list-labels', async (_event, accountId) => {
    const labels = await gmail.listLabels(accountId);
    const inboxUnread = labels?.system?.INBOX?.threadsUnread ?? labels?.system?.INBOX?.messagesUnread ?? 0;
    if (unreadCounts.get(accountId) !== inboxUnread) {
      unreadCounts.set(accountId, inboxUnread);
      broadcastState();
    }
    return labels;
  });

  ipcMain.handle('gmail:list-threads', async (_event, accountId, opts) => {
    return gmail.listThreads(accountId, opts);
  });

  ipcMain.handle('gmail:get-thread', async (_event, accountId, threadId) => {
    return gmail.getThread(accountId, threadId);
  });

  ipcMain.handle('gmail:modify-thread', async (_event, accountId, threadId, mod) => {
    const res = await gmail.modifyThread(accountId, threadId, mod);
    pollAccount(store.getAccount(accountId), true).catch(() => {});
    return res;
  });

  ipcMain.handle('gmail:trash-thread', async (_event, accountId, threadId) => {
    const res = await gmail.trashThread(accountId, threadId);
    pollAccount(store.getAccount(accountId), true).catch(() => {});
    return res;
  });

  ipcMain.handle('gmail:untrash-thread', async (_event, accountId, threadId) => {
    const res = await gmail.untrashThread(accountId, threadId);
    pollAccount(store.getAccount(accountId), true).catch(() => {});
    return res;
  });

  ipcMain.handle('gmail:delete-thread', async (_event, accountId, threadId) => {
    const res = await gmail.deleteThreadPermanently(accountId, threadId);
    pollAccount(store.getAccount(accountId), true).catch(() => {});
    return res;
  });

  ipcMain.handle('gmail:send-message', async (_event, accountId, payload) => {
    return gmail.sendMessage(accountId, payload);
  });

  ipcMain.handle('gmail:save-draft', async (_event, accountId, payload) => {
    return gmail.saveDraft(accountId, payload);
  });

  ipcMain.handle('gmail:save-attachment', async (_event, { accountId, messageId, attachmentId, filename }) => {
    const saveRes = await dialog.showSaveDialog(mainWindow, {
      title: 'Save Attachment',
      defaultPath: path.join(app.getPath('downloads'), filename || 'attachment'),
    });
    if (saveRes.canceled || !saveRes.filePath) return { canceled: true };
    const buf = await gmail.downloadAttachment(accountId, messageId, attachmentId);
    fs.writeFileSync(saveRes.filePath, buf);
    return { canceled: false, filePath: saveRes.filePath };
  });

  ipcMain.handle('dialog:pick-attachments', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Attach Files',
      properties: ['openFile', 'multiSelections'],
    });
    if (res.canceled) return [];
    return res.filePaths.map((fp) => {
      const stat = fs.statSync(fp);
      return { path: fp, name: path.basename(fp), size: stat.size };
    });
  });

  ipcMain.handle('gmail:refresh-all', async () => {
    await pollAllAccounts(false);
    return getAppState();
  });
}

app.on('second-instance', () => showAndFocusMainWindow());
app.on('before-quit', () => {
  isQuitting = true;
  cancelPendingOAuth();
  if (pollTimer) clearInterval(pollTimer);
});

app.on('render-process-gone', (_event, _wc, details) => {
  logDiagnostic(`render-process-gone: reason=${details.reason} exitCode=${details.exitCode}`);
});

process.on('uncaughtException', (err) => {
  logDiagnostic(`uncaughtException: ${err && err.stack ? err.stack : String(err)}`);
});

nativeTheme.on('updated', () => broadcastState());

app.whenReady().then(() => {
  store = new ConfigStore(app.getPath('userData'));
  gmail = new GmailClient(store);
  registerIpcHandlers();
  createMainWindow();
  createTray();
  buildApplicationMenu();

  // Initial background poll & recurring check
  setTimeout(() => pollAllAccounts(true), 1200);
  pollTimer = setInterval(() => pollAllAccounts(false), POLL_INTERVAL_MS);
});

app.on('window-all-closed', () => {
  if (isQuitting) app.quit();
});
