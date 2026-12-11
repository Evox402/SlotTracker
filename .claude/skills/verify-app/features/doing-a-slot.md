# Doing a slot

## What it is
One tap on a tile starts a 60-minute slot; the Timer shows a ring countdown, ±15, items, Done and "Cancel · give slot back".
At 0 the app vibrates and plays a tone once and counts on as overtime. Starting the first slot locks the week's plan.

## How to get there (user's view)
Week tab → tap a category tile. Back to Week shows "<Category> running · mm:ss"; tap it to return.

## Driving it
`node $S/drive.mjs slot mobile <dir>`: start, ±15, back, `page.clock.runFor` 10 min, reload, jump past the end, Done, start+Cancel,
finish categories until one is left, View plan (locked), delete refused.

## Proof
`p3-ac1..10-*`; `notes.vibrations` is exactly 1 after overtime.

## Gotchas
Time only moves via `page.clock` (`runFor` fires the 1 s tick). Reopening the app lands on Week with the running bar, not on the Timer.
