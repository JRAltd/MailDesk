# MailDesk

A native-feeling Windows desktop Gmail client built with Electron and the **official Google Gmail API** + **System-Browser OAuth 2.0** (full phone 2FA and Passkey support — never blocked by Google's embedded-browser restriction).

## Features

- **Official Google Sign-In (System Browser OAuth 2.0 + PKCE)** — Signs in through your default Chrome or Edge browser with full 2FA/Passkey support. OAuth tokens and secrets are encrypted at rest with **Windows DPAPI** (`safeStorage`).
- **Gmail-Style Desktop Interface** — Familiar Compose pill, Primary / Promotions / Social / Updates tabs, Starred / Sent / Drafts / All Mail / Spam / Trash + your real Gmail custom labels, full Gmail search operators (`from:`, `has:attachment`, etc.), collapsible thread reader with safe HTML rendering and attachment downloads, and a floating bottom-right Compose/Reply/Forward window with file attachments.
- **Multi-Account Sidebar** — Add multiple Gmail accounts with custom labels, accent colors, synced Google profile avatars, per-account unread badges, and instant switching (`Ctrl+1..9`).
- **System Tray & Close-to-Tray** — Closing the window hides MailDesk to the Windows system tray while polling in the background for new emails.
- **Windows Taskbar Unread Badge & Native Toast Notifications** — Live unread count overlaid on the taskbar icon, unread tray dot, and clickable Windows notifications that jump straight to new emails.

## One-Time Google Cloud OAuth Setup (~2 minutes)

MailDesk includes a guided in-app setup wizard on first launch:
1. Open [Google Cloud Console](https://console.cloud.google.com/) and create (or pick) a project.
2. Enable the **Gmail API**.
3. Under **Google Auth Platform → Audience**, add your Gmail address(es) under **Test users** (no Google verification needed for personal/testing use).
4. Under **Google Auth Platform → Clients → Create Client**, choose **Desktop app** and download the `client_secret_*.json` file.
5. In MailDesk, click **Import Google credentials.json** (or paste the Client ID & Secret), then click **Sign in with Google**.

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `C` or `Ctrl + N` | Compose new email |
| `/` | Focus search bar |
| `E` | Archive open conversation |
| `#` | Delete open conversation |
| `R` | Reply to open conversation |
| `Esc` | Back to inbox / close modal |
| `Ctrl + Enter` | Send email in composer |
| `Ctrl + 1..9` | Switch Gmail accounts |
| `Ctrl + Shift + B` | Collapse / expand account rail |
| `Ctrl + Shift + N` | Add a new Gmail account |
| `Ctrl + R` | Check for new mail |
| `Ctrl + ,` | Open Settings |
| `Ctrl + Q` | Quit MailDesk completely |

## Development & Building

```powershell
npm install
npm start       # Run in dev mode
npm run dist    # Build Windows NSIS installer in dist/
```
