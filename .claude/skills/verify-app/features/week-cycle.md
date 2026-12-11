# Week cycle and bonus slots

## What it is
Weeks roll over at Monday 00:00 (local): open slots of the old week count as expired (derived, ADR 0001), the new week shows its saved
plan or "No plan for this week". Plan shows a "Last week" recap ("4 of 5 done · Games 2/2 · …"), pre-fills last week's counts and offers
"Same as last week". On Sundays home offers "Plan next week". A slot counts for the week it started in. When every planned slot is done
home shows "Week complete." with "Add bonus slot" (category picker, ignores the per-category max).

## How to get there (user's view)
Week tab → "Plan this week" / "Edit plan" (recap) · Sunday: "Plan next week" · all slots done: "Add bonus slot".

## Driving it
`node $S/drive.mjs rollover|sunday|bonus mobile <dir>` (time via `page.clock.setSystemTime` + reload; midnight with the app open is covered by
`e2e/week-cycle.spec.ts`).
- `rollover`: no recap in week 1 → 4 of 5 done → Monday 00:01 → recap, pre-fill, change steppers, "Same as last week".
- `sunday`: Sunday "Plan next week" → Sunday 23:50 start → Monday 00:10 Done → next plan active; recap credits the old week.
- `bonus`: finish all 6 (Games at max 3) → "Week complete." → bonus in Games → tile is back.

## Proof
`p1-ac1..7-*`; `notes.recap`, `notes.noRecapWithoutPreviousWeek`, `notes.noBonusBeforeComplete`.

## Gotchas
The recap is of the week directly before the one being planned; if that week had no plan there is no recap.
