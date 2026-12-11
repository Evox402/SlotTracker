import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations, setupWeek } from './helpers';

const stubVibrate = (page: Page) =>
  page.addInitScript(() => {
    const calls: unknown[] = [];
    Object.assign(window, { __vibrations: calls });
    navigator.vibrate = (pattern) => {
      calls.push(pattern);
      return true;
    };
  });
const vibrations = (page: Page) => page.evaluate(() => (window as unknown as { __vibrations: unknown[] }).__vibrations.length);

const start = (page: Page, name: RegExp) => page.getByRole('button', { name }).click();
const countdown = (page: Page) => page.getByTestId('countdown');

test('starting a slot opens the timer with name, 60:00 countdown and items; ±15 adjusts within 15–240', async ({ page }) => {
  await setupWeek(page);
  await start(page, /^Games.*2 left/);
  await expect(page.getByRole('heading', { name: 'Games' })).toBeVisible();
  await expect(countdown(page)).toHaveText(/^(60:00|59:5\d)$/);
  await expect(page.getByRole('list', { name: 'Items' })).toContainText('Dark Souls');
  await expect(page.getByText('60 min slot')).toBeVisible();

  await page.getByRole('button', { name: '15 minutes more' }).click();
  await expect(page.getByText('75 min slot')).toBeVisible();
  await page.getByRole('button', { name: '15 minutes less' }).click();
  await page.getByRole('button', { name: '15 minutes less' }).click();
  await expect(page.getByText('45 min slot')).toBeVisible();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: '15 minutes less' }).click();
  await expect(page.getByText('15 min slot')).toBeVisible();
  await page.getByRole('button', { name: '15 minutes less' }).click();
  await expect(page.getByText('15 min slot')).toBeVisible();
  await expectNoAxeViolations(page);
});

test('a running slot turns the tiles into a running bar, blocks other slots and survives a reload', async ({ page }) => {
  await setupWeek(page);
  await start(page, /^Games.*2 left/);
  await page.getByRole('button', { name: '← Week' }).click();
  await expect(page.getByRole('button', { name: /^Games running/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Project.*left/ })).toHaveCount(0);

  await page.clock.runFor(10 * 60_000);
  await expect(page.getByRole('button', { name: /^Games running/ })).toContainText(/49:5\d|50:0\d/);
  await page.reload();
  await expect(page.getByRole('button', { name: /^Games running/ })).toContainText(/(49|50):\d\d/);
  await page.getByRole('button', { name: /^Games running/ }).click();
  await expect(countdown(page)).toHaveText(/^(49|50):\d\d$/);
});

test('time running out rings once and shows overtime until Done', async ({ page }) => {
  await stubVibrate(page);
  await setupWeek(page);
  await start(page, /^Games.*2 left/);
  await page.clock.runFor(59 * 60_000);
  expect(await vibrations(page)).toBe(0);
  await page.clock.runFor(2 * 60_000 + 13_000);
  await expect(countdown(page)).toHaveText(/^\+0[12]:\d\d$/);
  await expect(page.getByText("Time's up · tap Done").first()).toBeVisible();
  await page.clock.runFor(60_000);
  expect(await vibrations(page)).toBe(1);
  await expectNoAxeViolations(page);
});

test('Done counts the slot: tile count, today dot, pace and chips update; Cancel gives it back', async ({ page }) => {
  await setupWeek(page);
  await start(page, /^Games.*2 left/);
  await page.getByRole('button', { name: 'Cancel · give slot back' }).click();
  await expect(page.getByRole('button', { name: /^Games.*2 left/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: '5 slots left, 4 days to go' })).toBeVisible();
  await expect(page.getByRole('listitem', { name: 'Thursday, 0 slots done' })).toBeVisible();

  await start(page, /^Games.*2 left/);
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Games.*1 left/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: '4 slots left, 4 days to go' })).toBeVisible();
  await expect(page.getByText('1 of 5 done')).toBeVisible();
  await expect(page.getByRole('listitem', { name: 'Thursday, 1 slot done' })).toBeVisible();
  await expect(page.getByText('Games 1/2')).toBeVisible();
  await page.reload();
  await expect(page.getByText('1 of 5 done')).toBeVisible();
  await expectNoAxeViolations(page);
});

test('finishing categories ends in "Only one left", a Done chip, a locked plan and a refused delete', async ({ page }) => {
  await setupWeek(page);
  for (const name of [/^Games.*2 left/, /^Games.*1 left/, /^Project.*1 left/]) {
    await start(page, name);
    await page.getByRole('button', { name: 'Done', exact: true }).click();
  }
  await expect(page.getByRole('heading', { name: 'Only one left. No decision needed.' })).toBeVisible();
  await expect(page.getByText('Games 2/2')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Games.*left/ })).toHaveCount(0);

  await page.getByRole('button', { name: 'View plan' }).click();
  await expect(page.getByText('Locked for this week')).toBeVisible();
  await expect(page.getByRole('button', { name: 'One slot more for Reading' })).toBeDisabled();
  await page.getByRole('button', { name: '← Back' }).click();

  await page.getByRole('button', { name: 'Categories' }).click();
  await page.getByRole('button', { name: 'Delete Reading' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Has open slots this week — delete after this week');
  await expect(page.getByRole('region', { name: 'Reading' })).toBeVisible();
});

test('starting and cancelling a slot locks the plan', async ({ page }) => {
  await setupWeek(page);
  await start(page, /^Reading.*2 left/);
  await page.getByRole('button', { name: 'Cancel · give slot back' }).click();
  await page.getByRole('button', { name: 'View plan' }).click();
  await expect(page.getByText('Locked for this week')).toBeVisible();
});
