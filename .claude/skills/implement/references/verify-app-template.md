# Creating the `verify-app` skill (first ticket)

Every later ticket is proven by driving the real app through this skill, so it must work cold, for
an agent that has never seen the app. The first ticket creates it and proves it by running it once; every later ticket uses it for its evidence.

Create `.claude/skills/verify-app/SKILL.md` + `features/` + `scripts/`, grounded in the real repo (no placeholders).

## Frontmatter

```yaml
---
name: verify-app
description: Launch <app>, drive it like a user in a headless browser (at the viewports in docs/DESIGN.md), and capture evidence (screenshots, console errors). Use to prove acceptance criteria, check a UI change, or reproduce a bug.
---
```

## Sections the skill must contain

1. **Launch**: the exact command that starts the app for verification (prefer `npm run build && npm run preview`
   on a fixed port, e.g. 4173, so the service worker and production build are tested), started in the background,
   and how to tell it's ready (poll the URL until it returns 200). Include the matching teardown.
2. **Doctor**: one read-only check, "is this instance worth driving?": port answers, page title is right,
   no console errors on load. Run it first, and again whenever something looks off.
3. **Drive**: a reusable Playwright helper, `scripts/drive.mjs`, that takes a flow name and a viewport
   (the viewports listed in `docs/DESIGN.md`: `mobile` 390×844 with `isMobile`/`hasTouch`, `desktop` 1280×800,
   both with **`deviceScaleFactor: 1`**, so a mobile screenshot is 390 px wide, not ~1100 px; device presets like
   `devices['Pixel 5']` set 2.75), runs the flow, saves **viewport-sized** screenshots (no `fullPage` unless a
   criterion is about content below the fold) to the
   evidence dir given as an argument, collects console errors and failed requests, and prints a JSON summary.
   Use stable selectors (roles, labels, `data-testid`), never coordinates.
4. **Evidence**: what to capture per acceptance criterion (the action plus the resulting state, not only the
   final screen; side effects like stored data after reload). Evidence goes to `.agent/<N>/evidence/`, and
   file names say which criterion they prove (`ac1-mobile.png`).
5. **Cleanup**: stop only the processes this skill started (save and kill the PID, never by name).
   Evidence survives cleanup.
6. **Helpers**: every script is executable and its invocation is shown in the skill body.

## Browser in cloud sessions

Chrome for Testing is preinstalled (`$CHROME_PATH`). In `drive.mjs`, try Playwright's own Chromium first
and fall back to `executablePath: process.env.CHROME_PATH`. Note in the skill which one worked here, so later runs
don't have to rediscover it. `npx playwright install chromium` may or may not be reachable from the sandbox.

## Feature map: `features/`

`features/README.md` is the index. Add one file per user-facing feature, with these H2s: **What it is**,
**How to get there (user's view)**, **Driving it** (flow name + steps in `drive.mjs`), **Proof**
(the observable end state), **Gotchas**. It starts with the walking skeleton's single feature.
Each ticket that changes user-facing behaviour updates or adds its feature file (that's a definition-of-done
gate). The map plus the tests are the **living spec**.

## Proving it (mandatory before reporting done)

Run the skill's own instructions end to end once: launch → doctor → drive the mapped feature at every
viewport in DESIGN.md → evidence → cleanup. Then confirm the evidence still exists. A skill that was never executed is a draft.
