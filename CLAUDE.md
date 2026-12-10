# SlotTracker

Mobile PWA that fights decision fatigue: plan a few time slots per week across a few categories, then start one with a single tap.

## Commands
- `npm ci`: install. `npm run dev`: dev server (http://localhost:5173/SlotTracker/).
- `npm run check`: lint + typecheck + unit tests (Vitest, `TZ=Europe/Berlin` for DST tests). Run before every commit.
- `npm run build`: typecheck + production build to `dist/` (with the service worker).
- `npm run preview`: serve `dist/` on http://localhost:4173/SlotTracker/.
- `npm run test:e2e`: Playwright at 390×844 and 1280×800 (builds and serves the preview itself; uses `$CHROME_PATH` if set, else run `npx playwright install chromium`).
- Verification: the `verify-app` skill (`.claude/skills/verify-app/`), which launches the production build, drives the feature map and captures evidence.

## Architecture
See `docs/PRD.md` (what), `docs/SPEC.md` (design at setup, frozen), `docs/adr/` (decisions since), `docs/PLAN.md`
(tickets) and `docs/design/` (look: direction E, screenshots + tokens). Key modules:
- `domain/week`, `domain/rules`: pure logic (weeks, plans, lock, expiry, pace, timer). Most tests live here.
- `store`: Dexie repository + JSON export/import. Week state is derived, never stored (ADR 0001).
- `app`: hooks (view models) and commands. `clock` and `alert` are the side-effect edges. `ui`: screens.
Local-only data, no backend (ADR 0003). Timer computed from timestamps (ADR 0002).

## Glossary
- **Slot**: one committed block of time (default 60 min) tied to a category, not to a day.
- **Category**: named, coloured area (max 6, fixed palette) with 0–5 items.
- **Item**: reminder entry in a category. Not tied to slots, not tracked.
- **Week**: Monday 00:00 – Sunday 23:59 local time. `WeekKey` = the Monday's date `YYYY-MM-DD`.
- **Plan**: slots per category for one week (max per category, default 3).
- **Lock**: a week's plan is locked once any slot of that week was started.
- **Running slot**: started, has a timer. Ends with Done (counts) or Cancel (given back).
- **Open / expired slot**: planned and not done. Expired once its week has ended.
- **Bonus slot**: extra slot added after all planned slots of the week are done.
- **Pace**: slots left vs. days left (today counts).
- **Recap**: last week's done/planned per category, shown when planning.

## Workflow
- Tickets are GitHub issues. **Use `scripts/tracker.sh` for all issue/PR work** (`gh issue`/`gh pr` fail in
  cloud sessions because GraphQL is blocked). Conventions: `docs/agents/tracker.md`.
- New project: `/brainstorm` → `/design` → `/scaffold`, each in a fresh session, each ending with a PR to merge.
  Then `/feature` (new feature, `/design #N` if it changes screens) · `/implement [#N]` (one ticket → PR).
- UI work follows `docs/DESIGN.md` (screens, states, viewports) and the screenshots and source in `docs/design/`;
  tokens come from the theme.
- Done means passing `docs/agents/definition-of-done.md`: test-first, every acceptance criterion proven in the
  running app with evidence, review triaged. No gate is optional.
- Repo creation, default branch, Pages and secrets are human steps; agents can't change repo settings.

## Gotchas
- PRD beats the prototype in `docs/design/` wherever they differ.
- Time-dependent behaviour (timer, rollover, Sunday) is tested with an injected `clock` (unit) and `page.clock` (E2E). Never real waits.
