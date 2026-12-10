# PLAN: SlotTracker

> The shape of the work. **Status lives in GitHub issues**, not here. Run `scripts/tracker.sh list`
> or open the repo's Issues/Milestones view.

## Milestones

| Milestone | Goal (user-visible) | Issues |
|---|---|---|
| M1 Walking skeleton | Installable, offline-capable app on GitHub Pages. Adding a category works, and all gates and verify-app run | #1 |
| M2 Core loop | Set up categories, plan the week and do slots with one tap. The app is usable on the phone from here | #2, #3 |
| M3 Full week | Weeks roll over with recap and bonus slots. Settings and backup | #4, #5 |

## Dependency graph

```mermaid
graph LR
  1[#1 Walking skeleton] --> 2[#2 Categories + plan + home]
  2 --> 3[#3 Do a slot]
  3 --> 4[#4 Week cycle + bonus]
  3 --> 5[#5 Settings + backup]
```

Tickets without a path between them can run in parallel cloud sessions: #4 and #5.

## Rationale
- **Coarse slices:** the screens are small, so each ticket covers a whole user-visible step and fits one
  session (the user's call at scaffold).
- **Risks first:** #1 proves PWA install, offline and storage persistence (PRD risk 1) before any feature.
  #4 gathers all calendar logic (PRD risk 2) behind table tests.
- **Usable early:** after M2 the user can replace the paper sheet for the current week. M3 makes it work week after week.
- **Strict chain #1 → #2 → #3:** home tiles need categories and a plan, and slots need tiles. Parallelism only pays off after #3.
