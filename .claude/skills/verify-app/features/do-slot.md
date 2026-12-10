# Do a slot

## What it is
Home tiles are buttons named "Games, 2 left, start slot". One tap starts a slot of the default length (60 min) and opens
the Timer: category name badge in its colour, ring + mm:ss countdown, items as chips, "15 minutes less/more" (15..240),
"Done", "Cancel · give slot back". "← Week" returns home, where a "<Category> running" bar (with the time) replaces the
tiles and opens the timer again. At 0 while the app is open `alert.timeUp` fires once (vibrate + beep) and the timer
shows "+mm:ss" and "Time's up · tap Done". Done counts the slot: tile count drops, a dot appears on today in the Mo–Su
strip (local day of `endedAt`), pace and "d of N done" update, categories with no slots left become Done chips
("Games 2/2"). Cancel gives the slot back. Starting a slot (even cancelled later) locks the plan: "Edit plan" shows it
read-only with "Locked for this week". Deleting a category with open slots in the locked week is refused.
With exactly one tile the heading reads "Only one left. No decision needed.". Reopening the app while a slot runs
lands on its timer (time computed from `startedAt`).

## How to get there (user's view)
Plan a week, then tap a tile on the Week tab.

## Driving it
- `drive.mjs slot <viewport> <dir>`: Thursday 2026-06-04, plan Games 2 / Reading 1 / Coding 2. Start Games, ±15, back to
  Week (bar), fast-forward 10 min and reload (remaining ~50:00), fast-forward past the end (overtime, stubbed
  `navigator.vibrate` called once), Done, Cancel, finish until one is left, locked plan, refused delete.
  Screenshots `ac0-*` … `ac10-*`.

## Proof
- Countdown from 60:00 with name and items; 75 min after +15; bar while running and no tiles.
- Reload mid-slot shows the correct remaining time. Overtime shows "+mm:ss" and the vibrate stub has exactly 1 call.
- Done: "4 slots left, 4 days to go", "1 of 5 done", dot on Th. Cancel: unchanged.
- "Only one left. No decision needed."; "Locked for this week"; "Has open slots this week — delete after this week".

## Gotchas
- Fast-forward with `page.clock.fastForward('MM:SS')` / `'HH:MM:SS'`; a bare `61:00` is invalid.
- The tile's accessible name is its visible text plus "Start slot" (match with a regex on the name and count).
- Alert is foreground-only (ADR 0002); a slot already overtime at app start does not alert.
