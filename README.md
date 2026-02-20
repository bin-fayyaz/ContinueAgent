# Netlify File Backup Test App

This project is a **consent-based** file backup app:
- The user explicitly selects a folder or files in the browser.
- The app reads only what the user selected.
- Files are uploaded to a Netlify Function and stored in Netlify Blobs.

> Browsers do not allow websites to automatically access all files on a computer. User permission is required.

## Why your buttons may have looked like they did nothing

`Grant Folder Access` uses the File System Access API, which works only in supported Chromium browsers and secure contexts.
If your browser/context does not support it, use **Pick Files (Fallback)**.

## Deploy on Netlify

1. Push this repo to GitHub.
2. Import project in Netlify.
3. Deploy (no build command required for this setup).
4. Open your deployed site and test backup flow.

## Local setup

```bash
npm install
npm run check
```

For full local function emulation, use Netlify CLI:

```bash
npm install -g netlify-cli
netlify dev
```

Then open `http://localhost:8888`.

## API endpoint

By default, the UI posts to `/.netlify/functions/backup`.
If you are testing against another backend host, set the **API base URL** field in the UI.

## Data layout in Netlify Blobs

Each backup session stores blobs as:

- `{sessionId}/files/<relative path>` for each file
- `{sessionId}/manifest.json` after completion
