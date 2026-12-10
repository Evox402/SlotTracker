# SPEC: SlotTracker

> Design at project setup. Frozen after the MVP: later decisions go to `docs/adr/`. Living behaviour
> is documented by the tests and the `verify-app` feature map, not by this file.

## Summary
SlotTracker is a local-only mobile PWA (see `docs/PRD.md`). Once a week the user plans how many slots each
category gets. During the week the home screen shows how they're doing and one tile per category with
slots left, and one tap starts a timed slot. All logic about weeks, plans, locks, expiry, pace and timers
is pure and derived from a small set of stored records.

## Architecture

```mermaid
graph TD
  UI[ui: screens + components] -->|reads view models| Q[app: queries & commands]
  Q --> D[domain: pure rules]
  Q --> S[store: Dexie repository]
  Q --> K[clock: now()]
  UI --> A[alert: vibrate/sound]
  S --> IDB[(IndexedDB)]
```

Data flows one way. The **store** holds raw records. **Queries** load them and run the **domain** with
`now` from the **clock** to build view models (for example `WeekView`). **Commands** check a domain rule
and then write to the store. The UI re-renders reactively when the store changes (Dexie live queries), and
a 1 s tick re-renders only while a slot is running.

## Modules

| Module | Responsibility | Interface (shapes) | Hides |
|---|---|---|---|
| `domain/week` | Calendar maths in local time | `weekStartOf(date): WeekKey` (`"YYYY-MM-DD"`, a Monday) · `daysLeft(now): 1..7` (today counts) · `dayIndex(date): 0..6` · `isSunday(now)` · `nextWeek(key)` / `prevWeek(key)` | DST, time zones, ISO weekday quirks |
| `domain/rules` | Everything about plans and slots, as pure functions over records | `weekView(input: {plan?, slots, categories, now, settings}): WeekView` · `canStart(…)`, `canEditPlan(…)`, `canAddBonus(…)`, `canDeleteCategory(…)` → `Ok \| {reason}` · `recap(plan, slots): Recap` · `timerState(slot, now): {remainingSec, overtime: boolean}` | How open, done, expired, lock and pace are derived |
| `store` | Persistence and backup | `Store` with `categories.*`, `plans.get/put`, `slots.start/finish/cancel/adjustLength/listForWeek/running`, `settings.get/put`, `exportJson(): string`, `importJson(text): Result` | Dexie schema, versions and migrations, the export format |
| `app` | Glue: queries (hooks returning view models) and commands (validate with `rules`, then write to `store`) | `useWeekView()`, `useCategories()`, `useRunningSlot()`, `startSlot(categoryId)`, `finishSlot()`, `savePlan(…)`, … | Wiring, live queries, the tick |
| `clock` | Current time, swappable in tests | `now(): Date` | `Date.now` |
| `alert` | Signal "time's up" while in the foreground | `timeUp(): void` (vibrate + short sound, once per slot) | Browser API differences |
| `ui` | Screens: Setup, Week (home), Timer, Plan, Categories, Settings; tab bar; theme | React components | Layout, Tailwind tokens |

Rule of thumb: if a behaviour can be stated without a screen, it lives in `domain/rules` and is unit-tested there.

## Data Model
Stored in IndexedDB via Dexie (`db` version 1). Lock state, open/expired counts and pace are **not stored**.
They are derived (ADR 0001).

```ts
type ColorKey = 'blue' | 'green' | 'amber' | 'red' | 'purple' | 'teal'; // fixed AA-safe palette

interface Settings { id: 'settings'; defaultLengthMin: number /*60*/; maxPerCategory: number /*3*/; setupDone: boolean }

interface Category {
  id: string; name: string; color: ColorKey; items: string[] /* ≤5 */; order: number;
  archivedAt?: string; // soft delete, so past weeks still show the name
}

interface WeekPlan {
  weekStart: WeekKey;                       // primary key
  allocations: Record<string, number>;      // categoryId -> planned slots (≤ maxPerCategory)
  bonus: Record<string, number>;            // categoryId -> bonus slots added
}

type SlotRecord = {
  id: string; categoryId: string; weekStart: WeekKey; // week it was STARTED in
  startedAt: string; lengthMin: number;               // ISO timestamp; length adjustable while running
} & ( { status: 'running' }
    | { status: 'done'; endedAt: string }
    | { status: 'cancelled'; endedAt: string } );
```

Derived rules (in `domain/rules`):
- **open(c)** = allocations[c] + bonus[c] − done(c) − (running in c ? 1 : 0)
- **locked** = some SlotRecord of that week exists, of any status
- **expired** = open slots of a week whose end has passed
- **pace** = { left: Σopen, daysLeft }
- **day dot** = a done slot, on the local day of its `endedAt`
- At most one record has `status: 'running'`.

**Export format:** `{ app: 'slottracker', schema: 1, exportedAt, settings, categories, plans, slots }`.
Import validates the whole file (schema version, shapes, references), then replaces all data in one
transaction. On any error nothing is changed.

**Migrations:** Dexie version bumps with upgrade functions. The export `schema` number is bumped with them,
and import upgrades older exports.

## Test Seams

| Seam | Tested with | Catches | Misses |
|---|---|---|---|
| `domain/week` + `domain/rules` (pure) | Vitest, fixed dates, table tests incl. DST weeks | Rule errors: limits, lock, bonus, expiry, pace, timer maths, week rollover, midnight-Sunday rule | Persistence, rendering |
| `store` (repository) | Vitest + `fake-indexeddb` | Schema, the single-running-slot invariant, export → import round-trip, invalid-import rejection | Real browser storage quirks |
| UI flows (whole app) | Playwright on the preview build, `page.clock` for time, 390×844 + 1280×800, `@axe-core/playwright` | Wiring, navigation, reload persistence, offline, a11y, what the user sees | Exhaustive rule combinations (covered by the domain tests) |

No component-level unit tests by default. A component gets a Testing Library test only when it has
non-trivial logic that isn't in `domain`.

## Verification Strategy
- Automated gates: `npm run check` (lint + typecheck + Vitest), `npm run build`, `npm run test:e2e` (Playwright), CI on every PR.
- Behavioural proof: the validator follows the `verify-app` skill. It serves the production build, drives each acceptance criterion at 390×844 and 1280×800 and uses Playwright clock control for time-dependent criteria (timer, overtime, week rollover, Sunday). It captures a screenshot per criterion.
- Project-specific done gates (copied into `docs/agents/definition-of-done.md`): works offline after first load · installable PWA (Lighthouse) · no axe violations in light and dark · data survives reload.

## Deployment
GitHub Pages at `https://evox402.github.io/SlotTracker/`. Vite `base` is `/SlotTracker/`, and the PWA
scope and start URL match it. A GitHub Actions workflow builds and deploys on every push to `main`. The
service worker auto-updates: a new version activates on the next app start. Human one-time step:
repo Settings → Pages → Source: **GitHub Actions**.

## Design reference
`docs/DESIGN.md` (direction E · Pace + Focus): tokens, screens, states. Prototype source and screenshots are in
`docs/design/`. Requirements in the PRD win over the prototype. Screens map to `ui`: Setup, Week, Timer, Plan, Categories, Settings.

## Decisions
- [ADR 0001: Derive lock, expiry and pace from slot records](adr/0001-derived-week-state.md)
- [ADR 0002: Timer from timestamps, foreground-only alert](adr/0002-timestamp-timer.md)
- [ADR 0003: Local-only data with JSON backup](adr/0003-local-only-data.md)
