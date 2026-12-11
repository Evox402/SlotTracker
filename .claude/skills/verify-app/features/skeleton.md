# Walking skeleton

## What it is
The first-run screen "Create your categories", persisted in IndexedDB, with a 3-tab shell, light/dark by system setting,
PWA install + offline, and a storage-persistence status in Settings.

## How to get there (user's view)
Open the app with no data. Add a category with the name field and "Add". Settings tab shows "Storage: persistent / may be cleared".

## Driving it
`node $S/drive.mjs setup mobile <dir>`: type "Reading", Add, reload, switch to dark, go offline + reload + add a second category,
then plan one slot and open Settings. `node $S/drive.mjs pwa mobile <dir>`: manifest, service-worker scope, `Page.getInstallabilityErrors`.

## Proof
`p1-ac1-*` (list survives reload), `p1-dark-mobile.png`, `p1-offline-mobile.png`, `p1-storage-mobile.png`, `p1-installability.json`
(only the automation-only `in-incognito` error may appear).

## Gotchas
Storage persistence is usually "may be cleared" in headless Chrome; both texts are valid. The service worker needs one full load before offline works.
