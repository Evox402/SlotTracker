# Categories, plan and week home

## What it is
Setup is two steps: "1 of 2 · Create your categories" (cards with name, colour dot, items; "+ New category" opens a name
field and 6 colour radios, used colours disabled, max 6) then "2 of 2 · Plan this week" (one row per category with −/+,
0..3, button "Plan N slots"). Saving the plan sets `setupDone` and shows the 3-tab shell. Week home shows the pace card
("N slots left, Y days to go", "d of N done"), one tile per category with open slots ("n left", items joined by " · "),
or "No plan for this week" + "Plan this week". "Edit plan" (header) reopens Plan while no slot of the week has started
(once a slot started, Edit plan opens the plan read-only, see do-slot.md). The Categories tab is the same card list. Deleting is soft
(`archivedAt`) after an inline confirm; the colour and the slot in the 6 are freed.

## How to get there (user's view)
Empty storage -> add categories -> Next -> adjust steppers -> "Plan N slots". Later: Categories tab, Week tab, "Edit plan".

## Driving it
- `drive.mjs plan <viewport> <dir>`: fixed Thursday 2026-06-04; adds Reading (Teal), checks Teal disabled, fills to 6
  categories, 5 items, deletes three with confirm, plans (clamp at 3), saves, checks pace card and tiles, reloads, edits
  plan to zero, checks "No plan". Screenshots `ac1-*` … `ac8-*`.

## Proof
- `5 slots left, 4 days to go` and `0 of 5 done` for plan 2/1/2 on a Thursday; tile "Reading 2 left" shows its items.
- After reload home is shown (setup never again). Plan 0 -> "No plan for this week".

## Gotchas
- A plan whose total is 0 counts as no plan.
- Use `{ exact: true }` with getByText: labels like "New item for X" also contain the name.
- Home tiles are buttons that start a slot (see do-slot.md).
