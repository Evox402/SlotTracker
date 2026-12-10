---
name: design
description: Turn docs/PRD.md into an agreed, clickable UI design: explore 2–3 directions as artifacts, let the user pick and refine one, then commit the prototype HTML, desktop and mobile screenshots and docs/DESIGN.md, and open the "Design" PR. Mandatory between /brainstorm and /scaffold for any project with a UI. "/design #N" does the same for a feature's design sub-issue. Use when the user says "design", "mockup", "prototype the UI".
disable-model-invocation: true
---

# Design

Input: `docs/PRD.md` on `main` (project), or design issue `#N` and its parent feature issue (feature).
Output: one PR with the **agreed design as files in the repo**, so the agents in `/scaffold` and
`/implement` can use it without this conversation:

```
docs/DESIGN.md                    the design in words: direction, tokens, screens, states, interactions
docs/design/prototype/*.html      the agreed prototype itself (self-contained HTML)
docs/design/screens/*.png         desktop + mobile screenshot of every screen and state
```

This is design, not implementation: no app code, no `package.json`, no build tooling. The real UI
is built test-first in `/implement` tickets, using these files as the reference.

## 1. Read

- Project: `docs/PRD.md`, especially the stories, **UX requirements** and decision log. No PRD on `main`:
  stop and say the PRD PR must be merged first (or `/brainstorm` run).
- Feature (`#N`): `scripts/tracker.sh view N`, its parent issue, the existing `docs/DESIGN.md` and
  prototype. New screens must fit the existing tokens and patterns unless the issue says otherwise.
- If the user has a claude.ai/design export or an earlier mockup (link or files), start from it instead
  of from scratch: it becomes direction A.

## 2. Explore: 2–3 directions

Build each direction as a **self-contained HTML file** (inline CSS and JS, no CDN or external fonts,
realistic sample data from the PRD domain) in `docs/design/prototype/`, and publish it as an artifact
so the user can click through it. Rules for every prototype file:

- **Tokens as CSS custom properties** in one `:root { … }` block at the top (colours, font sizes,
  spacing, radius, shadow). Ticket #1 ports exactly these into the app's theme.
- **States via the URL hash**: `#empty`, `#loading`, `#error`, `#populated` (and any screen-specific ones).
  Default with no hash: the populated state. This lets `scripts/design-shots.sh` screenshot every state.
- Mobile-first and responsive: it must work at 390×844 and 1280×800.
- Interactions the stories need (tap, swipe, dialogs) work with plain JS. Fake data, no persistence.

For the main screen only, first. Show the directions side by side and ask the user to pick
(one question, with your recommendation and reason). Delete the losing files.

## 3. Refine: one question at a time

Extend the chosen direction to **every screen the MVP stories need**, with every state. Then iterate
with the user, **one question or change per message**, as in `/brainstorm`. Republish the artifact after each
round. Facts (contrast ratios, touch-target sizes, what a browser API allows) are your job; taste is
the user's.

If the prototype shows that the PRD is wrong or incomplete (a missing story, an impossible flow, a rule
that doesn't work in practice), **propose a PRD change** as a separate question. Apply it to
`docs/PRD.md` only when the user confirms, and log it in the PRD's decision log.

## 4. Record

1. Screenshots: `scripts/design-shots.sh docs/design/prototype/<file>.html <screen> [<state>]` for every
   screen × state. Open a few with the Read tool and check they show what you expect.
2. Write `docs/DESIGN.md` from [references/design-template.md](references/design-template.md).
   Every screen links its prototype file and screenshots.

## 5. Check (mandatory)

Spawn a **fresh** general-purpose subagent: "Compare docs/PRD.md with docs/DESIGN.md and
docs/design/. Report, in ≤15 lines: MVP stories or acceptance criteria with no screen or state; screens
missing an empty, loading or error state where one can occur; screenshots missing for a listed screen and state;
tokens used in the prototype CSS but missing from DESIGN.md. Don't edit anything." Fix every gap it reports
(re-ask the user if a gap needs a decision), and re-run the check until it reports none.

The design is done when:
- [ ] every MVP story (feature: every story in the issue) maps to at least one screen;
- [ ] every screen has its applicable states, each with desktop + mobile screenshots;
- [ ] the tokens in DESIGN.md match the prototype's `:root` block;
- [ ] the user explicitly approved the final design in this session (quote it in the PR);
- [ ] PRD changes, if any, were confirmed by the user and logged.

## 6. Ship the PR

Commit (`docs: design for <project|feature>`) on the session branch, push, then
`scripts/tracker.sh pr-create --head <branch> --title "Design: <name>" --body-file <file>` with: the artifact
link, a table of screens with their mobile screenshot
(`![](https://github.com/<owner>/<repo>/blob/<branch>/docs/design/screens/<file>.png?raw=true)`; get
`<owner>/<repo>` from `scripts/tracker.sh repo`), the chosen direction
and why, PRD changes, and the user's approval. Feature design: add `Closes #N`.

Tell the user: review and merge the PR, then start a **new** session and run `/scaffold`
(feature: `/implement`, since the feature tickets are unblocked once the design issue closes).
