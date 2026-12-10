# First run: categories, shell, storage, offline

## What it is
With no data the app opens on "Create your categories". The user types a name, taps Add and sees it listed (stored in
IndexedDB). "Next" (enabled with at least one category) opens the plan step; saving the plan opens the 3-tab shell (Week, Categories,
Settings), see plan-week.md. Settings shows `Storage: persistent` or `Storage: may be cleared` (result of
`navigator.storage.persist()` at start). The app follows the system light/dark setting, is an installable PWA and works
offline after the first load.

## How to get there (user's view)
Open `http://localhost:4173/SlotTracker/` with empty storage. Tap "+ New category", type a name, tap "Add category". After "Next" and "Plan N slots",
use the bottom tabs.

## Driving it
- `drive.mjs first-run <viewport> <dir>`: empty screen, add "Reading", reload; screenshots `ac1-empty`, `ac1-added`, `ac1-after-reload`.
- `drive.mjs shell <viewport> <dir> [--scheme dark]`: add a category, Next, visit each tab; screenshots `shell-week|categories|settings`; waits for the storage line.
- `drive.mjs offline <viewport> <dir>`: wait for the service worker to control the page, go offline, reload, add "Offline read"; screenshots `offline-reload`, `offline-added`.

## Proof
- "Reading" is listed right after Add and again after a reload (`ac1-after-reload`), still on the setup screen.
- Shell shows exactly three tabs; Settings contains the storage line.
- Dark scheme: page background `#111214`; light: `#EEF2F7`.
- Offline reload renders the setup heading, and adding a category still works.

## Gotchas
- Each drive run uses a fresh browser context, so IndexedDB starts empty.
- Chromium in headless mode may report `may be cleared`; either text is valid.
- The base path is `/SlotTracker/`; `http://localhost:4173/` alone is a 404 page.
- Do not run drive flows while `npm run test:e2e` is starting its own server on the same port.
