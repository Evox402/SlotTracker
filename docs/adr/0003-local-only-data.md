# 0003: Local-only data with JSON backup

## Context
Single user, mostly one phone, hosted for free on GitHub Pages, where no backend is possible. Sync would need a
server, accounts and secrets. Safari may evict the storage of non-installed sites after about 7 days without use.

## Decision
All data lives in IndexedDB (Dexie) on the device. There's no account and no network besides loading the app.
Settings offers a versioned JSON export and a validating, all-or-nothing import. The app requests
`navigator.storage.persist()` and nudges the user to install it.

## Consequences
- Private, offline and free. There's nothing to run or secure.
- Losing the phone or clearing site data without an export loses the data. This is accepted and mitigated by persistence and the backup.
- Phone and desktop don't sync. If that's ever needed, it's a new ADR (e.g. PocketBase or Supabase) and the store module gets a second implementation.
