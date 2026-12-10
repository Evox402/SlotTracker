# SlotTracker

A mobile PWA against decision fatigue and analysis paralysis. Once a week you commit to a few time **slots** spread
over a few **categories** (each with at most 5 items). During the week you only choose *which category* to do next,
and that choice shrinks as the week goes on. One tap starts a timed slot.

Runs entirely on your phone (installable, offline, no account). Hosted on GitHub Pages:
https://evox402.github.io/SlotTracker/ (once ticket #1 is merged and Pages is enabled).

## Docs
- [Product requirements](docs/PRD.md): what and why, user stories with acceptance criteria
- [Spec](docs/SPEC.md): modules, data model, test seams, deployment; decisions in [docs/adr/](docs/adr/)
- [Plan](docs/PLAN.md): milestones and ticket graph (status lives in the GitHub issues)
- [Design reference](docs/design/README.md): chosen direction E, screenshots and tokens

## How to work on this
Commands (dev, check, build, test:e2e, preview) are listed in [`CLAUDE.md`](CLAUDE.md) once ticket #1 lands.
Work happens ticket by ticket: start a Claude Code cloud session and run `/implement`. It picks the next
ready issue, builds it test-first, verifies it in the running app and opens a PR with evidence.

Created from the cloud-dev-template.
