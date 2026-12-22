'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { refreshAccessToken } = require('./oauth');

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

function decodeBase64Url(str) {
  if (!str) return Buffer.alloc(0);
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4;
  const padded = pad ? normalized + '='.repeat(4 - pad) : normalized;
  return Buffer.from(padded, 'base64');
}

function encodeBase64Url(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeHtmlEntities(str) {
  if (!str) return '';
  return String(str)
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

function getHeader(headers, name) {
  if (!Array.isArray(headers)) return '';
  const target = name.toLowerCase();
  const found = headers.find((h) => (h.name || '').toLowerCase() === target);
  return found ? found.value || '' : '';
}

function parseAddress(raw) {
  if (!raw) return { name: '', email: '' };
  const match = raw.match(/^\s*"?([^"<]+?)"?\s*<([^>]+)>\s*$/);
  if (match) {
    return { name: match[1].trim(), email: match[2].trim() };
  }
  const emailOnly = raw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailOnly ? emailOnly[0] : raw.trim();
  return { name: email.split('@')[0] || raw.trim(), email };
}

function encodeMimeHeader(value) {
  if (!value) return '';
  if (/^[\x20-\x7E]*$/.test(value)) return value;
  return `=?UTF-8?B?${Buffer.from(value, 'utf8').toString('base64')}?=`;
}

function wrapBase64(b64) {
  return b64.replace(/.{1,76}/g, '$&\r\n').trimEnd();
}

function guessMimeType(filename) {
  const ext = path.extname(filename || '').toLowerCase();
  const map = {
    '.pdf': 'application/pdf',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.txt': 'text/plain',
    '.csv': 'text/csv',
    '.json': 'application/json',
    '.zip': 'application/zip',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.ppt': 'application/vnd.ms-powerpoint',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  };
  return map[ext] || 'application/octet-stream';
}

function extractMessageParts(payload) {
  let html = '';
  let text = '';
  const attachments = [];
  const inlineParts = [];

  function walk(part) {
    if (!part) return;
    const mimeType = (part.mimeType || '').toLowerCase();
    const filename = part.filename || '';
    const headers = part.headers || [];
    const contentId = getHeader(headers, 'Content-ID').replace(/^<|>$/g, '');
    const disposition = getHeader(headers, 'Content-Disposition').toLowerCase();

    if (part.parts && part.parts.length > 0) {
      for (const child of part.parts) {
        walk(child);
      }
      return;
    }

    const body = part.body || {};
    const isAttachment =
      Boolean(filename) ||
      disposition.includes('attachment') ||
      (body.attachmentId && mimeType !== 'text/plain' && mimeType !== 'text/html');

    if (isAttachment && body.attachmentId) {
      const info = {
        attachmentId: body.attachmentId,
        filename: filename || `attachment-${attachments.length + 1}`,
        mimeType: mimeType || 'application/octet-stream',
        size: body.size || 0,
        contentId,
        isInline: Boolean(contentId) && disposition.includes('inline'),
      };
      if (info.isInline) {
        inlineParts.push(info);
      } else {
        attachments.push(info);
      }
      return;
    }

    if (body.data) {
      const decoded = decodeBase64Url(body.data).toString('utf8');
      if (mimeType === 'text/html' && !html) {
        html = decoded;
      } else if (mimeType === 'text/plain' && !text) {
        text = decoded;
      } else if (!html && !text) {
        text = decoded;
      }
    }
  }

  walk(payload);
  return { html, text, attachments, inlineParts };
}

async function mapWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;

  async function runWorker() {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => runWorker());
  await Promise.all(workers);
  return results;
}

class GmailClient {
  constructor(store) {
    this.store = store;
    this._refreshLocks = new Map();
  }

  async getValidAccessToken(accountId) {
    const tokens = this.store.getTokens(accountId);
    if (!tokens || !tokens.access_token) {
      const err = new Error('Account is not signed in.');
      err.code = 'NOT_SIGNED_IN';
      throw err;
    }

    // Reuse valid token if > 60 seconds remaining
    if (tokens.expires_at && Date.now() < tokens.expires_at - 60000) {
      return tokens.access_token;
    }

    // Deduplicate concurrent token refreshes per account
    if (this._refreshLocks.has(accountId)) {
      return this._refreshLocks.get(accountId);
    }

    const promise = (async () => {
      try {
        const { clientId, clientSecret } = this.store.getOAuthConfig();
        const refreshed = await refreshAccessToken({
          clientId,
          clientSecret,
          refreshToken: tokens.refresh_token,
        });
        this.store.saveTokens(accountId, refreshed);
        return refreshed.access_token;
      } finally {
        this._refreshLocks.delete(accountId);
      }
    })();

    this._refreshLocks.set(accountId, promise);
    return promise;
  }

  async request(accountId, endpoint, options = {}) {
    const accessToken = await this.getValidAccessToken(accountId);
    const url = endpoint.startsWith('http') ? endpoint : `${GMAIL_API_BASE}${endpoint}`;

    const doFetch = async (token) => {
      const resp = await fetch(url, {
        ...options,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
          ...(options.headers || {}),
        },
      });
      return resp;
    };

    let resp = await doFetch(accessToken);

    // Retry once on 401 by forcing a token refresh
    if (resp.status === 401) {
      const tokens = this.store.getTokens(accountId);
      if (tokens && tokens.refresh_token) {
        const { clientId, clientSecret } = this.store.getOAuthConfig();
        const refreshed = await refreshAccessToken({
          clientId,
          clientSecret,
          refreshToken: tokens.refresh_token,
        });
        this.store.saveTokens(accountId, refreshed);
        resp = await doFetch(refreshed.access_token);
      }
    }

    if (resp.status === 204) return null;

    const text = await resp.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text };
    }

    if (!resp.ok) {
      const message =
        data?.error?.message ||
        data?.error_description ||
        `Gmail API error (HTTP ${resp.status})`;
      const err = new Error(message);
      err.status = resp.status;
      throw err;
    }

    return data;
  }

  async getProfile(accountId) {
    return this.request(accountId, '/profile');
  }

  async listLabels(accountId) {
    const res = await this.request(accountId, '/labels');
    const labels = res?.labels || [];

    // Fetch details for key system labels + up to 25 user labels so unread counts and colors appear
    const keySystemIds = ['INBOX', 'DRAFT', 'SPAM', 'STARRED', 'SENT', 'TRASH'];
    const systemTargets = labels.filter((l) => keySystemIds.includes(l.id));
    const userLabels = labels
      .filter((l) => l.type === 'user')
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
      .slice(0, 25);

    const targets = [...systemTargets, ...userLabels];
    const detailed = await mapWithConcurrency(targets, 8, async (lbl) => {
      try {
        return await this.request(accountId, `/labels/${encodeURIComponent(lbl.id)}`);
      } catch {
        return lbl;
      }
    });

    const systemMap = {};
    const customLabels = [];
    for (const item of detailed) {
      if (!item) continue;
      if (item.type === 'user') {
        customLabels.push({
          id: item.id,
          name: item.name,
          messagesUnread: item.messagesUnread || 0,
          threadsUnread: item.threadsUnread || 0,
          color: item.color?.backgroundColor || '',
        });
      } else {
        systemMap[item.id] = {
          id: item.id,
          messagesUnread: item.messagesUnread || 0,
          threadsUnread: item.threadsUnread || 0,
          messagesTotal: item.messagesTotal || 0,
        };
      }
    }

    return { system: systemMap, custom: customLabels };
  }

  async getInboxUnreadCount(accountId) {
    const label = await this.request(accountId, '/labels/INBOX');
    return label?.threadsUnread ?? label?.messagesUnread ?? 0;
  }

  async listThreads(accountId, { labelId = 'INBOX', category = '', query = '', pageToken = '', maxResults = 30 } = {}) {
    const params = new URLSearchParams({
      maxResults: String(maxResults),
    });

    const trimmedQuery = (query || '').trim();
    if (trimmedQuery) {
      params.set('q', trimmedQuery);
      params.set('includeSpamTrash', 'true');
    } else {
      if (labelId === 'SPAM' || labelId === 'TRASH') {
        params.set('includeSpamTrash', 'true');
      }
      if (labelId && labelId !== 'ALL') {
        params.append('labelIds', labelId);
      }
      if (labelId === 'INBOX' && category) {
        params.append('labelIds', category);
      }
    }

    if (pageToken) {
      params.set('pageToken', pageToken);
    }

    const listRes = await this.request(accountId, `/threads?${params.toString()}`);
    const rawThreads = listRes?.threads || [];

    const threads = await mapWithConcurrency(rawThreads, 8, async (t) => {
      try {
        const metaParams = new URLSearchParams({ format: 'metadata' });
        for (const h of ['From', 'To', 'Subject', 'Date']) {
          metaParams.append('metadataHeaders', h);
        }
        const full = await this.request(accountId, `/threads/${encodeURIComponent(t.id)}?${metaParams.toString()}`);
        const messages = full?.messages || [];
        if (messages.length === 0) return null;

        const firstMsg = messages[0];
        const lastMsg = messages[messages.length - 1];
        const allLabelIds = new Set();
        let hasAttachment = false;

        for (const m of messages) {
          for (const lid of m.labelIds || []) allLabelIds.add(lid);
          const checkParts = (p) => {
            if (!p) return;
            if (p.filename && p.body?.attachmentId) hasAttachment = true;
            if (p.parts) p.parts.forEach(checkParts);
          };
          checkParts(m.payload);
        }

        const fromHeader = getHeader(lastMsg.payload?.headers, 'From') || getHeader(firstMsg.payload?.headers, 'From');
        const toHeader = getHeader(lastMsg.payload?.headers, 'To');
        const subject = getHeader(firstMsg.payload?.headers, 'Subject') || '(no subject)';
        const internalDate = Number(lastMsg.internalDate) || Date.now();
        const sender = parseAddress(fromHeader);

        // Build distinct participant display for multi-message threads
        const senderNames = [];
        for (const m of messages) {
          const p = parseAddress(getHeader(m.payload?.headers, 'From'));
          const display = p.name || p.email;
          if (display && !senderNames.includes(display)) {
            senderNames.push(display);
          }
        }

        return {
          id: full.id,
          messageCount: messages.length,
          fromName: labelId === 'SENT' ? `To: ${parseAddress(toHeader).name || toHeader || 'Unknown'}` : (senderNames.join(', ') || sender.name || sender.email),
          fromEmail: sender.email,
          subject,
          snippet: decodeHtmlEntities(lastMsg.snippet || t.snippet || ''),
          internalDate,
          isUnread: allLabelIds.has('UNREAD'),
          isStarred: allLabelIds.has('STARRED'),
          isDraft: allLabelIds.has('DRAFT'),
          hasAttachment,
          labelIds: Array.from(allLabelIds),
        };
      } catch (err) {
        console.error(`Failed to load thread ${t.id}:`, err.message);
        return null;
      }
    });

    return {
      threads: threads.filter(Boolean),
      nextPageToken: listRes?.nextPageToken || '',
      resultSizeEstimate: listRes?.resultSizeEstimate || 0,
    };
  }

  async getThread(accountId, threadId) {
    const full = await this.request(accountId, `/threads/${encodeURIComponent(threadId)}?format=full`);
    const messages = full?.messages || [];

    const parsedMessages = await mapWithConcurrency(messages, 4, async (m) => {
      const headers = m.payload?.headers || [];
      const fromRaw = getHeader(headers, 'From');
      const toRaw = getHeader(headers, 'To');
      const ccRaw = getHeader(headers, 'Cc');
      const subject = getHeader(headers, 'Subject') || '(no subject)';
      const messageIdHeader = getHeader(headers, 'Message-ID');
      const referencesHeader = getHeader(headers, 'References');
      const { html, text, attachments, inlineParts } = extractMessageParts(m.payload);

      // Resolve inline cid: images (up to 10 inline parts) so rich emails render images seamlessly
      let resolvedHtml = html;
      if (resolvedHtml && inlineParts.length > 0) {
        for (const inline of inlineParts.slice(0, 10)) {
          try {
            const attData = await this.request(
              accountId,
              `/messages/${encodeURIComponent(m.id)}/attachments/${encodeURIComponent(inline.attachmentId)}`
            );
            if (attData?.data) {
              const b64 = decodeBase64Url(attData.data).toString('base64');
              const dataUri = `data:${inline.mimeType};base64,${b64}`;
              const escapedCid = inline.contentId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
              resolvedHtml = resolvedHtml.replace(new RegExp(`cid:${escapedCid}`, 'gi'), dataUri);
            }
          } catch (_) {
            // Skip failed inline images cleanly
          }
        }
      }

      const from = parseAddress(fromRaw);
      return {
        id: m.id,
        threadId: m.threadId,
        fromRaw,
        fromName: from.name || from.email,
        fromEmail: from.email,
        toRaw,
        ccRaw,
        subject,
        messageIdHeader,
        referencesHeader,
        internalDate: Number(m.internalDate) || Date.now(),
        snippet: decodeHtmlEntities(m.snippet || ''),
        labelIds: m.labelIds || [],
        isUnread: (m.labelIds || []).includes('UNREAD'),
        isStarred: (m.labelIds || []).includes('STARRED'),
        html: resolvedHtml,
        text,
        attachments,
      };
    });

    const first = parsedMessages[0];
    const allLabels = new Set();
    parsedMessages.forEach((m) => m.labelIds.forEach((l) => allLabels.add(l)));

    return {
      id: full.id,
      subject: first?.subject || '(no subject)',
      labelIds: Array.from(allLabels),
      isStarred: allLabels.has('STARRED'),
      isUnread: allLabels.has('UNREAD'),
      messages: parsedMessages,
    };
  }

  async downloadAttachment(accountId, messageId, attachmentId) {
    const res = await this.request(
      accountId,
      `/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}`
    );
    return decodeBase64Url(res?.data || '');
  }

  async modifyThread(accountId, threadId, { addLabelIds = [], removeLabelIds = [] }) {
    return this.request(accountId, `/threads/${encodeURIComponent(threadId)}/modify`, {
      method: 'POST',
      body: JSON.stringify({ addLabelIds, removeLabelIds }),
    });
  }

  async trashThread(accountId, threadId) {
    return this.request(accountId, `/threads/${encodeURIComponent(threadId)}/trash`, {
      method: 'POST',
    });
  }

  async untrashThread(accountId, threadId) {
    return this.request(accountId, `/threads/${encodeURIComponent(threadId)}/untrash`, {
      method: 'POST',
    });
  }

  async deleteThreadPermanently(accountId, threadId) {
    return this.request(accountId, `/threads/${encodeURIComponent(threadId)}`, {
      method: 'DELETE',
    });
  }

  _buildRawMime({ from, to, cc, bcc, subject, bodyText, inReplyTo, references, attachmentPaths = [] }) {
    const headers = [];
    if (from) headers.push(`From: ${from}`);
    if (to) headers.push(`To: ${to}`);
    if (cc) headers.push(`Cc: ${cc}`);
    if (bcc) headers.push(`Bcc: ${bcc}`);
    headers.push(`Subject: ${encodeMimeHeader(subject || '')}`);
    headers.push('MIME-Version: 1.0');
    if (inReplyTo) headers.push(`In-Reply-To: ${inReplyTo}`);
    if (references) headers.push(`References: ${references}`);

    const validFiles = (attachmentPaths || []).filter((p) => p && fs.existsSync(p));

    if (validFiles.length === 0) {
      headers.push('Content-Type: text/plain; charset="UTF-8"');
      headers.push('Content-Transfer-Encoding: base64');
      const bodyB64 = wrapBase64(Buffer.from(bodyText || '', 'utf8').toString('base64'));
      return `${headers.join('\r\n')}\r\n\r\n${bodyB64}`;
    }

    const boundary = `maildesk_${crypto.randomBytes(12).toString('hex')}`;
    headers.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);

    const parts = [];
    parts.push(
      `--${boundary}\r\n` +
      `Content-Type: text/plain; charset="UTF-8"\r\n` +
      `Content-Transfer-Encoding: base64\r\n\r\n` +
      `${wrapBase64(Buffer.from(bodyText || '', 'utf8').toString('base64'))}`
    );

    for (const filePath of validFiles) {
      const filename = path.basename(filePath);
      const mimeType = guessMimeType(filename);
      const fileBuf = fs.readFileSync(filePath);
      parts.push(
        `--${boundary}\r\n` +
        `Content-Type: ${mimeType}; name="${encodeMimeHeader(filename)}"\r\n` +
        `Content-Disposition: attachment; filename="${encodeMimeHeader(filename)}"\r\n` +
        `Content-Transfer-Encoding: base64\r\n\r\n` +
        `${wrapBase64(fileBuf.toString('base64'))}`
      );
    }

    return `${headers.join('\r\n')}\r\n\r\n${parts.join('\r\n')}\r\n--${boundary}--`;
  }

  async sendMessage(accountId, payload) {
    const acc = this.store.getAccount(accountId);
    const from = acc?.email ? (acc.displayName ? `"${acc.displayName}" <${acc.email}>` : acc.email) : '';
    const rawMime = this._buildRawMime({ ...payload, from });
    const body = { raw: encodeBase64Url(rawMime) };
    if (payload.threadId) {
      body.threadId = payload.threadId;
    }
    return this.request(accountId, '/messages/send', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async saveDraft(accountId, payload) {
    const acc = this.store.getAccount(accountId);
    const from = acc?.email ? (acc.displayName ? `"${acc.displayName}" <${acc.email}>` : acc.email) : '';
    const rawMime = this._buildRawMime({ ...payload, from });
    const message = { raw: encodeBase64Url(rawMime) };
    if (payload.threadId) {
      message.threadId = payload.threadId;
    }
    return this.request(accountId, '/drafts', {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  }

  async fetchLatestUnreadMessages(accountId, maxResults = 5) {
    const params = new URLSearchParams({
      labelIds: 'INBOX',
      q: 'is:unread',
      maxResults: String(maxResults),
    });
    const listRes = await this.request(accountId, `/messages?${params.toString()}`);
    const msgs = listRes?.messages || [];
    const results = await mapWithConcurrency(msgs, 5, async (m) => {
      try {
        const metaParams = new URLSearchParams({ format: 'metadata' });
        metaParams.append('metadataHeaders', 'From');
        metaParams.append('metadataHeaders', 'Subject');
        const detail = await this.request(accountId, `/messages/${encodeURIComponent(m.id)}?${metaParams.toString()}`);
        const from = parseAddress(getHeader(detail?.payload?.headers, 'From'));
        return {
          id: detail.id,
          threadId: detail.threadId,
          fromName: from.name || from.email || 'New Email',
          subject: getHeader(detail?.payload?.headers, 'Subject') || '(no subject)',
          snippet: decodeHtmlEntities(detail.snippet || ''),
        };
      } catch {
        return null;
      }
    });
    return results.filter(Boolean);
  }
}

module.exports = { GmailClient };
