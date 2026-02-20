# Netlify File Backup Test App

This project is a **consent-based** file backup app:
- The user explicitly selects a folder in the browser.
- The app reads files from that selected folder only.
- Files are uploaded to a Netlify Function and stored in Netlify Blobs.

> Browsers do not allow websites to automatically access all files on a computer. User permission is required.

## Deploy on Netlify

1. Push this repo to GitHub.
2. Import project in Netlify.
3. Deploy (no build command required for this setup).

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

## Data layout in Netlify Blobs

Each backup session stores blobs as:

- `{sessionId}/files/<relative path>` for each file
- `{sessionId}/manifest.json` after completion

