# Definition of Done

A ticket is **done** when its PR is merged. A PR may only be opened as ready-for-review when every
gate below is green. These gates are **mandatory**: none are skipped for being "small" or "obvious". If a gate
can't be met, the PR is labelled `needs-human`, and the blocking gate is named.

`/scaffold` appends project-specific gates in the last section. Agents never delete or weaken gates.

## 1. Tests (implementer)

- [ ] New behaviour was built **test-first** (red → green) at the seams agreed in `docs/SPEC.md`.
- [ ] Bug fixes start with a test that reproduces the bug and fails before the fix.
- [ ] Tests check behaviour through public interfaces, with expected values from an independent source
      (spec, worked example), not recomputed the way the code computes them.
- [ ] No test was skipped, deleted or weakened to make the suite pass, no check was switched off and no gate file
      changed: `scripts/tracker.sh integrity N` is empty, or each finding has a reason that the PR shows. Files in
      `.claude/protected-paths` change only if the ticket says `**May change gates:**`.
- [ ] The tests can fail: at least 2 mutations of the ticket's core rules were killed and none survived
      (`scripts/mutate.sh`, logged in `.agent/N/mutations.md`).

## 2. Automated checks (implementer; re-run by the Stop hook and CI)

- [ ] `scripts/gates.sh` passes on the final commit (it runs the three below and records them in `.agent/gates.txt`).
- [ ] `npm run check` (lint + typecheck + unit/integration tests) passes.
- [ ] `npm run build` passes.
- [ ] End-to-end tests (`npm run test:e2e`) pass.
- [ ] CI on the PR is green (`scripts/tracker.sh checks`), and the PR body says so.

## 3. Evidence (implementer, judged by the reviewer)

- [ ] **Every** acceptance criterion was exercised in the running app the way a user would, via the
      `verify-app` skill, with evidence (screenshot, output, or trace) per criterion in `.agent/N/criteria.md`.
- [ ] UI changes are checked at every viewport in `docs/DESIGN.md` → Source & viewports.
- [ ] UI matches the `docs/DESIGN.md` screens and states named in the ticket (layout, tokens, states);
      every deviation is explained in the PR.
- [ ] No console errors or failed network requests during the verified flows.
- [ ] The feature map (`.claude/skills/verify-app/features/`) reflects any user-facing change.

## 4. Review (reviewer, one fresh-context pass, when the review level is full)

Review level: `scripts/tracker.sh review-level N`. `light` only if the ticket says so and the diff touches no
path in `.claude/risk-paths` and the integrity check is empty; a light ticket skips this section (its proof says so).

- [ ] Spec axis: every criterion's evidence is convincing, the design matches, nothing missing, nothing out
      of scope, nothing implemented wrongly.
- [ ] Standards axis: no `blocker` findings against `docs/coding-standards.md`.
- [ ] Every finding is triaged: fixed, accepted risk (with reason), or a follow-up issue.
- [ ] Any blocker was followed by one re-review of the fix commits (`.agent/N/rereview.md`) with no blockers left.
- [ ] Both reports are uploaded with the evidence and linked from the PR (`scripts/tracker.sh proof`).

## 5. Delivery (implementer)

- [ ] PR body follows `.claude/skills/implement/references/pr-template.md`: summary, the generated proof
      section (one row per criterion with verdict and evidence), merge danger, decision log.
- [ ] PR closes the issue (`Closes #N`).
- [ ] Follow-up issues are created for deferred findings.

## Project-specific gates

- [ ] **Works offline:** after the first load, an E2E test switches the network off, reloads, and completes the ticket's main flow.
- [ ] **Installable PWA:** manifest valid, service worker registered, Lighthouse installability passes on the production build (`base` `/SlotTracker/`).
- [ ] **Accessibility AA:** `@axe-core/playwright` reports no violations on every screen the ticket touches, in light **and** dark. Touch targets ≥ 44 px.
- [ ] **Data survives reload:** an E2E test reloads mid-flow, and everything the ticket stores (and a running timer's remaining time) is still correct.
- [ ] **Time is controlled:** time-dependent criteria are proven with an injected clock (unit) and `page.clock` (E2E), never with real waits.
- [ ] **Budget:** JS bundle ≤ 200 kB gzipped (`npm run build` output).
