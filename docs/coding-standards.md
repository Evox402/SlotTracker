# Coding Standards

Read by the **reviewer** (and by the coder when unsure). Kept out of `CLAUDE.md` on purpose, so that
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

_Filled by `/scaffold` (e.g. React: state colocated, no derived state in `useEffect`; Tailwind: design tokens only)._
