# Google OAuth Verification Checklist for MailDesk

This checklist walks through everything needed to move **MailDesk** from Google Cloud **Testing** mode to **Production** (publicly verified for all Gmail users).

---

## 1. Host the Website (`docs/`) on `https://maildesk.jraltdinc.us`

The static website in `docs/` (`index.html`, `privacy.html`, `terms.html`, `styles.css`, `assets/icon.png`, `CNAME`) is deployed via GitHub Pages from `main` → `/docs`.

### DNS Setup in Cloudflare
Add a `CNAME` record for `jraltdinc.us`:
- **Type:** `CNAME`
- **Name:** `maildesk`
- **Target:** `jraltd.github.io`
- **Proxy status:** DNS only (grey cloud — allows GitHub Pages to provision HTTPS cleanly)

---

## 2. Verify Domain Ownership in Google Search Console

1. Open [Google Search Console](https://search.google.com/search-console) signed into the **same Google account** that owns your Google Cloud project.
2. Confirm your existing `jraltdinc.us` Domain property shows **Ownership verified** (this covers `maildesk.jraltdinc.us` automatically).

---

## 3. Configure Google Auth Platform (Branding & Scopes)

Open [Google Auth Platform](https://console.cloud.google.com/auth/overview) in your Google Cloud project:

1. **Branding**:
   - App name: `MailDesk`
   - User support email: `admin@jraltdinc.us`
   - App logo: upload `assets/icon.png`
   - Application home page: `https://maildesk.jraltdinc.us`
   - Application privacy policy link: `https://maildesk.jraltdinc.us/privacy.html`
   - Application terms of service link: `https://maildesk.jraltdinc.us/terms.html`
   - Authorized domain: `jraltdinc.us`
   - Developer contact email: `admin@jraltdinc.us`
2. **Data Access (Scopes)**:
   - Confirm only these scopes are listed:
     - `openid`
     - `email`
     - `profile`
     - `https://www.googleapis.com/auth/gmail.modify`
3. **Audience**:
   - Click **Publish App** to move from Testing to Production, then proceed to **Verification Center**.

---

## 4. Record the Demo Video (Unlisted YouTube Video)

Google's Trust & Safety team requires a short (~1–2 minute) English screen recording showing:
1. Opening **MailDesk** on Windows.
2. Clicking **Sign in with Google** → your browser opens the Google OAuth consent screen.
   - **Important:** Make sure the **browser address bar is visible** showing your exact `client_id` parameter, and scroll so the requested Gmail permission is clearly visible.
3. Approving consent → returning to **MailDesk** automatically.
4. Demonstrating why `gmail.modify` is needed:
   - Viewing your Inbox & opening a thread.
   - Archiving or starring a conversation.
   - Composing and sending a test email.
5. Upload to YouTube as **Unlisted** and paste the link into Google's Verification Center form.

---

## 5. Scope Justification Text (Copy & Paste for Verification Form)

> MailDesk is a standalone, local-only Windows desktop email client (built with Electron) that connects directly from the user's computer to Google's Gmail API. It requires `https://www.googleapis.com/auth/gmail.modify` so users can read their inbox and threads, search emails, receive local desktop unread badges/notifications, archive/star/trash/mark read or unread, save drafts, and compose/reply to emails. MailDesk has no external backend server; all API calls go directly from the user's Windows PC to Google over HTTPS, and OAuth tokens are encrypted locally via Windows DPAPI (`safeStorage`).

---

## 6. Complete the Annual CASA Tier 2 (AL1) Security Assessment

After Google approves your branding and scope justification, Google will send you instructions to complete a **CASA Tier 2 (Assurance Level 1)** assessment through an authorized App Defense Alliance (ADA) lab:
- Choose an ADA lab (e.g., TAC Security, Bishop Fox, Leviathan, etc. — typically \$500–\$1,000/year).
- Provide your local-only architecture summary and MailDesk build/documentation as requested by the lab.
- Once the lab submits your **Letter of Validation (LoV)** to Google, your OAuth verification is approved for public production use!

---

## 7. Bundle Your Verified Client ID Before Public Release

Once verified, open `src/oauth-defaults.js`, set `BUNDLED_CLIENT_ID` (and `BUNDLED_CLIENT_SECRET` from your Desktop OAuth client JSON), and run:

```powershell
npm run dist
```

End-users installing `dist/MailDesk-Setup-1.0.0.exe` will go straight to **"Sign in with Google"** with zero developer setup!
