# Coding Standards

Read by the **reviewer** (and by the implementer when unsure). Kept out of `CLAUDE.md` on purpose, so that
it doesn't crowd the implementer's context. `/scaffold` adapts this file to the chosen stack.

Rule of thumb: when a rule here is broken twice, turn it into a lint rule, type or test, then delete it from this file.
Prose is the weakest enforcement.

## Design

- Prefer **deep modules**: a small interface hiding a lot of behaviour. Test at that interface.
- Use the domain terms from the `CLAUDE.md` glossary for names of files, types and functions.
- No speculative generality: no options, hooks or abstractions the ticket doesn't need.
- One reason to change per module. If a change touches many files for one idea, the design is wrong.
- Make illegal states unrepresentable with types (discriminated unions over boolean flags).

## Code

- TypeScript `strict`. No `any`, no non-null `!` without a comment explaining why it's safe.
- No comments restating the code. Comments explain *why*, never *what*.
- No empty `catch`, no swallowed promises. Errors are handled or surfaced to the user.
- No dead code, no commented-out code, no leftover `console.log`.
- Side effects at the edges; pure logic in the middle, where tests are cheap.

## Tests

- Test behaviour through public interfaces; never test private functions or mock internal collaborators.
- Mock only at system boundaries (network, clock, storage) and only when the real thing is impractical.
- No tautological tests: expected values come from the spec or a worked example.
- One behaviour per test; the test name reads like a requirement.

## Smell baseline (reviewer: always judgement calls, the rules above override)

Mysterious name · duplicated code · feature envy · data clumps · primitive obsession ·
repeated switches · shotgun surgery · divergent change · speculative generality ·
message chains · middle man.

## Stack-specific

- **React:** function components and hooks only. Keep state close to where it's used. Never compute derived state in `useEffect`:
  compute it in render or in `domain`. Screens read view models from `app` hooks; no Dexie calls in components.
- **Domain purity:** `domain/*` imports nothing from React, Dexie or the browser, and never calls `Date.now()`: time comes in as a parameter.
- **Dates:** all week/day maths go through `domain/week`. No ad-hoc `getDay()` arithmetic elsewhere. Local time zone, Monday-based weeks.
- **Dexie:** schema changes only via a new `db.version(n)` with an upgrade function, plus a matching export `schema` bump and import upgrade.
  Multi-record writes use a transaction.
- **Tailwind:** use design tokens (theme colours, radii, spacing) from `tailwind.config`, never raw hex in components. Dark mode via
  `prefers-color-scheme`. Category colours come from the fixed palette by `ColorKey`.
- **Accessibility:** real `<button>`/`<input>`/`<label>`. Icon-only buttons get `aria-label`. Targets ≥ 44 px. No information by colour alone
  (tiles carry the category name).
- **Strings:** user-facing text lives in one `strings` module (English), so translation later is a single file.
- **Tests:** Vitest for `domain` and `store` (with `fake-indexeddb`). Playwright for flows with `page.clock` and `@axe-core/playwright`.
  Select by role and accessible name, not CSS classes or test ids, unless there is no accessible name.
