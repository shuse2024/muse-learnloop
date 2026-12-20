# PWA Guide

The workbench is a zero-dependency static Progressive Web App.

## Run locally

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`.

Opening `index.html` directly also works for the embedded starter course, but browsers restrict some PWA features on `file://` pages. Example-course buttons use `fetch`, so use a local server or import the JSON files manually when opening from disk.

## Publish with GitHub Pages

1. Push this repository to GitHub.
2. Open **Settings → Pages**.
3. Choose **Deploy from a branch**.
4. Select branch `main` and folder `/ (root)`.
5. Wait for deployment, then open `https://<owner>.github.io/<repository>/`.

The app shell is at the repository root so the Pages URL opens the workbench directly.

## Install

- **Android / Chrome:** open the Pages URL and use the install prompt or browser menu.
- **iPhone / iPad Safari:** open the Pages URL, tap Share, then **Add to Home Screen**.
- **Desktop Chrome / Edge:** use the install icon in the address bar or the in-app install button when shown.

The same codebase can later be wrapped with Capacitor if App Store or Google Play distribution, native notifications, or native file access become necessary.

## Offline behavior

`sw.js` caches:

- HTML, CSS and JavaScript app shell.
- Manifest and icon.
- Four example course packs.

Navigation falls back to the cached `index.html` when offline. Same-origin files use stale-while-revalidate so updates can arrive without blocking the current session.

Learner state is not in the service-worker cache. It remains in `localStorage` and survives normal app updates, but clearing site data deletes it. Export a learner backup before changing devices or clearing browser data.

## Privacy

- No account is required.
- No analytics or tracking code is included.
- No learner state is uploaded.
- Public visitors get their own browser-local demo state.
- Course packs are safe to share; learner backups are private.

## Known limits

- The icon is SVG. Some older browsers or iOS versions may use a generic home-screen icon.
- There is no cross-device sync in the PWA itself; use exported JSON and a private Git repository.
- There are no push notifications. Reminders should be handled by an external scheduler or a future native wrapper.
- Browser storage quotas and eviction policies vary by platform.
