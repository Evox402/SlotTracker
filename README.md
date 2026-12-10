# cloud-dev-template

A GitHub template repo for building projects with **Claude Code in the cloud** (claude.ai/code, the desktop
app's cloud sessions, or mobile). It carries its own skills, subagents and conventions, because cloud
sessions don't load anything from your local `~/.claude`.

```
Use this template
   │
   ▼  session 1   /brainstorm  interview → docs/PRD.md                         → PR "PRD"           → you merge
   ▼  session 2   /design      artifacts → prototype HTML, screenshots,
                               docs/DESIGN.md                                  → PR "Design"        → you merge
   ▼  session 3   /scaffold    SPEC, ADRs, PLAN, CLAUDE.md, GitHub issues      → PR "Project setup" → you merge
   ▼  session 4…  /implement [#N]   orchestrator
                     ├─ coder      (TDD, follows DESIGN.md, commits)
                     ├─ reviewer   ┐ in parallel,
                     ├─ validator  ┘ fresh context (gates, every criterion, design match)
                     └─ fix loop (max 2)                                        → PR + evidence      → you merge
```

Every step runs in a **fresh session** and ends with a **small PR**. Merging it is your approval, and the
merged files on `main` are the only handoff to the next step, so no session carries the previous
conversation and nothing has to be asked twice.

Ideas come from Matt Pocock's skills (one question at a time, vertical slices with blocking edges,
two-axis review, evidence in the PR), pstack (a project-specific verify skill plus a feature map as the
living spec), and Anthropic's own guidance (lean CLAUDE.md, hooks, verification first). The sources are
in `AI_Engineering/ai-coding-kb`.

---

## One-time setup

1. **Claude GitHub App**: install it at https://claude.ai/connect-github. If you install it for selected
   repositories only, every new project repo must be added there.
2. **Cloud environment** (claude.ai/code → environment settings): network access **Limited** with
   "Allow package managers" is enough. Add secrets as network secrets, never in the repo.
3. **Model**: Opus for the orchestrator session. The subagents pin their own model: coder and validator
   use Sonnet, the reviewer uses Opus. Change it in `.claude/agents/*.md` (`model:`).

## Start a project

1. **Create the repo**: on GitHub, open this repo → **Use this template** → **Create a new repository**.
   Name it and keep it private. This step is yours, because cloud sessions can't create repos (403). The template
   also gives the repo a proper `main` branch, which avoids the empty-repo default-branch problem.
2. If the Claude GitHub App is set to selected repositories, add the new repo.
3. **Session 1**: open claude.ai/code, select the repo, and type
   `/brainstorm <your idea in a few sentences>`.
   - Claude asks **one question at a time**, each with a recommended answer. Say "yes" to accept it,
     or discuss. It looks facts up itself.
   - Text only: it collects **UX requirements** (look and feel, screens, states) but makes no mockups.
   - Every open point ends as a decision or an agreed **Open question**; discussed decisions go into the
     PRD's **decision log**. It writes `docs/PRD.md` and opens the **PRD** PR. Merge it.
4. **Session 2**: `/design` (skip only for projects without a UI).
   - It builds 2–3 directions as clickable artifacts; you pick one, then refine it one change at a time.
   - It commits the agreed prototype HTML (`docs/design/prototype/`), desktop + mobile screenshots of
     every screen and state (`docs/design/screens/`) and `docs/DESIGN.md`, checks with a fresh subagent that
     every PRD story has a screen, and opens the **Design** PR. If the prototype changed the PRD, that's in
     the same PR. Merge it.
5. **Session 3**: `/scaffold`.
   - It reads only the files: it asks only the PRD's open questions and the two checkpoints.
   - Checkpoint 1: confirm the module map and the **test seams**.
   - Checkpoint 2: confirm the ticket breakdown (granularity, blocked-by edges). Tickets name the
     DESIGN.md screens they build.
   - It creates the labels, milestones and issues, and opens the **Project setup** PR.
6. **Merge the setup PR.** Do any human one-time steps it lists (e.g. Settings → Pages → Source:
   GitHub Actions).
7. **New session per ticket**: `/implement`. With no argument it takes the next unblocked ticket;
   `/implement #7` targets one. Ticket #1 is always the **walking skeleton**: app shell, test tooling, CI,
   deployment and the `verify-app` skill. Nothing else starts before it's merged.
8. **Review the PR**: acceptance criteria table, screenshots (desktop + mobile), artifact link to try
   the app, merge danger, decision log. Merge → the issue closes → its dependants enter the frontier.

Independent tickets (no path between them in `docs/PLAN.md`) can run in **parallel sessions**.

## After the MVP

| Situation | What to do |
|---|---|
| New feature | `/feature <idea>`: interview → parent issue + ticket issues. If it changes screens, it also creates a `design` issue: `/design #N` first, then `/implement` |
| Bug | Open an issue with the **Bug** template (works from your phone), add `ready-for-agent`, `/implement #N`. The coder reproduces it with a failing test first. |
| Review comments on a PR | Comment on the PR, then `/implement #N fix` in a session (or let the session's PR autofix watch handle it) |
| Quick idea for later | **Idea** issue template; turn it into tickets with `/feature` |

## Commands

| Command | Who runs it | What it does |
|---|---|---|
| `/brainstorm` | you, new project | one-at-a-time interview → `docs/PRD.md` → PRD PR |
| `/design [#N]` | you, after the PRD is merged (or for a `design` issue) | artifacts → prototype, screenshots, `docs/DESIGN.md` → Design PR |
| `/scaffold` | you, after the Design PR is merged | SPEC, ADRs, PLAN, CLAUDE.md, labels, milestones, issues → setup PR |
| `/feature` | you, existing project | interview → parent issue + tickets |
| `/implement [#N] [fix]` | you, new session per ticket | orchestrates coder → reviewer + validator → PR |
| `verify-app` skill | validator (created by ticket #1) | launch, drive and screenshot the app; the feature map |

## Quality gates (mandatory)

`docs/agents/definition-of-done.md` is enforced by the validator. A PR can only be marked ready when:
- the behaviour was built **test-first** at the agreed seams (bugs: a failing reproduction test first);
- `check`, `build` and `e2e` pass, and CI is green;
- **every acceptance criterion** was exercised in the running app, with screenshots at desktop and mobile size;
- the UI matches the agreed screens and states in `docs/DESIGN.md` (deviations explained);
- reviewer findings are triaged: fixed, accepted risk, or follow-up issue.

If the fix loop fails twice, the PR is opened as a **draft** labelled `needs-human`. Gates are never weakened.

## Files

```
CLAUDE.md                          lean project facts (filled by /scaffold and ticket #1)
docs/PRD.md  docs/SPEC.md          created by /brainstorm, /scaffold (frozen after the MVP)
docs/DESIGN.md  docs/design/       agreed UI: prototype HTML + screenshots (created by /design, updated per feature)
docs/PLAN.md                       milestones + dependency graph (no status: that lives in the issues)
docs/adr/                          decisions, append-only
docs/coding-standards.md           reviewer's rulebook
docs/agents/definition-of-done.md  mandatory gates
docs/agents/tracker.md             issue conventions + labels lifecycle
scripts/tracker.sh                 REST-only GitHub helper (gh issue/pr are 403 in cloud sessions)
scripts/design-shots.sh            screenshots a prototype at desktop + mobile size (headless Chrome, no npm)
.claude/skills/                    brainstorm, design, scaffold, feature, implement (+ verify-app after #1)
.claude/agents/                    coder, reviewer, validator
.claude/hooks/session-start.sh     installs npm deps once per cloud VM
.github/                           CI, bug/idea issue forms
```

**Labels:** `ready-for-agent` → `in-progress` → `in-review` → closed by merge · `needs-human` · `bug` · `feature` · `design`.
**Evidence:** screenshots are pushed to an orphan `evidence` branch (`evidence/<issue>/…`), so they show in
PRs without bloating `main`.

## Known cloud constraints (tested 2026-12)

- ❌ Creating repos, changing the default branch, or changing repo settings: human steps.
- ❌ `gh issue` / `gh pr` (GraphQL) → 403. ✅ `gh api` REST, which is why `scripts/tracker.sh` exists.
- ✅ Push branches, open PRs, read and comment on issues, headless Chrome, publish artifacts you can try in the side panel.
- ❓ Not yet confirmed: native "blocked by" links over REST (the body's `Blocked by:` line is the fallback and
  source of truth), resuming a finished subagent via SendMessage in the cloud (fallback: fresh coder with pointers).

## Experiment log

This template is an experiment. While building the first project, note what worked and what didn't
(question quality, ticket size, fix-loop behaviour, token use per ticket, the evidence's usefulness) and
feed it back into the skills.

| # | Date | Finding | Change |
|---|---|---|---|
| 1 | 2026-12-10 | `/brainstorm` built a UI mockup as an artifact before stack, NFRs and verification were settled. The design lived only outside the repo, the PRD was being written from the mockup, and the session reached 44% context before scaffolding. | New mandatory `/design` step between brainstorm and scaffold; brainstorm is text-only (UX requirements); every step runs in a fresh session and ends with a PR; PRD gets Open questions + Decision log so `/scaffold` doesn't re-interview; prototype HTML and screenshots are committed and checked by the validator. |
