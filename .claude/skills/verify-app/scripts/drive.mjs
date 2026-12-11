#!/usr/bin/env node
// Drives the production build like a user and saves viewport-sized screenshots.
// Usage: node drive.mjs <flow> <viewport> <evidenceDir> [baseUrl]
//   flow:     setup | planning | slot | pwa | rollover | sunday | bonus | backup   (see features/)
//   viewport: mobile (390x844, the only viewport in docs/DESIGN.md)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(`${process.cwd()}/`);
const { chromium } = require('@playwright/test');

const [flow, viewportName = 'mobile', outDir = '.agent/evidence', baseUrl = 'http://localhost:4173/SlotTracker/'] = process.argv.slice(2);
const VIEWPORTS = { mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } };
const viewport = VIEWPORTS[viewportName];
if (!flow || !viewport) {
  console.error('usage: drive.mjs <setup|planning|slot|pwa|rollover|sunday|bonus|backup> mobile <evidenceDir> [baseUrl]');
  process.exit(2);
}
fs.mkdirSync(outDir, { recursive: true });

const THURSDAY = new Date('2026-12-10T12:00:00+01:00');
const consoleErrors = [];
const failedRequests = [];
const shots = [];
const notes = {};

// Playwright's bundled Chromium first; the preinstalled Chrome ($CHROME_PATH) is the fallback (worked here).
async function launch() {
  try {
    return await chromium.launch();
  } catch {
    return chromium.launch({ executablePath: process.env.CHROME_PATH });
  }
}

const browser = await launch();
const context = await browser.newContext({ ...viewport, timezoneId: 'Europe/Berlin', serviceWorkers: 'allow' });
const page = await context.newPage();
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
page.on('pageerror', (e) => consoleErrors.push(String(e)));
page.on('requestfailed', (r) => failedRequests.push(`${r.method()} ${r.url()} ${r.failure()?.errorText}`));
await page.addInitScript(() => {
  window.__vibrations = [];
  navigator.vibrate = (p) => (window.__vibrations.push(p), true);
});

const shot = async (name) => {
  const file = path.join(outDir, `${name}-${viewportName}.png`);
  await page.screenshot({ path: file });
  shots.push(file);
};
const click = (role, name, opts = {}) => page.getByRole(role, { name, ...opts }).click();
const see = (loc) => loc.waitFor({ state: 'visible', timeout: 5000 });
const addCategory = async (name, colour) => {
  const open = page.getByRole('button', { name: '+ New category' });
  if (await open.isVisible()) await open.click();
  await page.getByRole('textbox', { name: 'Category name' }).fill(name);
  if (colour) await page.getByRole('radio', { name: colour }).check();
  await click('button', 'Add', { exact: true });
  await see(page.getByRole('region', { name }));
};
const addItems = async (cat, items) => {
  for (const item of items) {
    await page.getByRole('textbox', { name: `New item for ${cat}` }).fill(item);
    await click('button', `Add item to ${cat}`);
    await see(page.getByRole('textbox', { name: `Rename item ${item}` }));
  }
};
const plus = async (cat, n) => {
  for (let i = 0; i < n; i++) await click('button', `One slot more for ${cat}`);
};
const open = async () => {
  await page.clock.install({ time: THURSDAY });
  await page.goto(baseUrl);
};
const setupThree = async () => {
  await addCategory('Games', 'Blue');
  await addItems('Games', ['Forza', 'Dark Souls', 'Mario']);
  await addCategory('Project', 'Green');
  await addItems('Project', ['SlotTracker']);
  await addCategory('Reading', 'Amber');
  await addItems('Reading', ['Project Hail Mary', 'Atomic Habits']);
  await click('button', 'Next');
  await plus('Games', 2);
  await plus('Project', 1);
  await plus('Reading', 2);
};
const planThree = async () => {
  await setupThree();
  await shot('p2-ac1-plan');
  await click('button', 'Plan 5 slots');
  await see(page.getByRole('heading', { name: '5 slots left, 4 days to go' }));
};

const finishSlot = async (name) => {
  await click('button', name);
  await click('button', 'Done', { exact: true });
};
const jumpTo = async (iso) => {
  await page.clock.setSystemTime(new Date(iso));
  await page.reload();
};
const fourOfFive = async () => {
  for (const n of [/^Games.*2 left/, /^Games.*1 left/, /^Reading.*2 left/, /^Reading.*1 left/]) await finishSlot(n);
  await see(page.getByText('4 of 5 done'));
};

const flows = {
  async setup() {
    await open();
    await see(page.getByRole('heading', { name: 'Create your categories' }));
    await shot('p1-ac1-empty');
    await page.getByRole('textbox', { name: 'Category name' }).fill('Reading');
    await click('button', 'Add', { exact: true });
    await see(page.getByRole('region', { name: 'Reading' }));
    await shot('p1-ac1-added');
    await page.reload();
    await see(page.getByRole('region', { name: 'Reading' }));
    await shot('p1-ac1-after-reload');
    await page.emulateMedia({ colorScheme: 'dark' });
    await shot('p1-dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await context.setOffline(true);
    await page.reload();
    await see(page.getByRole('region', { name: 'Reading' }));
    await addCategory('Offline', 'Green');
    await shot('p1-offline');
    await context.setOffline(false);
    await click('button', 'Next');
    await plus('Reading', 1);
    await click('button', 'Plan 1 slot');
    await click('button', 'Settings');
    await see(page.getByTestId('storage-status'));
    notes.storage = await page.getByTestId('storage-status').innerText();
    await shot('p1-storage');
  },

  async planning() {
    await open();
    await see(page.getByRole('button', { name: 'Next' }));
    await shot('p2-ac1-setup-empty');
    for (const [i, c] of ['Blue', 'Green', 'Amber', 'Red', 'Purple', 'Teal'].entries()) await addCategory(`Cat ${i + 1}`, c);
    notes.newCategoryDisabledAt6 = await page.getByRole('button', { name: '+ New category' }).isDisabled();
    await shot('p2-ac2-six-categories');
    await addItems('Cat 1', ['a', 'b', 'c', 'd', 'e']);
    await page.getByRole('region', { name: 'Cat 1' }).scrollIntoViewIfNeeded();
    notes.addItemHiddenAt5 = (await page.getByRole('textbox', { name: 'New item for Cat 1' }).count()) === 0;
    await shot('p2-ac3-five-items');
    await page.getByRole('textbox', { name: 'Rename item a' }).fill('alpha');
    await page.getByRole('textbox', { name: 'Rename item a' }).press('Enter');
    await page.getByRole('textbox', { name: 'Rename category Cat 2' }).fill('Garden');
    await page.getByRole('textbox', { name: 'Rename category Cat 2' }).press('Enter');
    await click('button', 'Remove item e');
    await page.reload();
    await see(page.getByRole('textbox', { name: 'Rename item alpha' }));
    await see(page.getByRole('region', { name: 'Garden' }));
    await shot('p2-ac3-renamed-after-reload');
    for (const n of ['Cat 3', 'Cat 4', 'Cat 5', 'Cat 6']) {
      await click('button', `Delete ${n}`);
      await click('button', 'Delete', { exact: true });
      await page.getByRole('region', { name: n }).waitFor({ state: 'detached' });
    }
    await shot('p2-ac4-deleted');
    await click('button', 'Next');
    await click('button', 'One slot less for Cat 1');
    await plus('Cat 1', 5);
    notes.clampMax = await page.getByRole('button', { name: 'Plan 3 slots' }).isVisible();
    await shot('p2-ac5-plan-clamped');
    await click('button', 'Plan 3 slots');
    await see(page.getByRole('heading', { name: '3 slots left, 4 days to go' }));
    await shot('p2-ac6-home');
    await click('button', 'Edit plan');
    for (let i = 0; i < 3; i++) await click('button', 'One slot less for Cat 1');
    await click('button', 'Plan 0 slots');
    await see(page.getByRole('heading', { name: 'No plan for this week' }));
    await shot('p2-ac7-no-plan');
    await click('button', 'Plan this week');
    await plus('Garden', 1);
    await shot('p2-ac8-plan-reopened');
  },

  async slot() {
    await open();
    await planThree();
    await shot('p2-ac6-home-planned');
    await click('button', /^Games.*2 left/);
    await see(page.getByRole('heading', { name: 'Games' }));
    await shot('p3-ac1-timer');
    await click('button', '15 minutes more');
    await see(page.getByText('75 min slot'));
    await shot('p3-ac2-plus15');
    await click('button', '15 minutes less');
    await click('button', '← Week');
    await shot('p3-ac3-running-bar');
    await page.clock.runFor(10 * 60_000);
    await page.reload();
    await see(page.getByRole('button', { name: /^Games running/ }));
    await shot('p3-ac4-reload-running');
    await click('button', /^Games running/);
    await page.clock.runFor(50 * 60_000 + 2 * 60_000 + 13_000);
    await see(page.getByText("Time's up · tap Done").first());
    await page.clock.runFor(5_000);
    notes.vibrations = await page.evaluate(() => window.__vibrations.length);
    await shot('p3-ac5-overtime');
    await click('button', 'Done', { exact: true });
    await see(page.getByText('1 of 5 done'));
    await shot('p3-ac6-done');
    await click('button', /^Reading.*2 left/);
    await click('button', 'Cancel · give slot back');
    await see(page.getByRole('button', { name: /^Reading.*2 left/ }));
    await shot('p3-ac7-cancelled');
    await click('button', /^Games.*1 left/);
    await click('button', 'Done', { exact: true });
    await click('button', /^Project.*1 left/);
    await click('button', 'Done', { exact: true });
    await see(page.getByRole('heading', { name: 'Only one left. No decision needed.' }));
    await shot('p3-ac6-ac8-one-left');
    await click('button', 'View plan');
    await see(page.getByText('Locked for this week'));
    await shot('p3-ac9-plan-locked');
    await click('button', '← Back');
    await click('button', 'Categories');
    await click('button', 'Delete Reading');
    await click('button', 'Delete', { exact: true });
    await see(page.getByRole('alert'));
    await shot('p3-ac10-delete-refused');
  },

  async rollover() {
    await open();
    await planThree();
    await click('button', 'Edit plan');
    await see(page.getByLabel('Games: 2', { exact: true }));
    notes.noRecapWithoutPreviousWeek = (await page.getByRole('region', { name: 'Last week' }).count()) === 0 && (await page.getByRole('button', { name: 'Same as last week' }).count()) === 0;
    await shot('p1-ac2-no-previous-week');
    await click('button', 'Plan 5 slots');
    await fourOfFive();
    await shot('p1-ac1-thursday-4-of-5');
    await jumpTo('2026-12-14T00:01:00+01:00');
    await see(page.getByRole('heading', { name: 'No plan for this week' }));
    await shot('p1-ac1-monday-no-plan');
    await click('button', 'Plan this week');
    await see(page.getByRole('region', { name: 'Last week' }));
    notes.recap = await page.getByRole('region', { name: 'Last week' }).innerText();
    await shot('p1-ac2-recap-prefilled');
    await click('button', 'One slot more for Games');
    await click('button', 'One slot less for Project');
    await shot('p1-ac3-steppers-changed');
    await click('button', 'Same as last week');
    await shot('p1-ac3-same-as-last-week');
    await click('button', 'Plan 5 slots');
    await see(page.getByRole('heading', { name: '5 slots left, 7 days to go' }));
    await shot('p1-ac1-monday-new-plan');
  },

  async sunday() {
    await open();
    await planThree();
    await fourOfFive();
    await jumpTo('2026-12-13T10:00:00+01:00');
    await see(page.getByRole('button', { name: 'Plan next week' }));
    await shot('p1-ac4-sunday-home');
    await click('button', 'Plan next week');
    await see(page.getByRole('region', { name: 'Last week' }));
    await click('button', 'One slot less for Reading');
    await shot('p1-ac4-plan-next-week');
    await click('button', 'Plan 4 slots');
    await see(page.getByRole('heading', { name: '1 slot left, 1 day to go' }));
    await jumpTo('2026-12-13T23:50:00+01:00');
    await click('button', /^Project.*1 left/);
    await shot('p1-ac5-started-sunday-2350');
    await click('button', '← Week');
    await jumpTo('2026-12-14T00:10:00+01:00');
    await click('button', /^Project running/);
    await shot('p1-ac5-after-midnight-running');
    await click('button', 'Done', { exact: true });
    await see(page.getByRole('heading', { name: '4 slots left, 7 days to go' }));
    await shot('p1-ac4-monday-next-week-active');
    notes.mondayPlanEditable = await page.getByRole('button', { name: 'Edit plan' }).isVisible();
    await click('button', 'Edit plan');
    await see(page.getByRole('region', { name: 'Last week' }));
    notes.recap = await page.getByRole('region', { name: 'Last week' }).innerText();
    await shot('p1-ac5-recap-counts-old-week');
  },

  async bonus() {
    await open();
    await planThree();
    await click('button', 'Edit plan');
    await plus('Games', 1);
    await click('button', 'Plan 6 slots');
    for (const n of [/^Games.*3 left/, /^Games.*2 left/, /^Games.*1 left/, /^Project.*1 left/, /^Reading.*2 left/]) await finishSlot(n);
    notes.noBonusBeforeComplete = (await page.getByText('Week complete.').count()) === 0;
    await shot('p1-ac6-one-left');
    await finishSlot(/^Reading.*1 left/);
    await see(page.getByText('Week complete.'));
    await shot('p1-ac6-week-complete');
    await click('button', 'Add bonus slot');
    await shot('p1-ac7-pick-category');
    await click('button', 'Games, add bonus slot');
    await see(page.getByRole('button', { name: /^Games.*1 left/ }));
    await shot('p1-ac7-tile-back');
    await page.reload();
    await see(page.getByRole('button', { name: /^Games.*1 left/ }));
    await shot('p1-ac7-after-reload');
  },

  async backup() {
    await open();
    await planThree();
    await finishSlot(/^Games.*2 left/);
    await click('button', 'Settings');
    await shot('p2-ac1-settings');
    await click('button', 'Default slot length: 15 minutes more');
    await shot('p2-ac1-length-75');
    await click('button', 'Week');
    await click('button', /^Games.*1 left/);
    await see(page.getByText('75 min slot'));
    await shot('p2-ac1-next-slot-75');
    await click('button', 'Cancel · give slot back');
    await click('button', 'Settings');
    for (let i = 0; i < 2; i++) await click('button', 'Max slots per category: one less');
    await shot('p2-ac2-max-1');
    await click('button', 'Week');
    await click('button', 'View plan');
    await shot('p2-ac2-plan-max-1-unchanged');
    await click('button', '← Back');
    await click('button', 'Settings');
    await click('button', 'Max slots per category: one more');
    await click('button', 'Max slots per category: one more');
    const download = page.waitForEvent('download');
    await click('button', 'Export');
    const file = await download;
    const backupPath = path.join(outDir, 'p2-backup.json');
    await file.saveAs(backupPath);
    notes.exportName = file.suggestedFilename();
    notes.exportKeys = Object.keys(JSON.parse(fs.readFileSync(backupPath, 'utf8'))).sort();
    await shot('p2-ac3-exported');

    await click('button', 'Import');
    await see(page.getByRole('alertdialog', { name: 'Replaces all current data' }));
    await shot('p2-ac6-confirm');
    await click('button', 'Replace');
    const bad = path.join(outDir, 'p2-corrupt.json');
    fs.writeFileSync(bad, JSON.stringify({ app: 'slottracker', schema: 1, exportedAt: '2026-12-10T11:00:00.000Z', settings: { defaultLengthMin: 60, maxPerCategory: 3, setupDone: true }, categories: [], plans: [{ weekStart: '2026-12-07', allocations: { ghost: 1 }, bonus: {} }], slots: [] }));
    await page.locator('input[type=file]').setInputFiles(bad);
    await see(page.getByRole('alert').filter({ hasText: 'Import failed' }));
    notes.importError = await page.getByRole('alert').filter({ hasText: 'Import failed' }).innerText();
    await shot('p2-ac5-import-error');
    await click('button', 'Week');
    await see(page.getByText('1 of 5 done'));
    await shot('p2-ac5-data-unchanged');

    await page.evaluate(() => new Promise((resolve) => {
      const r = indexedDB.deleteDatabase('slottracker');
      r.onsuccess = r.onblocked = () => resolve();
    }));
    await page.reload();
    await see(page.getByRole('heading', { name: 'Create your categories' }));
    await shot('p2-ac4-fresh-install');
    await page.locator('input[type=file]').setInputFiles(backupPath);
    await see(page.getByText('1 of 5 done'));
    await shot('p2-ac4-restored-home');
    await click('button', 'Settings');
    await shot('p2-ac4-restored-settings');
    await click('button', 'Categories');
    await shot('p2-ac4-restored-categories');
    await click('button', 'Week');
    await jumpTo('2026-12-14T09:00:00+01:00');
    await click('button', 'Plan this week');
    await see(page.getByRole('region', { name: 'Last week' }));
    notes.recap = await page.getByRole('region', { name: 'Last week' }).innerText();
    await shot('p2-ac4-restored-recap');
  },

  async pwa() {
    await open();
    await see(page.getByRole('heading', { name: 'Create your categories' }));
    await page.evaluate(() => navigator.serviceWorker.ready);
    const cdp = await context.newCDPSession(page);
    const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
    notes.installabilityErrors = installabilityErrors; // 'in-incognito' is expected in automated contexts
    notes.manifest = await page.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json());
    notes.serviceWorkerScope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    fs.writeFileSync(path.join(outDir, 'p1-installability.json'), JSON.stringify(notes, null, 2));
  },
};

if (!flows[flow]) {
  console.error(`unknown flow ${flow}`);
  process.exit(2);
}
let error = null;
try {
  await flows[flow]();
} catch (e) {
  error = String(e);
}
await browser.close();
console.log(JSON.stringify({ flow, viewport: viewportName, shots, notes, consoleErrors, failedRequests, error }, null, 2));
process.exit(error || consoleErrors.length ? 1 : 0);
