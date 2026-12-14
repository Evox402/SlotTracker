# Design review of the running app: `/design review [screen…]`

The user marks up the real app in their browser and you change the code, round by round, until they're happy. This is for look
and feel: layout, spacing, colour, type, wording, small interactions. If a comment asks for new behaviour or data, say
so and suggest an issue or `/feature`; build it here only if the user insists and it's small.

**Local sessions only.** With `CLAUDE_CODE_REMOTE=true`, stop and say so: the user can't open a cloud session's dev server.

## 1. Prepare

1. Read `docs/DESIGN.md` (viewports, tokens, screens) and the commands in `CLAUDE.md`.
2. Run `scripts/ui-review.sh check`. Fix what it reports as missing with the command it prints; ask before installing
   something new. It also names the tool: Agentation if it's in `package.json`, Playwright otherwise. If it says Playwright
   in a React web app and the SPEC doesn't record a choice, tell the user once that Agentation is an option (they can click
   elements instead of drawing boxes) and set it up per [review-setup.md](review-setup.md) if they want it.
3. Start the dev server in the background if it isn't running.
4. On `main`, create a branch first: `design-review-<YYYY-MM-DD>`. On a ticket's branch, stay there.

## 2. Collect the comments

**Agentation.** Give the user the app's link and these steps, then end your turn. There's nothing to wait for.
> Click the round icon at the bottom right, click an element, type your comment, **Add**. Disabled buttons don't react
> to a click: drag a box over them instead, which also selects several elements at once. Repeat for as many as you like,
> press **C** to copy them all, and paste them here. With several pages (different paths), copy once per page. For the
> phone size, use the browser's device mode (F12, then Ctrl+Shift+M).

Each comment comes with the element, its place in the page and usually the source file with line number: start there.

**Playwright.** `VIEWPORT=<first viewport in DESIGN.md> scripts/ui-review.sh start <url per screen>` with the screens the user
named, or all of them if there are at most five. Give the user the link it prints and these steps:
> Draw a box, type your comment, Enter. ✓ at the top right closes a screen; the tabs on the left open the others.
> **Submit** on the right sends everything.

Then run `scripts/ui-review.sh wait` with `run_in_background: true` and end your turn; it returns when the user submits. Each
comment has a position: the PNG shows the marks, the YAML lists the elements with `[box=x,y,width,height]`. "No
annotations were submitted" means the page was closed: ask whether they're done instead of starting a new round.

## 3. Change

- If a comment can be read in two ways that lead to different changes, ask.
- Change through the theme tokens, not with one-off values. If a wish changes a token, it changes everywhere: say so.
- Keep text readable (contrast 4.5:1) and touch targets ≥44px; if a wish breaks that, do the closest version that doesn't, and say so.
- Look at the result: `scripts/ui-review.sh shot <url> .agent/ui-review/<name>.png <WxH>`, at every viewport in DESIGN.md.

Report one line per comment (done, or why not) and go back to step 2. With Agentation, remind the user once to clear the old
comments (bin icon in the toolbar).

## 4. Finish, when the user says they're happy

1. `scripts/ui-review.sh stop` (Playwright), and stop the dev server if you started it.
2. Update `docs/DESIGN.md`: tokens, layout, and a line under "Design decisions & PRD changes" per agreed change. Replace the
   affected screenshots in `docs/design/screens/` (same names and viewports, taken with the `verify-app` skill). The files in
   `docs/design/source/` stay as they are; if they now differ, say so in DESIGN.md, so nobody builds from the old source.
3. `scripts/gates.sh` must pass. Tests that check the old wording or look change with it; don't weaken any other test.
4. Commit (`style: <what changed>`). Own branch: push and open a PR with
   `scripts/tracker.sh pr-create --head <branch> --title "Design review: <what>" --body-file <file>` (the comments and what was
   done, before/after screenshots). On a ticket's branch the changes belong to that ticket's PR.
