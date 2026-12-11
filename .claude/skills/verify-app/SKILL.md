---
name: verify-app
description: Launch SlotTracker (production build on :4173), drive it like a user in headless Chromium at the 390×844 mobile viewport from docs/DESIGN.md, and capture evidence (screenshots, console errors, failed requests). Use to prove acceptance criteria, check a UI change, or reproduce a bug.
---

# verify-app

Proves the app by driving the **production build** (service worker and `base: /SlotTracker/` included), the way a
user would. The only viewport in `docs/DESIGN.md` is **mobile 390×844** (`isMobile`, `hasTouch`, `deviceScaleFactor: 1`).
Feature map (what each flow proves): [features/README.md](features/README.md).

All commands run from the repo root. `$S` = `.claude/skills/verify-app/scripts`.

## 1. Launch
```bash
S=.claude/skills/verify-app/scripts
$S/launch.sh        # npm run build, then vite preview on :4173 in the background; PID in .agent/preview.pid
```
Ready when `http://localhost:4173/SlotTracker/` answers 200 (the script polls for up to 20 s).

## 2. Doctor (read-only; run first, and again whenever something looks off)
```bash
node $S/doctor.mjs      # port answers, page title "SlotTracker", no console errors on load → "doctor: ok"
```

## 3. Drive
```bash
node $S/drive.mjs <flow> mobile .agent/<N>/evidence      # flows: setup | planning | slot | pwa | rollover | sunday | bonus | backup
```
Each flow starts from empty storage in a fresh browser context, with the time fixed by `page.clock` to
**Thursday 2026-12-10 12:00 (Europe/Berlin)** and `navigator.vibrate` stubbed to count calls. It saves viewport-sized
screenshots named after the criterion (`p3-ac6-done-mobile.png`), and prints JSON: `shots`, `notes` (checked facts such as
`vibrations`, `storage`, `installabilityErrors`), `consoleErrors`, `failedRequests`, `error`. Exit code is non-zero on
any error or console error. Selectors are roles and accessible names, never coordinates.

## 4. Evidence
Per acceptance criterion capture the action *and* the resulting state, plus what must survive a reload (flows reload mid-way).
Name files after the criterion (`p<part>-ac<n>-<what>-mobile.png`). Open at least one screenshot per criterion with the Read tool and
compare UI with `docs/design/screens/*.png`. Non-UI criteria: command output or test name. Console errors and failed requests must be empty.

## 5. Cleanup
```bash
$S/cleanup.sh       # kills only the preview PID saved by launch.sh; evidence stays
```

## Browser in cloud sessions
`drive.mjs` and `doctor.mjs` try Playwright's own Chromium first and fall back to `$CHROME_PATH` (`/usr/bin/google-chrome`).
Here the fallback is what works (Playwright's downloaded browser is not installed); no `playwright install` needed.

## Automated gates are separate
`npm run check`, `npm run build`, `npm run test:e2e` (the e2e suite builds and serves on :4173 itself, so stop the
verify preview first or it will be reused: that is fine, it's the same build).
