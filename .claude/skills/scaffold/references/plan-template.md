# PLAN: <Project name>

> The shape of the work. **Status lives in GitHub issues**, not here. Run `scripts/tracker.sh list`
> or open the repo's Issues/Milestones view.

## Milestones

| Milestone | Goal (user-visible) | Issues |
|---|---|---|
| M1 Walking skeleton | App deploys, all gates + verify-app working | #1 |
| M2 <name> | … | #2, #3 |

## Dependency graph

```mermaid
graph LR
  1[#1 Walking skeleton] --> 2[#2 …]
  1 --> 3[#3 …]
  2 --> 4[#4 …]
```

Tickets without a path between them can run in parallel cloud sessions.

## Rationale
<Why this slicing and order: risks retired early, what each milestone lets the user try.>
