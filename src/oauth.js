'use strict';

const http = require('http');
const crypto = require('crypto');
const { shell } = require('electron');

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v2/userinfo';

// Minimum necessary scopes for Google OAuth verification:
// gmail.modify covers reading, searching, labeling, archiving, trashing, drafting, and sending.
const SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/gmail.modify',
];

function base64UrlEncode(buf) {
  return buf
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function generatePKCE() {
  const verifier = base64UrlEncode(crypto.randomBytes(32));
  const challenge = base64UrlEncode(crypto.createHash('sha256').update(verifier).digest());
  return { verifier, challenge };
}

function parseCredentialsJson(rawText) {
  const parsed = JSON.parse(rawText);
  const block = parsed.installed || parsed.web || parsed;
  const clientId = (block.client_id || block.clientId || '').trim();
  const clientSecret = (block.client_secret || block.clientSecret || '').trim();
  if (!clientId) {
    throw new Error('Could not find "client_id" in the selected JSON file. Make sure it is a Google Cloud Desktop OAuth credentials JSON.');
  }
  return { clientId, clientSecret };
}

function renderCallbackHtml({ success, title, message }) {
  const accent = success ? '#2563eb' : '#dc2626';
  const icon = success ? '&#10003;' : '&#10005;';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>MailDesk Sign-In</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
      background: #0f172a;
      color: #f8fafc;
    }
    .card {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 16px;
      padding: 36px 40px;
      max-width: 440px;
      text-align: center;
      box-shadow: 0 20px 45px rgba(0, 0, 0, 0.45);
    }
    .badge {
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: ${accent};
      color: #fff;
      font-size: 28px;
      line-height: 56px;
      margin: 0 auto 18px;
      font-weight: 700;
    }
    h1 { margin: 0 0 10px; font-size: 21px; }
    p { margin: 0; color: #cbd5e1; font-size: 14.5px; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">${icon}</div>
    <h1>${title}</h1>
    <p>${message}</p>
  </div>
</body>
</html>`;
}

let activeAuthCleanup = null;

function cancelPendingOAuth() {
  if (typeof activeAuthCleanup === 'function') {
    activeAuthCleanup(new Error('Sign-in was cancelled.'));
  }
}

/**
 * Runs Google's official OAuth 2.0 Desktop Loopback flow in the user's system browser.
 */
async function signInWithGoogle({ clientId, clientSecret, loginHint = '' }) {
  if (!clientId) {
    throw new Error('Google OAuth Client ID is not configured.');
  }

  // Cancel any earlier incomplete login flow cleanly
  if (typeof activeAuthCleanup === 'function') {
    activeAuthCleanup(new Error('Replaced by a new sign-in attempt.'));
  }

  const { verifier, challenge } = generatePKCE();
  const state = base64UrlEncode(crypto.randomBytes(16));

  return new Promise((resolve, reject) => {
    let settled = false;
    let timeoutId = null;

    const server = http.createServer(async (req, res) => {
      try {
        const reqUrl = new URL(req.url, 'http://127.0.0.1');
        if (reqUrl.pathname !== '/oauth2callback') {
          res.writeHead(404);
          res.end('Not found');
          return;
        }

        const error = reqUrl.searchParams.get('error');
        const returnedState = reqUrl.searchParams.get('state');
        const code = reqUrl.searchParams.get('code');

        if (error) {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(
            renderCallbackHtml({
              success: false,
              title: 'Sign-In Cancelled',
              message: `Google returned: ${error}. You can close this browser tab and return to MailDesk.`,
            })
          );
          finish(new Error(`Google Sign-In failed: ${error}`));
          return;
        }

        if (!code || returnedState !== state) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(
            renderCallbackHtml({
              success: false,
              title: 'Invalid Sign-In Response',
              message: 'The OAuth state check failed. Please close this tab and try again in MailDesk.',
            })
          );
          finish(new Error('OAuth state mismatch or missing authorization code.'));
          return;
        }

        const address = server.address();
        const redirectUri = `http://127.0.0.1:${address.port}/oauth2callback`;

        // Exchange authorization code for access & refresh tokens
        const bodyParams = new URLSearchParams({
          client_id: clientId,
          code,
          code_verifier: verifier,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
        });
        if (clientSecret) {
          bodyParams.set('client_secret', clientSecret);
        }

        const tokenResp = await fetch(GOOGLE_TOKEN_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: bodyParams.toString(),
        });

        const tokenData = await tokenResp.json();
        if (!tokenResp.ok || !tokenData.access_token) {
          const detail = tokenData.error_description || tokenData.error || `HTTP ${tokenResp.status}`;
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(
            renderCallbackHtml({
              success: false,
              title: 'Could Not Complete Sign-In',
              message: `${detail}. Check your OAuth Client ID/Secret in MailDesk Settings and try again.`,
            })
          );
          finish(new Error(`Token exchange failed: ${detail}`));
          return;
        }

        // Fetch Google profile info (email, name, avatar)
        let profile = { email: '', name: '', picture: '' };
        try {
          const profResp = await fetch(GOOGLE_USERINFO_URL, {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
          });
          if (profResp.ok) {
            profile = await profResp.json();
          }
        } catch (_) {
          // Non-fatal; we can still read email from Gmail profile
        }

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(
          renderCallbackHtml({
            success: true,
            title: 'Signed in to MailDesk!',
            message: `${profile.email ? `Connected as <strong>${profile.email}</strong>. ` : ''}You can close this browser tab and return to MailDesk.`,
          })
        );

        const expiresAt = Date.now() + (Number(tokenData.expires_in) || 3600) * 1000;
        finish(null, {
          tokens: {
            access_token: tokenData.access_token,
            refresh_token: tokenData.refresh_token || '',
            token_type: tokenData.token_type || 'Bearer',
            scope: tokenData.scope || SCOPES.join(' '),
            expires_at: expiresAt,
          },
          profile: {
            email: profile.email || '',
            displayName: profile.name || '',
            avatarUrl: profile.picture || '',
          },
        });
      } catch (err) {
        try {
          res.writeHead(500, { 'Content-Type': 'text/plain' });
          res.end('Internal error completing sign-in.');
        } catch (_) {}
        finish(err);
      }
    });

    function finish(err, result) {
      if (settled) return;
      settled = true;
      if (timeoutId) clearTimeout(timeoutId);
      if (activeAuthCleanup === cancel) activeAuthCleanup = null;
      try {
        server.close();
      } catch (_) {}
      if (err) reject(err);
      else resolve(result);
    }

    function cancel(err) {
      finish(err || new Error('Sign-in cancelled.'));
    }
    activeAuthCleanup = cancel;

    server.on('error', (err) => finish(err));

    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const redirectUri = `http://127.0.0.1:${address.port}/oauth2callback`;

      const authParams = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: SCOPES.join(' '),
        code_challenge: challenge,
        code_challenge_method: 'S256',
        access_type: 'offline',
        prompt: 'consent select_account',
        state,
      });
      if (loginHint) {
        authParams.set('login_hint', loginHint);
      }

      const authUrl = `${GOOGLE_AUTH_URL}?${authParams.toString()}`;
      shell.openExternal(authUrl);

      // 5-minute timeout so user has plenty of time for 2FA / phone approval
      timeoutId = setTimeout(() => {
        finish(new Error('Sign-in timed out after 5 minutes. Please try again.'));
      }, 5 * 60 * 1000);
    });
  });
}

async function refreshAccessToken({ clientId, clientSecret, refreshToken }) {
  if (!refreshToken) {
    throw new Error('Session expired and no refresh token is available. Please sign in again.');
  }
  const params = new URLSearchParams({
    client_id: clientId,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });
  if (clientSecret) {
    params.set('client_secret', clientSecret);
  }

  const resp = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });
  const data = await resp.json();
  if (!resp.ok || !data.access_token) {
    const detail = data.error_description || data.error || `HTTP ${resp.status}`;
    const err = new Error(`Failed to refresh Google session: ${detail}`);
    err.code = data.error === 'invalid_grant' ? 'AUTH_REVOKED' : 'TOKEN_REFRESH_FAILED';
    throw err;
  }

  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token || refreshToken,
    token_type: data.token_type || 'Bearer',
    scope: data.scope || '',
    expires_at: Date.now() + (Number(data.expires_in) || 3600) * 1000,
  };
}

module.exports = {
  signInWithGoogle,
  cancelPendingOAuth,
  refreshAccessToken,
  parseCredentialsJson,
};
