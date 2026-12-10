#!/usr/bin/env node
// Usage: node drive.mjs <flow> <mobile|desktop> <evidenceDir> [--scheme light|dark] [--url http://localhost:4173/SlotTracker/]
// Prints one JSON summary line. Exit code 1 when a step fails or the page logged console errors / failed requests.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, devices } from '@playwright/test';

const [flow, viewportName, evidenceDir, ...rest] = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : fallback;
};
const baseURL = opt('url', 'http://localhost:4173/SlotTracker/');
const scheme = opt('scheme', 'light');

const VIEWPORTS = {
  // deviceScaleFactor 1: evidence stays small (390 px wide), cheap for the validator to read and readable in PRs.
  mobile: { ...devices['Pixel 5'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
};

const addCategory = async (page, name, colour) => {
  await page.getByRole('button', { name: '+ New category' }).click();
  await page.getByLabel('Category name').fill(name);
  if (colour) await page.getByLabel(colour, { exact: true }).check({ force: true });
  await page.getByRole('button', { name: 'Add category' }).click();
  await page.getByRole('list', { name: 'Your categories' }).getByText(name, { exact: true }).waitFor();
};
const planAndFinish = async (page) => {
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: /^Plan \d+ slots?$/ }).click();
  await page.getByRole('navigation', { name: 'Main' }).waitFor();
};

const flows = {
  // AC1: first-run screen, add "Reading", still there after reload.
  async 'first-run'({ page, shot }) {
    await page.goto(baseURL);
    await page.getByRole('heading', { name: 'Create your categories' }).waitFor();
    await shot('ac1-empty');
    await addCategory(page, 'Reading');
    const list = page.getByRole('list', { name: 'Your categories' });
    await shot('ac1-added');
    await page.reload();
    await list.getByText('Reading', { exact: true }).waitFor();
    await shot('ac1-after-reload');
  },

  // 3-tab shell, Settings shows the storage status.
  async shell({ page, shot }) {
    await page.goto(baseURL);
    await addCategory(page, 'Reading');
    await planAndFinish(page);
    const tabs = page.getByRole('navigation', { name: 'Main' });
    for (const name of ['Week', 'Categories', 'Settings']) {
      await tabs.getByRole('button', { name }).click();
      await shot(`shell-${name.toLowerCase()}`);
    }
    await page.getByText(/Storage: (persistent|may be cleared)/).waitFor();
  },

  // Setup -> plan 2/1/2 -> home (Thursday); categories rules; edit plan; no plan.
  async plan({ page, shot }) {
    await page.clock.install({ time: new Date('2026-06-04T10:00:00') });
    await page.goto(baseURL);
    await page.getByRole('heading', { name: 'Create your categories' }).waitFor();
    await addCategory(page, 'Reading', 'Teal');
    await shot('ac2-added-teal');
    await page.getByRole('button', { name: '+ New category' }).click();
    if (!(await page.getByLabel('Teal', { exact: true }).isDisabled())) throw new Error('Teal should be disabled once taken');
    await shot('ac2-teal-taken');
    await page.getByRole('button', { name: 'Cancel' }).click();
    for (const n of ['Running', 'Coding', 'Four', 'Five', 'Six']) await addCategory(page, n);
    await shot('ac2-six-categories');
    for (const i of ['Dune', 'Emma', 'Ulysses', 'Ivanhoe', 'Kim']) {
      await page.getByLabel('New item for Reading').fill(i);
      await page.getByRole('button', { name: 'Add item to Reading' }).click();
    }
    await page.getByLabel('New item for Reading').waitFor({ state: 'detached' });
    await page.getByRole('list', { name: 'Your categories' }).getByRole('listitem').first().scrollIntoViewIfNeeded();
    await page.getByText('5/5').first().scrollIntoViewIfNeeded().catch(() => {});
    await shot('ac3-five-items');
    for (const n of ['Four', 'Five', 'Six']) {
      await page.getByRole('button', { name: `Delete ${n}` }).click();
      await shot(`ac4-confirm-delete-${n.toLowerCase()}`);
      await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
    }
    await page.getByRole('button', { name: 'Next' }).click();
    const more = (n) => page.getByRole('button', { name: `One slot more for ${n}` });
    await more('Reading').click({ clickCount: 5 });
    await more('Running').click();
    await more('Coding').click({ clickCount: 2 });
    await page.getByRole('button', { name: 'Plan 6 slots' }).waitFor();
    await shot('ac5-plan-clamped');
    await page.getByRole('button', { name: 'One slot less for Reading' }).click();
    await page.getByRole('button', { name: 'Plan 5 slots' }).click();
    await page.getByText('5 slots left, 4 days to go').waitFor();
    await page.getByText('0 of 5 done').waitFor();
    await shot('ac6-home');
    await page.reload();
    await page.getByText('5 slots left, 4 days to go').waitFor();
    await shot('ac1-after-reload-home');
    await page.getByRole('button', { name: 'Edit plan' }).click();
    for (const n of ['Reading', 'Running', 'Coding']) {
      await page.getByRole('button', { name: `One slot less for ${n}` }).click({ clickCount: 3 });
    }
    await shot('ac8-plan-cleared');
    await page.getByRole('button', { name: 'Plan 0 slots' }).click();
    await page.getByText('No plan for this week').waitFor();
    await shot('ac7-no-plan');
  },

  // Do a slot: plan 2/1/2 on a Thursday; start Games, +/-15, reload, overtime + alert, Done, Cancel, one left, lock, refused delete.
  async slot({ page, shot }) {
    await page.addInitScript(() => {
      window.__vibrations = [];
      navigator.vibrate = (p) => (window.__vibrations.push(p), true);
    });
    await page.clock.install({ time: new Date('2026-06-04T10:00:00') });
    await page.goto(baseURL);
    await addCategory(page, 'Games', 'Blue');
    await addCategory(page, 'Reading');
    await addCategory(page, 'Coding');
    await page.getByLabel('New item for Games').fill('Forza');
    await page.getByRole('button', { name: 'Add item to Games' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    const more = (n) => page.getByRole('button', { name: `One slot more for ${n}` });
    await more('Games').click({ clickCount: 2 });
    await more('Reading').click();
    await more('Coding').click({ clickCount: 2 });
    await page.getByRole('button', { name: 'Plan 5 slots' }).click();
    await page.getByText('5 slots left, 4 days to go').waitFor();
    const tile = (n) => page.getByRole("button", { name: new RegExp(`^${n}, \\d+ left, start slot$`) });
    const done = () => page.getByRole('button', { name: 'Done', exact: true }).click();
    await shot('ac0-home');
    await tile('Games').click();
    await page.getByText('60 min slot').waitFor();
    await shot('ac1-timer-started');
    await page.getByRole('button', { name: '15 minutes more' }).click();
    await page.getByText('75 min slot').waitFor();
    await shot('ac2-plus-15');
    await page.getByRole('button', { name: '15 minutes less' }).click();
    await page.getByRole('button', { name: '← Week' }).click();
    await page.getByRole('button', { name: /^Games running/ }).waitFor();
    await shot('ac3-running-bar');
    await page.clock.fastForward('10:00');
    await page.reload();
    await page.getByText(/^(49:5\d|50:00)$/).waitFor();
    await shot('ac4-after-reload');
    await page.clock.fastForward('51:00');
    await page.getByText("Time's up · tap Done").waitFor();
    const vibrations = await page.evaluate(() => window.__vibrations.length);
    if (vibrations !== 1) throw new Error(`expected 1 vibration, got ${vibrations}`);
    await shot('ac5-overtime');
    await done();
    await page.getByText('4 slots left, 4 days to go').waitFor();
    await page.getByRole('listitem', { name: 'Thursday, 1 slot done' }).waitFor();
    await shot('ac6-done');
    await tile('Reading').click();
    await page.getByRole('button', { name: 'Cancel · give slot back' }).click();
    await page.getByText('4 slots left, 4 days to go').waitFor();
    await shot('ac7-cancelled');
    for (const n of ['Games', 'Reading']) {
      await tile(n).click();
      await done();
    }
    await page.getByRole('heading', { name: 'Only one left. No decision needed.' }).waitFor();
    await shot('ac8-one-left');
    await page.getByRole('button', { name: 'Edit plan' }).click();
    await page.getByText('Locked for this week').waitFor();
    await shot('ac9-locked');
    await page.getByRole('button', { name: '← Back' }).click();
    await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Categories' }).click();
    await page.getByRole('button', { name: 'Delete Coding' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
    await page.getByText('Has open slots this week — delete after this week').waitFor();
    await shot('ac10-delete-refused');
  },

  // Offline after first load: reload without network, add a category.
  async offline({ page, context, shot }) {
    await page.goto(baseURL);
    await page.evaluate(() => navigator.serviceWorker.ready);
    // Let fonts and precaching finish so the reload doesn't abort in-flight requests.
    await page.evaluate(() => document.fonts.ready);
    await page.waitForLoadState('networkidle');
    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await page.getByRole('heading', { name: 'Create your categories' }).waitFor();
    await shot('offline-reload');
    await addCategory(page, 'Offline read');
    await shot('offline-added');
  },
};

if (!flows[flow] || !VIEWPORTS[viewportName] || !evidenceDir) {
  console.error(`usage: drive.mjs <${Object.keys(flows).join('|')}> <mobile|desktop> <evidenceDir> [--scheme light|dark] [--url ...]`);
  process.exit(2);
}

mkdirSync(evidenceDir, { recursive: true });
// Playwright's own Chromium first; Chrome for Testing ($CHROME_PATH) as the fallback.
// In the cloud sandbox the bundled browser is not installed, so $CHROME_PATH is what works.
async function launch() {
  try {
    return await chromium.launch();
  } catch {
    return chromium.launch({ executablePath: process.env.CHROME_PATH });
  }
}

const browser = await launch();
const context = await browser.newContext({ ...VIEWPORTS[viewportName], colorScheme: scheme });
const page = await context.newPage();
const consoleErrors = [];
const failedRequests = [];
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
page.on('pageerror', (e) => consoleErrors.push(String(e)));
page.on('requestfailed', (r) => failedRequests.push(`${r.url()} ${r.failure()?.errorText}`));
page.on('response', (r) => r.status() >= 400 && failedRequests.push(`${r.url()} ${r.status()}`));

const screenshots = [];
const shot = async (name) => {
  const file = join(evidenceDir, `${name}-${viewportName}-${scheme}.png`);
  await page.screenshot({ path: file }); // viewport-sized; scroll first if a criterion is below the fold
  screenshots.push(file);
};

let error = null;
try {
  await flows[flow]({ page, context, shot });
} catch (e) {
  error = String(e);
  await shot(`FAILED-${flow}`).catch(() => {});
}
await browser.close();

// Requests failing because we went offline (or the reload aborted in-flight ones) are expected in the offline flow.
const requests = flow === 'offline' ? failedRequests.filter((r) => !/ERR_INTERNET_DISCONNECTED|ERR_ABORTED/.test(r)) : failedRequests;
const ok = !error && consoleErrors.length === 0 && requests.length === 0;
console.log(JSON.stringify({ flow, viewport: viewportName, scheme, ok, error, consoleErrors, failedRequests: requests, screenshots }));
process.exit(ok ? 0 : 1);
