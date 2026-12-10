# 0001: Derive lock, expiry and pace from slot records

## Context
A week has several states: planned, locked (after the first start), slots open, done or expired, and complete (bonus allowed).
Storing flags like `locked` or `expired` next to the records invites drift: a flag says one thing, the records say another.
The paper template had no state either. You just counted ticked boxes.

## Decision
Store only facts: the `WeekPlan` (allocations + bonus), `SlotRecord`s (running/done/cancelled, with timestamps) and categories.
Everything else (open count per category, locked, expired, pace, recap, day dots) is computed by pure functions in
`domain/rules` from those facts plus `now`.

## Consequences
- Week rollover needs no job or migration: a new week simply has no records yet; the old one's open slots read as expired.
- All rules are unit-testable with fixed dates, without storage.
- A cancelled slot still locks the plan (a record exists). That's intended: starting is the commitment.
- Queries recompute on every change; the data volume is tiny (a few dozen records a week), so this costs nothing.
