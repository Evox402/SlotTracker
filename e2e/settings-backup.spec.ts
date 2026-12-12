import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations, setupWeek } from './helpers';

const settings = (page: Page) => page.getByRole('button', { name: 'Settings' }).click();
const week = (page: Page) => page.getByRole('button', { name: 'Week', exact: true }).click();

async function finishGames(page: Page) {
  await page.getByRole('button', { name: /^Games.*2 left/ }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
}

async function exportTo(page: Page, path: string) {
  await settings(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).click();
  const file = await download;
  await file.saveAs(path);
  return file.suggestedFilename();
}

test('default slot length: the next slot uses it, a running slot keeps its own; limits are 15 and 240', async ({ page }) => {
  await setupWeek(page);
  await page.getByRole('button', { name: /^Games.*2 left/ }).click();
  await expect(page.getByText('60 min slot')).toBeVisible();
  await settings(page);
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Default slot length: 15 minutes more' }).click();
  await expect(page.getByRole('status', { name: 'Default slot length' })).toHaveText('90 min');
  await week(page);
  await page.getByRole('button', { name: /^Games running/ }).click();
  await expect(page.getByText('60 min slot')).toBeVisible();
  await page.getByRole('button', { name: 'Done', exact: true }).click();

  await expect(page.getByText('Tap to start · 90 min')).toBeVisible();
  await page.getByRole('button', { name: /^Games.*1 left/ }).click();
  await expect(page.getByText('90 min slot')).toBeVisible();
  await expect(page.getByTestId('countdown')).toHaveText(/^(90:00|89:5\d)$/);
  await page.getByRole('button', { name: 'Cancel · give slot back' }).click();

  await settings(page);
  for (let i = 0; i < 20; i++) await page.getByRole('button', { name: 'Default slot length: 15 minutes more' }).click();
  await expect(page.getByRole('status', { name: 'Default slot length' })).toHaveText('240 min');
  for (let i = 0; i < 20; i++) await page.getByRole('button', { name: 'Default slot length: 15 minutes less' }).click();
  await expect(page.getByRole('status', { name: 'Default slot length' })).toHaveText('15 min');
  await page.reload();
  await settings(page);
  await expect(page.getByRole('status', { name: 'Default slot length' })).toHaveText('15 min');
});

test('max slots per category (1–5) caps the Plan steppers; saved plans keep their counts', async ({ page }) => {
  await setupWeek(page);
  await settings(page);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Max slots per category: one less' }).click();
  await expect(page.getByRole('status', { name: 'Max slots per category' })).toHaveText('1');
  await week(page);
  await page.getByRole('button', { name: 'Edit plan' }).click();
  await expect(page.getByText('Max 1 per category')).toBeVisible();
  await expect(page.getByLabel('Games: 2', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'One slot more for Project' }).click();
  await expect(page.getByLabel('Project: 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'One slot less for Games' }).click();
  await page.getByRole('button', { name: 'One slot more for Games' }).click();
  await page.getByRole('button', { name: 'One slot more for Games' }).click();
  await expect(page.getByLabel('Games: 1', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Settings' }).click();
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Max slots per category: one more' }).click();
  await expect(page.getByRole('status', { name: 'Max slots per category' })).toHaveText('5');
});

test('Export downloads slottracker-backup-YYYY-MM-DD.json with everything', async ({ page }, info) => {
  await setupWeek(page);
  await finishGames(page);
  const path = info.outputPath('backup.json');
  expect(await exportTo(page, path)).toBe('slottracker-backup-2026-12-10.json');
  const file = JSON.parse(await readFile(path, 'utf8'));
  expect(file).toMatchObject({ app: 'slottracker', schema: 1, settings: { defaultLengthMin: 60, maxPerCategory: 3, setupDone: true } });
  expect(typeof file.exportedAt).toBe('string');
  expect(file.categories.map((c: { name: string }) => c.name)).toEqual(['Games', 'Project', 'Reading']);
  expect(file.plans).toHaveLength(1);
  expect(file.slots).toHaveLength(1);
  await expectNoAxeViolations(page);
});

test('importing the export on a fresh install restores categories, plan, history and settings and skips setup', async ({ page }, info) => {
  await setupWeek(page);
  await finishGames(page);
  await settings(page);
  await page.getByRole('button', { name: 'Default slot length: 15 minutes more' }).click();
  const path = info.outputPath('backup.json');
  await exportTo(page, path);

  await page.evaluate(() => new Promise<void>((resolve) => {
    const request = indexedDB.deleteDatabase('slottracker');
    request.onsuccess = () => resolve();
    request.onblocked = () => resolve();
  }));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Create your categories' })).toBeVisible();
  await expectNoAxeViolations(page);

  await page.locator('input[type=file]').setInputFiles(path);
  await expect(page.getByRole('heading', { name: '4 slots left, 4 days to go' })).toBeVisible();
  await expect(page.getByText('1 of 5 done')).toBeVisible();
  await expect(page.getByText('Games 1/2')).toBeVisible();
  await expect(page.getByRole('listitem', { name: 'Thursday, 1 slot done' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Games.*1 left/ })).toContainText('Forza · Dark Souls · Mario');
  await expect(page.getByText('Tap to start · 75 min')).toBeVisible();
  await page.reload();
  await expect(page.getByText('1 of 5 done')).toBeVisible();

  await page.clock.setSystemTime(new Date('2026-12-14T09:00:00+01:00'));
  await page.reload();
  await page.getByRole('button', { name: 'Plan this week' }).click();
  await expect(page.getByRole('region', { name: 'Last week' })).toContainText('1 of 5 done · Games 1/2 · Project 0/1 · Reading 0/2');
});

test('an invalid file shows what is wrong and changes nothing; replacing existing data asks first', async ({ page }) => {
  await setupWeek(page);
  await finishGames(page);
  const bad = {
    notJson: Buffer.from('this is not json {'),
    wrongApp: Buffer.from(JSON.stringify({ app: 'other', schema: 1 })),
    unknownSchema: Buffer.from(JSON.stringify({ app: 'slottracker', schema: 7 })),
    brokenRefs: Buffer.from(JSON.stringify({
      app: 'slottracker', schema: 1, exportedAt: '2026-12-10T11:00:00.000Z',
      settings: { id: 'settings', defaultLengthMin: 60, maxPerCategory: 3, setupDone: true },
      categories: [], plans: [{ weekStart: '2026-12-07', allocations: { ghost: 1 }, bonus: {} }], slots: [],
    })),
  };
  const expected: [keyof typeof bad, RegExp][] = [
    ['notJson', /can't be read as a backup/],
    ['wrongApp', /not a SlotTracker backup/],
    ['unknownSchema', /can't read\..*Details: version 7, expected 1/],
    ['brokenRefs', /a plan includes a category that isn't in the file\..*Details: The plan for 2026-12-07 refers to an unknown category/],
  ];
  await settings(page);
  await page.getByRole('button', { name: 'Import' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Replaces all current data' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Replaces all current data. Import this backup?');
  await dialog.getByRole('button', { name: 'Keep my data' }).click();
  await expect(dialog).toHaveCount(0);

  for (const [name, message] of expected) {
    await page.locator('input[type=file]').setInputFiles({ name: `${name}.json`, mimeType: 'application/json', buffer: bad[name] });
    await expect(page.getByRole('alert').filter({ hasText: 'Import failed, nothing was changed.' })).toContainText(message);
  }
  await expectNoAxeViolations(page);
  await week(page);
  await expect(page.getByText('1 of 5 done')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Games.*1 left/ })).toBeVisible();
  await page.reload();
  await expect(page.getByText('1 of 5 done')).toBeVisible();
});
