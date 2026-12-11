# Re-review — #15
Verdict: APPROVE

Scope: a27d2d9 (ef831e8..HEAD) against the blockers in `.agent/15/review.md`. I ran `npm run check` (80 passed), `e2e/week-cycle.spec.ts` + `e2e/settings-backup.spec.ts` (10 passed) and opened the regenerated evidence (p1-ac2-no-previous-week, p1-ac2-recap-prefilled, p1-ac6-week-complete, p1-ac4-sunday-home). All of it is dated from the same run, 12:36, before the commit.

## Blockers from review.md
| Blocker | Status | Evidence |
|---|---|---|
| Expired count not shown | Resolved | PlanScreen.tsx renders "1 slot expired" in the "Last week" card when `recap.expired > 0`. You can see it in p1-ac2-recap-prefilled-mobile.png. e2e week-cycle.spec.ts:35 asserts it. The deviation (a second line, so the ticket's recap format stays exact) is listed in criteria.md. |
| "No previous week" proven on a blank screen | Resolved | drive.mjs:236 and week-cycle.spec.ts:59 first wait for the "Games: 2" stepper and only then assert that the recap and the button are absent. The retaken screenshot shows the full Plan screen with no "Last week" card and no "Same as last week". |
| `any` + disabled lint rule in store.test.ts | Resolved | The fixture is now typed as `File`/`Json` (`unknown`). No `no-explicit-any` disables, `any` or `@ts-ignore` are left in src/ or e2e/. |

## Earlier should-fix / nit items
- Week complete card: the sub-text was added. The filled 64px button is now a stated deviation with a reason (it matches the Done button). Accepted.
- Plan loading: there is now a title-only shell instead of `null`. Accepted.
- Import validation: `exportedAt`, a real-Monday `weekStart`, a cap on allocations and slot week vs. start are now enforced, each with a store case. See the new finding below.
- e2e `/left$/` locator: replaced by the absent "What now?" heading. Fixed.
- `break_` double call: fixed. The `ImportBackup` comma expression: fixed. The Sunday label: now wraps (p1-ac4-sunday-home). The evidence file is renamed to `after-midnight-running`.
- P2.4 before/after pairs across 2 weeks: not done. It's now a stated deviation, and the store round-trip unit test covers 2 weeks, a bonus, an archived category and a running slot. Accepted as stated.

## Criteria
| # | Criterion | Evidence convincing? | Spot-checked |
|---|---|---|---|
| P1.1 | old week's open slots count as expired | Yes (now visible: "1 slot expired") | e2e run |
| P1.2 | no previous week → no recap | Yes (positive anchor + full-screen shot) | e2e run |
| others | unchanged since review.md | as in review.md | e2e run |

## Spec
- [should-fix] src/store/backup.ts:118 — The new check `weekStartOf(new Date(raw.startedAt)) !== raw.weekStart` uses the time zone of the importing device. A valid backup can be rejected when it is restored in a different zone than it was made in. Example: a Berlin slot started on Monday at 00:30 (Sunday 23:30Z) fails on a UTC device. Moving east, a slot started late on Sunday becomes Monday. The fixture in store.test.ts:102 had to change from 23:50Z to 22:50Z because tests pin the zone to Europe/Berlin (test/tz.ts), which is the same symptom. I asked for this check in the first review, so this is partly a problem I caused. — criterion: "categories, items, plans, slot history (dots, recap) and settings are restored exactly" — fix: drop that check, or only allow a difference of at most one day (the stored `weekStart` must be a Monday within ±1 day of the start time), and add a store case for a slot near midnight.

## Standards
- [nit] src/ui/PlanScreen.tsx:24-29 — the loading shell shows only the title, with no "← Back" or week label, so the layout still jumps when the data arrives. — rule: smell (layout shift) — fix: render the Back button and week label in the shell too.
