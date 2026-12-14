# Design review of the running app: `/design review [screen…]`

The user marks up the real app in their browser and you change the code, round by round, until they're happy. This is for look
and feel: layout, spacing, colour, type, wording, small interactions. If a comment asks for new behaviour or data, say
so and suggest an issue or `/feature`; build it here only if the user insists and it's small.

## 1. Choose the route

| Where this session runs | How to tell | Route |
|---|---|---|
| claude.ai/code (web, mobile) | `CLAUDE_CODE_REMOTE=true` | **Artifact** |
| Desktop app, local project | browser pane tools (`mcp__Claude_Browser__…`) are available | **Browser pane** |
| Terminal, IDE, or desktop app without the pane (SSH, WSL) | everything else | **Local tool**: Agentation or Playwright |

The user can ask for another route: `/design review artifact` also works from a terminal if this session can publish artifacts, for
example to comment on the phone. If a route's tools are missing, take the next one that works and say so in one line.

## 2. Prepare

1. Read `docs/DESIGN.md` (viewports, tokens, screens) and the commands in `CLAUDE.md`.
2. On `main`, create a branch first: `design-review-<YYYY-MM-DD>`. On a ticket's branch, or the branch a cloud session starts on, stay there.
3. Browser pane and local tool: start the dev server in the background if it isn't running.

## 3. Collect the comments

### Artifact
The user tries the real app next to the chat and comments on its elements.
1. Build with relative paths into an ignored folder (Vite: `npx vite build --base=./ --outDir .agent/review-app`). Keep the PWA
   plugin's output out of the artifact (`sw.js`, `registerSW.js`, manifest): service workers don't run there.
2. Publish the folder as one private artifact titled "<app> – design review", following the artifact tool's own guide. Later rounds
   publish a new version of the **same** artifact. Never change who can see it.
3. What doesn't work in an artifact: a backend or any request to another host, service workers, `alert`/`confirm`, URLs other than a
   plain `#name`. If the app needs a backend, build it with sample data for the review (a flag that never ends up in the production build);
   if a screen can't be shown at all, say which one.
4. Tell the user, then end your turn:
   > Open the artifact, select an element, write your comment and tick **Send to Claude**. Send as many as you like.
5. A sent comment reaches this session as a message. If nothing arrives, or the user says they're done, read the comments on the artifact
   yourself. Collect all open ones, change the code, publish once, then reply to each thread in one line and resolve it.

### Browser pane
Open the dev server in the pane (if a skill for the built-in browser is listed, read it first; `.claude/launch.json` holds the start command).
> Select an element in the pane (Ctrl+Shift+S, on a Mac Cmd+Shift+S) and write in the chat what should change.

Nothing to install and nothing to wait for. Check your changes in the same pane.

### Local tool
Run `scripts/ui-review.sh check`. Fix what it reports as missing with the command it prints; ask before installing something new.
It also names the tool: Agentation if it's in `package.json`, Playwright otherwise. If it says Playwright in a React web app and the
SPEC doesn't record a choice, tell the user once that Agentation is an option (they can click elements instead of drawing boxes) and set
it up per [review-setup.md](review-setup.md) if they want it.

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

## 4. Change

- If a comment can be read in two ways that lead to different changes, ask.
- Change through the theme tokens, not with one-off values. If a wish changes a token, it changes everywhere: say so.
- Keep text readable (contrast 4.5:1) and touch targets ≥44px; if a wish breaks that, do the closest version that doesn't, and say so.
- Look at the result at every viewport in DESIGN.md: `scripts/ui-review.sh shot <url> .agent/ui-review/<name>.png <WxH>`, in a cloud session
  the `verify-app` skill.

Report one line per comment (done, or why not) and go back to step 3. With Agentation, remind the user once to clear the old
comments (bin icon in the toolbar).

## 5. Finish, when the user says they're happy

1. `scripts/ui-review.sh stop` (Playwright), and stop the dev server if you started it. Leave the artifact; the user can delete it.
2. Update `docs/DESIGN.md`: tokens, layout, and a line under "Design decisions & PRD changes" per agreed change. Replace the
   affected screenshots in `docs/design/screens/` (same names and viewports, taken with the `verify-app` skill). The files in
   `docs/design/source/` stay as they are; if they now differ, say so in DESIGN.md, so nobody builds from the old source.
3. `scripts/gates.sh` must pass. Tests that check the old wording or look change with it; don't weaken any other test.
4. Commit (`style: <what changed>`). Own branch: push and open a PR with
   `scripts/tracker.sh pr-create --head <branch> --title "Design review: <what>" --body-file <file>` (the comments and what was
   done, before/after screenshots). On a ticket's branch the changes belong to that ticket's PR.
