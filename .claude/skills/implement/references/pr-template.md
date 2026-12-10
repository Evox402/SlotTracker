# PR body template

Short prose, visuals first. Use the glossary terms from `CLAUDE.md`.

```markdown
Closes #N

## Summary
<The smallest visual that makes the change clear: a component tree, call tree, file tree, Mermaid diagram,
or a diff sketch. 1–3 sentences around it.>

## Try it
<Artifact link, if published> · <Deployed preview, if any> · <What to click by hand (1–3 steps)>

## Acceptance criteria
| # | Criterion | Verdict | Evidence |
|---|---|---|---|
| 1 | WHEN … THEN … | ✅ PASS | ![mobile](…) (one per project viewport) |

## Checks
`npm run check` ✅ · `npm run build` ✅ · `npm run test:e2e` ✅ (n tests) · CI: <status>
New tests: <names of tests added, at which seam>

## Merge danger
**Door:** one-way | two-way: <why: data migrations, storage schema and deleted data are one-way>
**Blast radius:** <one word> — <what could break if this is wrong>

## Decision log
- **Fixed:** <review findings fixed in this PR>
- **Accepted risk:** <finding> — <reason>
- **Follow-up:** #M <title>
- **Deviation from ticket:** <if any, with reason>
```
