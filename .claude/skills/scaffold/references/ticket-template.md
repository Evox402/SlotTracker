# Ticket templates

Titles: imperative and user-visible ("Add an item to the wheel", not "Create WheelStore").
Use the glossary terms from `CLAUDE.md`. No file paths, because they go stale.

## Standard ticket body

```markdown
**Blocked by:** #1, #4        ← or "None". Keep this exact format: `tracker.sh frontier` parses it.
**Milestone:** M2 <name>
**Spec:** docs/SPEC.md#<section>

## What to build
<End-to-end behaviour from the user's point of view, 2–5 sentences.>

## Acceptance criteria
- [ ] WHEN <situation/action> THEN <observable result>
- [ ] WHEN <edge case / error> THEN <observable result>

## How to verify
<What the validator does in the running app to prove each criterion: flow, viewport(s), data setup,
what the screenshot or output must show. Plus which seam gets the automated tests.>

## Notes
<Constraints, decisions from the brainstorm, risks. Optional.>
```

## Ticket #1: walking skeleton (always first, always this shape)

```markdown
**Blocked by:** None
**Milestone:** M1 Walking skeleton
**Spec:** docs/SPEC.md

## What to build
The thinnest deployable version of the app: it opens, shows <the first real screen with one trivial
real behaviour from story 1>, and is wired to every quality gate and to deployment. Every later
ticket relies on this harness to test and verify itself.

## Acceptance criteria
- [ ] WHEN the app is opened THEN <first screen> renders with <trivial behaviour> working.
- [ ] WHEN `npm run check` runs THEN lint, typecheck and unit tests run and pass, with at least one
      real test at the first agreed seam (written test-first).
- [ ] WHEN `npm run test:e2e` runs THEN a Playwright test drives the trivial behaviour at desktop and
      mobile viewports and passes.
- [ ] WHEN a PR is opened THEN CI runs check + build + e2e and is green.
- [ ] WHEN the `verify-app` skill is followed THEN it launches the app, passes its doctor check, drives the
      feature in its feature map, captures screenshots and cleans up (proven by running it once).
- [ ] WHEN main is updated THEN the app deploys to <target> (or the deploy workflow is ready and the
      human step is documented in the PR).
- [ ] <PWA only> WHEN loaded in a browser THEN the manifest is valid and the service worker registers.
- [ ] CLAUDE.md `## Commands` lists dev, check, build, test:e2e and the verify-app skill.

## How to verify
Validator runs all gates fresh, follows verify-app end to end, and attaches desktop + mobile screenshots
and the CI run. The coder follows `.claude/skills/implement/references/verify-app-template.md` to
create the skill.
```
