# Ticket templates

Titles: imperative and user-visible ("Add an item to the wheel", not "Create WheelStore").
Use the glossary terms from `CLAUDE.md`. No file paths, because they go stale.

## Standard ticket body

```markdown
**Blocked by:** #1, #4        ← or "None". Keep this exact format: `tracker.sh frontier` parses it.
**Milestone:** M2 <name>
**Spec:** docs/SPEC.md#<section>
**Design:** docs/DESIGN.md#<screen> (states: populated, empty, error)   ← or "None" for non-UI tickets

## What to build
<End-to-end behaviour from the user's point of view, 2–5 sentences.>

## Acceptance criteria
<A ticket with several parts groups its criteria under `### Part 1: <name>`, `### Part 2: …`, the same
headings as under What to build. Parts are built and proven in order.>
- [ ] WHEN <situation/action> THEN <observable result>
- [ ] WHEN <edge case / error> THEN <observable result>

## How to verify
<What to do in the running app to prove each criterion (this becomes the evidence): flow, data setup,
what the screenshot or output must show. Plus which seam gets the automated tests.>

## Notes
<Constraints, decisions from the brainstorm, risks. Optional.>
```

## Walking skeleton (Part 1 of the first ticket; its own ticket only in large projects)

```markdown
**Blocked by:** None
**Milestone:** M1 Walking skeleton
**Spec:** docs/SPEC.md
**Design:** docs/DESIGN.md#tokens, docs/DESIGN.md#<first screen>

## What to build
The thinnest deployable version of the app: it opens, shows <the first real screen with one trivial
real behaviour from story 1>, and is wired to every quality gate and to deployment. Every later
ticket relies on this harness to test and verify itself. The app theme uses the design tokens from
DESIGN.md, so every later screen starts from the agreed look.

## Acceptance criteria
- [ ] WHEN the app is opened THEN <first screen> renders with <trivial behaviour> working, and matches
      its DESIGN.md screenshot in layout and tokens at every project viewport.
- [ ] WHEN the theme is inspected THEN every token in DESIGN.md's Tokens table exists in the app theme
      with the same value.
- [ ] WHEN `npm run check` runs THEN lint, typecheck and unit tests run and pass, with at least one
      real test at the first agreed seam (written test-first).
- [ ] WHEN `npm run test:e2e` runs THEN a Playwright test drives the trivial behaviour at the
      viewports in DESIGN.md and passes.
- [ ] WHEN a PR is opened THEN CI runs check + build + e2e and is green.
- [ ] WHEN the `verify-app` skill is followed THEN it launches the app, passes its doctor check, drives the
      feature in its feature map, captures screenshots and cleans up (proven by running it once).
- [ ] WHEN main is updated THEN the app deploys to <target> (or the deploy workflow is ready and the
      human step is documented in the PR).
- [ ] <PWA only> WHEN loaded in a browser THEN the manifest is valid and the service worker registers.
- [ ] CLAUDE.md `## Commands` lists dev, check, build, test:e2e and the verify-app skill.

## How to verify
Create the skill per `.claude/skills/implement/references/verify-app-template.md`, follow it end to end once,
and attach its screenshots at every project viewport plus the CI run as evidence.
```
