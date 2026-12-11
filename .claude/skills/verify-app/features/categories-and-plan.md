# Categories and plan

## What it is
Up to 6 categories (unique colour from a fixed palette) with up to 5 items each; a weekly plan of 0–3 slots per category; home shows
the pace card, Mo–Su strip, one tile per category with open slots, and "No plan for this week" when empty.

## How to get there (user's view)
First run: "Create your categories" → Next → "Plan your week" → "Plan N slots". Afterwards: Categories tab; "Edit plan" pill on Week.

## Driving it
`node $S/drive.mjs planning mobile <dir>` (6 categories, 5 items, rename, remove, delete with confirm, clamp, "No plan", reopen plan).
`node $S/drive.mjs slot mobile <dir>` starts with the 2/1/2 plan and its home screen.

## Proof
`p2-ac1..8-*` screenshots; `notes` in the JSON: `newCategoryDisabledAt6`, `addItemHiddenAt5`, `clampMax` all true.

## Gotchas
Item and category names are inputs: type, then Enter or blur commits (the accessible name changes only after commit).
Deleting archives the category (soft delete), so it disappears everywhere at once.
