# Definition of Done

A ticket is **done** when its PR is merged. A PR may only be opened as ready-for-review when every
gate below is green. These gates are **mandatory**: none are skipped for being "small" or "obvious". If a gate
can't be met, the PR is opened as a **draft**, labelled `needs-human`, and the blocking gate is named.

`/scaffold` appends project-specific gates in the last section. Agents never delete or weaken gates.

## 1. Tests (coder, proven by the validator)

- [ ] New behaviour was built **test-first** (red → green) at the seams agreed in `docs/SPEC.md`.
- [ ] Bug fixes start with a test that reproduces the bug and fails before the fix.
- [ ] Tests check behaviour through public interfaces, with expected values from an independent source
      (spec, worked example), not recomputed the way the code computes them.
- [ ] No test was skipped, deleted or weakened to make the suite pass.

## 2. Automated checks (validator)

- [ ] `npm run check` (lint + typecheck + unit/integration tests) passes.
- [ ] `npm run build` passes.
- [ ] End-to-end tests (`npm run test:e2e`) pass.
- [ ] CI on the PR is green (`scripts/tracker.sh checks`).

## 3. Behavioural verification (validator)

- [ ] **Every** acceptance criterion of the issue was exercised in the running app the way a user
      would, via the `verify-app` skill, with evidence (screenshot, output, or trace) per criterion.
- [ ] UI changes are checked at every viewport in `docs/DESIGN.md` → Viewports (mobile 390×844 and/or
      desktop 1280×800).
- [ ] UI matches the `docs/DESIGN.md` screens and states named in the ticket (layout, tokens, states);
      every deviation is explained in the PR.
- [ ] No console errors or failed network requests during the verified flows.
- [ ] The feature map (`.claude/skills/verify-app/features/`) reflects any user-facing change.

## 4. Review (reviewer)

- [ ] Spec axis: nothing missing, nothing out of scope, nothing implemented wrongly.
- [ ] Standards axis: no `blocker` findings against `docs/coding-standards.md`.
- [ ] Every finding is triaged: fixed, accepted risk (with reason), or a follow-up issue.

## 5. Delivery (orchestrator)

- [ ] PR body follows `.claude/skills/implement/references/pr-template.md`: summary, evidence,
      acceptance-criteria table, merge danger, decision log.
- [ ] PR closes the issue (`Closes #N`).
- [ ] Follow-up issues are created for deferred findings.

## Project-specific gates

- [ ] **Works offline:** after the first load, an E2E test switches the network off, reloads, and completes the ticket's main flow.
- [ ] **Installable PWA:** manifest valid, service worker registered, Lighthouse installability passes on the production build (`base` `/SlotTracker/`).
- [ ] **Accessibility AA:** `@axe-core/playwright` reports no violations on every screen the ticket touches, in light **and** dark. Touch targets ≥ 44 px.
- [ ] **Data survives reload:** an E2E test reloads mid-flow, and everything the ticket stores (and a running timer's remaining time) is still correct.
- [ ] **Time is controlled:** time-dependent criteria are proven with an injected clock (unit) and `page.clock` (E2E), never with real waits.
- [ ] **Budget:** JS bundle ≤ 200 kB gzipped (`npm run build` output).
