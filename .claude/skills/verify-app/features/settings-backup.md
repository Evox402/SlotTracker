# Settings and backup

## What it is
Settings: steppers for default slot length (15–240, 15-min steps) and max slots per category (1–5), plus Export / Import. Export downloads
`slottracker-backup-YYYY-MM-DD.json` (`app`, `schema`, `exportedAt`, settings, categories, plans, slots). Import validates everything, asks
for confirmation when data exists, replaces all data in one transaction, or shows an inline error and changes nothing. A fresh install can
import from the setup screen ("Restore from a backup").

## How to get there (user's view)
Settings tab → Backup card. First run: link under "Next".

## Driving it
`node $S/drive.mjs backup mobile <dir>`: length +15 and next slot, max steppers, Export, Import confirm, corrupt import error, clear IndexedDB,
restore on a fresh install, Monday recap.

## Proof
`p2-ac1..6-*`; `notes.exportName`, `notes.exportKeys`, `notes.importError`, `notes.recap`; `p2-backup.json` is the exported file.

## Gotchas
Clearing site data is simulated with `indexedDB.deleteDatabase('slottracker')` then reload.
