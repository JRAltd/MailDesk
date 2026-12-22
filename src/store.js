'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { safeStorage } = require('electron');
const { BUNDLED_CLIENT_ID, BUNDLED_CLIENT_SECRET } = require('./oauth-defaults');

const DEFAULT_COLORS = [
  '#2563EB', // Cobalt Blue
  '#DC2626', // Crimson Red
  '#059669', // Emerald Green
  '#7C3AED', // Vivid Purple
  '#D97706', // Amber Gold
  '#0891B2', // Teal Cyan
  '#DB2777', // Rose Pink
  '#4F46E5', // Indigo
];

function encryptSecret(plainText) {
  if (!plainText) return '';
  try {
    if (safeStorage && safeStorage.isEncryptionAvailable()) {
      return 'enc:' + safeStorage.encryptString(plainText).toString('base64');
    }
  } catch (err) {
    console.error('safeStorage encrypt failed:', err);
  }
  return 'b64:' + Buffer.from(plainText, 'utf8').toString('base64');
}

function decryptSecret(stored) {
  if (!stored || typeof stored !== 'string') return '';
  try {
    if (stored.startsWith('enc:')) {
      const buf = Buffer.from(stored.slice(4), 'base64');
      return safeStorage.decryptString(buf);
    }
    if (stored.startsWith('b64:')) {
      return Buffer.from(stored.slice(4), 'base64').toString('utf8');
    }
    return stored;
  } catch (err) {
    console.error('safeStorage decrypt failed:', err);
    return '';
  }
}

function createDefaultConfig() {
  return {
    oauthConfig: {
      clientId: '',
      encryptedClientSecret: '',
    },
    accounts: [
      {
        id: 'default',
        name: 'Personal',
        color: DEFAULT_COLORS[0],
        email: '',
        displayName: '',
        avatarUrl: '',
        encryptedTokens: '',
      },
    ],
    activeAccountId: 'default',
    windowBounds: {
      width: 1360,
      height: 880,
      x: undefined,
      y: undefined,
      isMaximized: false,
    },
    settings: {
      closeToTray: true,
      startMinimized: false,
      sidebarCollapsed: false,
      theme: 'system', // 'system' | 'light' | 'dark'
      themeStyle: 'gmail', // 'gmail' | 'midnight' | 'ocean' | 'forest' | 'sunset' | 'amethyst' | 'nord' | 'contrast'
      accentColor: '', // '' = use theme default, or hex color override
      density: 'comfortable', // 'compact' | 'comfortable' | 'spacious'
      showUnreadBadge: true,
      desktopNotifications: true,
      firstCloseNotified: false,
    },
  };
}

class ConfigStore {
  constructor(userDataPath) {
    this.filePath = path.join(userDataPath, 'maildesk-config.json');
    this.data = this._load();
  }

  _load() {
    const defaults = createDefaultConfig();
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw);
        const accounts =
          Array.isArray(parsed.accounts) && parsed.accounts.length > 0
            ? parsed.accounts.map((acc, i) => ({
                id: acc.id || `acc-${i}`,
                name: acc.name || `Account ${i + 1}`,
                color: acc.color || DEFAULT_COLORS[i % DEFAULT_COLORS.length],
                email: acc.email || '',
                displayName: acc.displayName || '',
                avatarUrl: acc.avatarUrl || '',
                encryptedTokens: acc.encryptedTokens || '',
              }))
            : defaults.accounts;

        const merged = {
          ...defaults,
          ...parsed,
          oauthConfig: { ...defaults.oauthConfig, ...(parsed.oauthConfig || {}) },
          windowBounds: { ...defaults.windowBounds, ...(parsed.windowBounds || {}) },
          settings: { ...defaults.settings, ...(parsed.settings || {}) },
          accounts,
        };
        if (!merged.accounts.some((a) => a.id === merged.activeAccountId)) {
          merged.activeAccountId = merged.accounts[0].id;
        }
        return merged;
      }
    } catch (err) {
      console.error('Failed to load config, falling back to defaults:', err);
    }
    return defaults;
  }

  save() {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      const tmp = `${this.filePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(tmp, this.filePath);
    } catch (err) {
      console.error('Failed to save config:', err);
    }
  }

  getOAuthConfig() {
    const storedId = (this.data.oauthConfig.clientId || '').trim();
    const storedSecret = decryptSecret(this.data.oauthConfig.encryptedClientSecret || '').trim();
    if (storedId) {
      return { clientId: storedId, clientSecret: storedSecret };
    }
    return {
      clientId: (BUNDLED_CLIENT_ID || '').trim(),
      clientSecret: (BUNDLED_CLIENT_SECRET || '').trim(),
    };
  }

  hasOAuthConfig() {
    return Boolean(this.getOAuthConfig().clientId);
  }

  setOAuthConfig({ clientId, clientSecret }) {
    this.data.oauthConfig = {
      clientId: (clientId || '').trim(),
      encryptedClientSecret: encryptSecret((clientSecret || '').trim()),
    };
    this.save();
  }

  getAccounts() {
    return this.data.accounts;
  }

  getPublicAccounts() {
    return this.data.accounts.map((acc) => ({
      id: acc.id,
      name: acc.name,
      color: acc.color,
      email: acc.email,
      displayName: acc.displayName,
      avatarUrl: acc.avatarUrl,
      signedIn: Boolean(acc.encryptedTokens),
    }));
  }

  getAccount(id) {
    return this.data.accounts.find((a) => a.id === id);
  }

  getActiveAccountId() {
    return this.data.activeAccountId;
  }

  setActiveAccountId(id) {
    if (this.data.accounts.some((a) => a.id === id)) {
      this.data.activeAccountId = id;
      this.save();
    }
  }

  addAccount({ name, color }) {
    const id = `acc-${crypto.randomBytes(4).toString('hex')}`;
    const usedColors = new Set(this.data.accounts.map((a) => a.color));
    const fallbackColor =
      DEFAULT_COLORS.find((c) => !usedColors.has(c)) ||
      DEFAULT_COLORS[this.data.accounts.length % DEFAULT_COLORS.length];

    const account = {
      id,
      name: (name || '').trim() || `Account ${this.data.accounts.length + 1}`,
      color: color || fallbackColor,
      email: '',
      displayName: '',
      avatarUrl: '',
      encryptedTokens: '',
    };
    this.data.accounts.push(account);
    this.data.activeAccountId = id;
    this.save();
    return account;
  }

  updateAccount(id, patch) {
    const acc = this.getAccount(id);
    if (!acc) return null;
    if (typeof patch.name === 'string' && patch.name.trim()) acc.name = patch.name.trim();
    if (typeof patch.color === 'string' && patch.color) acc.color = patch.color;
    if (typeof patch.email === 'string') acc.email = patch.email;
    if (typeof patch.displayName === 'string') acc.displayName = patch.displayName;
    if (typeof patch.avatarUrl === 'string') acc.avatarUrl = patch.avatarUrl;
    this.save();
    return acc;
  }

  saveTokens(id, tokens) {
    const acc = this.getAccount(id);
    if (!acc) return;
    acc.encryptedTokens = tokens ? encryptSecret(JSON.stringify(tokens)) : '';
    this.save();
  }

  getTokens(id) {
    const acc = this.getAccount(id);
    if (!acc || !acc.encryptedTokens) return null;
    const raw = decryptSecret(acc.encryptedTokens);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  clearTokens(id) {
    const acc = this.getAccount(id);
    if (!acc) return;
    acc.encryptedTokens = '';
    acc.email = '';
    acc.displayName = '';
    acc.avatarUrl = '';
    this.save();
  }

  removeAccount(id) {
    if (this.data.accounts.length <= 1) return false;
    const idx = this.data.accounts.findIndex((a) => a.id === id);
    if (idx === -1) return false;
    this.data.accounts.splice(idx, 1);
    if (this.data.activeAccountId === id) {
      const next = this.data.accounts[Math.max(0, idx - 1)] || this.data.accounts[0];
      this.data.activeAccountId = next.id;
    }
    this.save();
    return true;
  }

  getSettings() {
    return this.data.settings;
  }

  updateSettings(patch) {
    this.data.settings = { ...this.data.settings, ...patch };
    this.save();
    return this.data.settings;
  }

  getWindowBounds() {
    return this.data.windowBounds;
  }

  setWindowBounds(bounds) {
    this.data.windowBounds = { ...this.data.windowBounds, ...bounds };
    this.save();
  }
}

module.exports = { ConfigStore, DEFAULT_COLORS };
