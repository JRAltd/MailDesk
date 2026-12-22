'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('maildesk', {
  // App state
  getState: () => ipcRenderer.invoke('app:get-state'),
  onStateChanged: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('app:state-changed', handler);
    return () => ipcRenderer.removeListener('app:state-changed', handler);
  },
  onCommand: (callback) => {
    const handler = (_event, cmd) => callback(cmd);
    ipcRenderer.on('app:command', handler);
    return () => ipcRenderer.removeListener('app:command', handler);
  },

  // OAuth setup & sign-in
  saveOAuthConfig: (payload) => ipcRenderer.invoke('oauth:save-config', payload),
  importCredentialsJson: () => ipcRenderer.invoke('oauth:import-json'),
  signInAccount: (accountId) => ipcRenderer.invoke('oauth:sign-in', accountId),
  cancelSignIn: () => ipcRenderer.invoke('oauth:cancel'),
  signOutAccount: (accountId) => ipcRenderer.invoke('oauth:sign-out', accountId),

  // Accounts & Settings
  switchAccount: (accountId) => ipcRenderer.invoke('account:switch', accountId),
  addAccount: (payload) => ipcRenderer.invoke('account:add', payload),
  updateAccount: (payload) => ipcRenderer.invoke('account:update', payload),
  removeAccount: (accountId) => ipcRenderer.invoke('account:remove', accountId),
  showAccountContextMenu: (accountId) => ipcRenderer.invoke('account:context-menu', accountId),
  updateSettings: (patch) => ipcRenderer.invoke('settings:update', patch),
  toggleSidebar: () => ipcRenderer.invoke('app:toggle-sidebar'),

  // Gmail API operations
  listLabels: (accountId) => ipcRenderer.invoke('gmail:list-labels', accountId),
  listThreads: (accountId, opts) => ipcRenderer.invoke('gmail:list-threads', accountId, opts),
  getThread: (accountId, threadId) => ipcRenderer.invoke('gmail:get-thread', accountId, threadId),
  modifyThread: (accountId, threadId, mod) => ipcRenderer.invoke('gmail:modify-thread', accountId, threadId, mod),
  trashThread: (accountId, threadId) => ipcRenderer.invoke('gmail:trash-thread', accountId, threadId),
  untrashThread: (accountId, threadId) => ipcRenderer.invoke('gmail:untrash-thread', accountId, threadId),
  deleteThreadPermanently: (accountId, threadId) => ipcRenderer.invoke('gmail:delete-thread', accountId, threadId),
  sendMessage: (accountId, payload) => ipcRenderer.invoke('gmail:send-message', accountId, payload),
  saveDraft: (accountId, payload) => ipcRenderer.invoke('gmail:save-draft', accountId, payload),
  saveAttachment: (accountId, messageId, attachmentId, filename) =>
    ipcRenderer.invoke('gmail:save-attachment', { accountId, messageId, attachmentId, filename }),
  pickAttachments: () => ipcRenderer.invoke('dialog:pick-attachments'),
  refreshAllAccounts: () => ipcRenderer.invoke('gmail:refresh-all'),

  // Utilities
  openExternal: (url) => ipcRenderer.invoke('app:open-external', url),
  sendOverlayBadge: (dataUrl, description) => ipcRenderer.send('app:overlay-badge', { dataUrl, description }),
});
