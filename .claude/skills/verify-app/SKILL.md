---
name: verify-app
description: Launch SlotTracker, drive it like a user in a headless browser (390×844 mobile and 1280×800 desktop), and capture evidence (screenshots, console errors). Use to prove acceptance criteria, check a UI change, or reproduce a bug.
---

# verify-app

Proves behaviour in the **production build** (service worker included), not the dev server. Run everything from the
repo root. Evidence goes to `.agent/<N>/evidence/` (N = ticket number); file names say the criterion they prove
(`ac1-added-mobile-light.png`).

## 1. Launch

```bash
.claude/skills/verify-app/scripts/launch.sh
```

Runs `npm run build`, starts `npm run preview` in the background on **http://localhost:4173/SlotTracker/** (note the
`/SlotTracker/` base path), saves the PID to `.agent/verify-app.pid` and polls the URL until it returns 200.
Needs `npm ci` first on a fresh checkout.

## 2. Doctor (run first, and again whenever something looks off)

```bash
node .claude/skills/verify-app/scripts/doctor.mjs
```

Read-only. Checks: URL answers 200, page title is `SlotTracker`, a heading renders, no console errors on load.
Prints `{"ok":true,...}`; on failure lists `problems` and exits 1. Don't drive an instance that fails the doctor.

## 3. Drive

```bash
node .claude/skills/verify-app/scripts/drive.mjs <flow> <mobile|desktop> .agent/<N>/evidence [--scheme light|dark]
```

Flows: `first-run`, `shell`, `offline`, `plan`, `slot` (see `features/`). `mobile` = 390×844 with touch, `desktop` = 1280×800.
Each run starts with fresh browser storage, saves screenshots named `<step>-<viewport>-<scheme>.png`, and prints one
JSON line `{ok, error, consoleErrors, failedRequests, screenshots}`. Exit code 1 means a step failed or the page
logged console errors / failed requests. Selectors are roles and labels, never coordinates. Add a new flow to the
`flows` object in `drive.mjs` when a ticket adds user-facing behaviour.

Time-dependent behaviour is **not** verified with real waits: use `page.clock` (see the e2e tests in `e2e/`).

## 4. Evidence

Per acceptance criterion capture the action and the resulting state, plus stored data after a reload.
For ticket #1: `ac1-*` (empty, added, after-reload) at both viewports; `shell-*` in light and dark (`--scheme dark`);
`offline-*`. Installability (Lighthouse 13 dropped its PWA category, so this asks Chrome directly via CDP):

```bash
node .claude/skills/verify-app/scripts/installability.mjs | tee .agent/<N>/evidence/installability.json
```

Expects `ok: true`, no `installabilityErrors`, one service worker registered.

Gates (`npm run check`, `npm run build`, `npm run test:e2e`) are run
separately; e2e starts its own server on 4173, so run `cleanup.sh` first.

## 5. Cleanup

```bash
.claude/skills/verify-app/scripts/cleanup.sh
```

Stops only the preview started by `launch.sh` (saved PID, never by name). Evidence is kept.

## Browser in cloud sessions

`drive.mjs` and `doctor.mjs` try Playwright's own Chromium first and fall back to `$CHROME_PATH` (Chrome for Testing,
`/usr/bin/google-chrome`). In the cloud sandbox used for ticket #1 the bundled browser is not installed, so the
**`$CHROME_PATH` fallback is what works**. `playwright.config.ts` does the same for the e2e suite.

## Feature map

`features/README.md` indexes one file per user-facing feature. Update or add the feature file in every ticket that
changes user-facing behaviour.
