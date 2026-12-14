---
name: design
description: Turn docs/PRD.md into an agreed, clickable UI design: explore 2–3 directions as artifacts (a claude.ai Design canvas, or plain HTML), let the user pick and refine one, then commit the design source, a screenshot of every screen and state, and docs/DESIGN.md, and open the "Design" PR. Mandatory between /brainstorm and /scaffold for any project with a UI. "/design #N" does the same for a feature's design sub-issue. "/design review" collects the user's visual comments on the running app and changes the code: as an artifact on the web, in the browser pane of the desktop app, with Agentation or Playwright in a terminal. Use when the user says "design", "mockup", "prototype the UI".
disable-model-invocation: true
---

# Design

**`/design review [screen…]`**: follow [references/review.md](references/review.md) instead of everything below.

Input: `docs/PRD.md` on `main` (project), or design issue `#N` and its parent feature issue (feature).
Output: one PR with the **agreed design as files in the repo**, so the agents in `/scaffold` and
`/implement` can use it without this conversation:

```
docs/DESIGN.md              the contract: direction, viewports, tokens, screens, states, interactions
docs/design/source/         the agreed design source (canvas files or HTML; see "Format")
docs/design/screens/*.png   a screenshot of every screen × state at every project viewport
```

This is design, not implementation: no app code, no `package.json`, no build tooling. The real UI
is built test-first in `/implement` tickets, using these files as the reference.

## Format

Use the first that is available in this session:

1. **claude.ai Design canvas** (preferred): the Design artifact type, one artboard per screen or state,
   with prototype links for flows. Commit its `project/` files (`canvas.json`, `*.dc.html`) to
   `docs/design/source/`. They only render inside the canvas runtime, so they're the reference for
   **structure and exact values**; how they look is covered by the screenshots. Put the canvas link in DESIGN.md.
2. **Self-contained HTML** (fallback, when the Design type isn't available): one file per screen in
   `docs/design/source/`, inline CSS/JS, no CDN, tokens as CSS custom properties in one `:root` block,
   states via the URL hash (`#empty`, `#error`; no hash = populated). Publish it as an artifact to click through.

Either way: realistic sample data from the PRD domain, no lorem ipsum, touch targets ≥44px, and the
interactions the stories need actually work in the prototype.

**Visual feedback.** Let the user comment on the design itself, not only in the chat:
- Canvas or published artifact (web, desktop app, and any terminal that can publish artifacts): the user selects an element, comments and
  ticks **Send to Claude**; the comment reaches this session. Read the open comments before each round, reply and resolve when done.
- The user can also change the canvas by hand or with **Ask Claude** in claude.ai. Read its current files before every change and again
  in step 4, so you never overwrite their edits or commit an old version.
- HTML that can't be published (terminal only): serve the folder (`python3 -m http.server 5290 -d docs/design/source`) and
  collect comments with `scripts/ui-review.sh start <url per screen>`, then `wait`, as under "Playwright" in
  [references/review.md](references/review.md).

## 1. Read

- Project: `docs/PRD.md`, especially the stories, **UX requirements**, supported devices and decision
  log. No PRD on `main`: stop and say the PRD PR must be merged first (or `/brainstorm` run).
- Feature (`#N`): `scripts/tracker.sh view N`, its parent issue, the existing `docs/DESIGN.md` and design
  source. Extend the existing canvas (link in DESIGN.md) or HTML; new screens reuse its tokens and patterns.
- An earlier mockup or canvas (link or files) is the starting point and becomes direction A.

**Viewports:** derive them from the PRD's supported devices and write them into DESIGN.md: `mobile`
(390×844) for a phone app, `mobile` + `desktop` (1280×800) for a responsive web app, `desktop` for a desktop
tool. Every screenshot, the evidence, the review and the e2e tests use exactly these. Ask only if the PRD is unclear.

## 2. Explore: 2–3 directions

Build the main screen in 2–3 clearly different directions. Show them side by side and ask the user to
pick (one question, with your recommendation and reason). Remove the losing directions from the files
you'll commit; mention them in DESIGN.md in one line each.

## 3. Refine: one question at a time

Extend the chosen direction to **every screen the MVP stories need**, with every state that can occur
(first run, empty, loading, error, populated, plus screen-specific ones). Then iterate with the user, **one
question or change per message**, as in `/brainstorm` (comments on the design can come in batches: do them all, then report). Facts (contrast ratios, touch-target sizes, what a
browser API allows) are your job; taste is the user's.

If the prototype shows that the PRD is wrong or incomplete (a missing story, an impossible flow, a rule
that doesn't work in practice), **propose a PRD change** as a separate question. Apply it to
`docs/PRD.md` only when the user confirms, and log it in the PRD's decision log.

## 4. Record

1. **Source:** canvas → copy its `project/` files into `docs/design/source/`; HTML → already there.
2. **Screenshots** of every screen × state at every viewport, named `<screen>[-<state>]-<viewport>.png`
   in `docs/design/screens/`:
   - canvas: render each artboard with the `artifact-emulator` skill; if that's not available, ask the user
     to export the artboards as PNG (Share › Export) and commit them;
   - HTML: `VIEWPORTS="<viewports>" scripts/design-shots.sh docs/design/source/<file>.html <screen> [<state>]`.

   Open a few with the Read tool and check they show what you expect.
3. **`docs/DESIGN.md`** from [references/design-template.md](references/design-template.md). The token table
   carries the exact values from the source (canvas theme/props, or the `:root` block). It's the contract
   the first ticket ports into the app theme.

## 5. Check (mandatory)

Spawn a **fresh** general-purpose subagent: "Compare docs/PRD.md with docs/DESIGN.md and docs/design/.
Report, in ≤15 lines: MVP stories or acceptance criteria with no screen or state; screens missing an empty,
loading or error state where one can occur; screens × states × viewports (DESIGN.md → Viewports) without a
screenshot; colours or sizes used in docs/design/source/ but missing from the DESIGN.md token table. Don't
edit anything." Fix every gap it reports (ask the user if a gap needs a decision) and re-run until it reports none.

The design is done when:
- [ ] every MVP story (feature: every story in the issue) maps to at least one screen;
- [ ] every screen has its applicable states, each with a screenshot at every project viewport;
- [ ] the DESIGN.md tokens match the values in the source;
- [ ] the user explicitly approved the final design in this session (quote it in the PR);
- [ ] PRD changes, if any, were confirmed by the user and logged.

## 6. Ship the PR

Commit (`docs: design for <project|feature>`) on the session branch, push, then
`scripts/tracker.sh pr-create --head <branch> --title "Design: <name>" --body-file <file>` with: the canvas or
artifact link, a table of screens with their screenshots
(`![](https://github.com/<owner>/<repo>/blob/<branch>/docs/design/screens/<file>.png?raw=true)`; get
`<owner>/<repo>` from `scripts/tracker.sh repo`), the chosen direction and why, PRD changes, and the user's
approval. Feature design: add `Closes #N`.

Tell the user: review and merge the PR, then start a **new** session and run `/scaffold`
(feature: `/implement`, since the feature tickets are unblocked once the design issue closes).
