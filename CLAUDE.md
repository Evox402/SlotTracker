# SlotTracker

Mobile PWA that fights decision fatigue: plan a few time slots per week across a few categories, then start one with a single tap.

## Commands
- `npm run dev`: Vite dev server on `http://localhost:5173/SlotTracker/`, with the Agentation toolbar for `/design review`.
- `npm run check`: lint + typecheck + Vitest (domain, store). Run before every commit.
- `npm run build`: typecheck + production build into `dist/` (bundle budget 200 kB gzipped).
- `npm run test:e2e`: Playwright at 390×844 against the production build on `:4173` (builds and serves it itself).
- `npm run preview`: serve `dist/` on `http://localhost:4173/SlotTracker/`.
- Verification (evidence per criterion): the `verify-app` skill (`.claude/skills/verify-app/`).
- Cloud sessions: `CHROME_PATH` is already exported; Playwright uses it.

## Architecture
See `docs/PRD.md` (what), `docs/SPEC.md` (design at setup, frozen), `docs/adr/` (decisions since), the GitHub issues
(two tickets: #14 core loop, then #15 full week) and `docs/design/` (look: direction E, screenshots + tokens). Key modules:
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
- Tickets are GitHub issues, or `docs/tickets/` files with the local tracker. **Use `scripts/tracker.sh` for all
  issue/PR work** (`gh issue`/`gh pr` fail in cloud sessions because GraphQL is blocked). Conventions:
  `docs/agents/tracker.md`.
- New project: `/brainstorm` → `/design` → `/scaffold`, each in a fresh session, each ending with a PR to merge.
  Then `/feature #N` (feature issue → change file + tickets; `/design #M` if it changes screens) ·
  `/implement [#N]` (one ticket per session: build, prove, one review → PR) ·
  `/design review` (your visual comments on the running app → changes; web, desktop app and terminal).
- UI work follows `docs/DESIGN.md` (screens, states, viewports) and the screenshots and source in `docs/design/`;
  tokens come from the theme.
- Done means passing `docs/agents/definition-of-done.md` and `docs/agents/project-gates.md`: test-first, every acceptance criterion proven in the
  running app with evidence, one fresh review triaged. No gate is optional.
- Living docs: `docs/PRD.md`, `docs/SPEC.md`, `docs/DESIGN.md`, `docs/adr/`. Feature specs: `docs/changes/`
  (frozen when done). Issues hold work orders only, never the spec.
- Files listed in `.claude/workflow-files` come from ai-dev-workflow (version: `.workflow-version`). Don't edit them here;
  `scripts/workflow.sh update` replaces them.
- Repo creation, default branch, Pages and secrets are human steps; agents can't change repo settings.

## Gotchas
- PRD beats the prototype in `docs/design/` wherever they differ.
- Time-dependent behaviour (timer, rollover, Sunday) is tested with an injected `clock` (unit) and `page.clock` (E2E). Never real waits.
