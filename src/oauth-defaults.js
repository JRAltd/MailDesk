'use strict';

/**
 * Optional bundled Google Cloud Desktop OAuth credentials for public distribution.
 * Leave empty during local testing (users configure via the in-app wizard or credentials.json).
 * Before building your public verified release, you may set your Desktop OAuth client here
 * (note: Google treats Desktop App client credentials as non-confidential public clients
 * secured by PKCE + loopback redirect URIs).
 */
module.exports = {
  BUNDLED_CLIENT_ID: '',
  BUNDLED_CLIENT_SECRET: '',
  SITE_URL: 'https://maildesk.jraltdinc.us',
  PRIVACY_URL: 'https://maildesk.jraltdinc.us/privacy.html',
  TERMS_URL: 'https://maildesk.jraltdinc.us/terms.html',
  SUPPORT_EMAIL: 'admin@jraltdinc.us',
};
