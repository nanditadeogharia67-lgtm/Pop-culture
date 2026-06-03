# 🔥 DesiPulse

Your daily dose of India's pop culture & trends — Bollywood, OTT, viral moments, memes, music, celebs and sports buzz. Headlines are pulled **live in your browser** from Google News India RSS feeds (no API keys, no backend), so the page refreshes itself with fresh stories every day.

## What's inside

- `index.html` — markup
- `styles.css` — modern dark UI (India-inspired gradient)
- `app.js` — fetches + parses the live feeds and renders the cards
- `vercel.json` — static hosting config

Pure static site. **No build step, no dependencies.**

## Run it locally

Just open `index.html` in your browser. (Double-click it, or right-click → Open With → your browser.)

> If feeds don't load when opening the file directly, it's because the public CORS proxies occasionally throttle. Hosting it (e.g. on Vercel) is more reliable than `file://`.

## Deploy to Vercel

You don't need Node or the Vercel CLI. Pick whichever is easiest:

### Option A — Drag & drop (fastest)
1. Go to https://vercel.com/new
2. Choose **"Deploy"** → look for the drag-and-drop / "Upload" option, or use the Vercel **"Import"** flow.
3. Drag this whole `Pop Culture` folder in.
4. Click **Deploy**. You'll get a live `*.vercel.app` URL in ~20 seconds.

### Option B — Git import (best for updates)
1. Create a new repo on GitHub and upload these files (GitHub's web "Upload files" works fine — no git CLI needed).
2. Go to https://vercel.com/new → **Import** your repo.
3. Framework preset: **Other** (it's plain static). Leave build settings empty.
4. **Deploy.** Every future push auto-redeploys.

### Option C — Vercel CLI (if you install Node later)
```bash
npm i -g vercel
vercel        # follow prompts, accept defaults
vercel --prod # promote to production
```

## Customizing

- **Add / change categories:** edit the `CATEGORIES` array in `app.js`. Each entry has an emoji, a gradient, and a `feed` (a Google News search — just change the search text in `GN('...')`).
- **Rebrand:** change the name/tagline in `index.html` and the colors in the `:root` block of `styles.css`.

---
Made for the culture 🇮🇳
