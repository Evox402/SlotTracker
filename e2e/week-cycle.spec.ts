import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations, setupWeek, stepPlan } from './helpers';

const MONDAY_0001 = new Date('2026-12-14T00:01:00+01:00');
const SUNDAY_10 = new Date('2026-12-13T10:00:00+01:00');

async function jumpTo(page: Page, time: Date) {
  await page.clock.setSystemTime(time);
  await page.reload();
}

async function finish(page: Page, name: RegExp) {
  await page.getByRole('button', { name }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
}

/** Thursday: Games 2/2 and Reading 2/2 done, Project 0/1 untouched. */
async function fourOfFive(page: Page) {
  await finish(page, /^Games.*2 left/);
  await finish(page, /^Games.*1 left/);
  await finish(page, /^Reading.*2 left/);
  await finish(page, /^Reading.*1 left/);
  await expect(page.getByText('4 of 5 done')).toBeVisible();
}

test('the week rolls over: Monday shows no plan, Plan has the recap and pre-filled steppers, "Same as last week" resets them', async ({ page }) => {
  await setupWeek(page);
  await fourOfFive(page);

  await jumpTo(page, MONDAY_0001);
  await expect(page.getByRole('heading', { name: 'No plan for this week' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What now?' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Plan this week' }).click();
  await expect(page.getByRole('region', { name: 'Last week' })).toContainText('4 of 5 done · Games 2/2 · Project 0/1 · Reading 2/2');
  await expect(page.getByRole('region', { name: 'Last week' })).toContainText('1 slot expired');
  await expect(page.getByLabel('Games: 2', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Project: 1', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Reading: 2', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Plan 5 slots' })).toBeVisible();
  await expectNoAxeViolations(page);

  await stepPlan(page, 'Games', 1);
  await page.getByRole('button', { name: 'One slot less for Project' }).click();
  await expect(page.getByRole('button', { name: 'Plan 5 slots' })).toBeVisible();
  await stepPlan(page, 'Project', 1);
  await stepPlan(page, 'Games', 1);
  await expect(page.getByLabel('Games: 3', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Same as last week' }).click();
  await expect(page.getByLabel('Games: 2', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Project: 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Plan 5 slots' }).click();
  await expect(page.getByRole('heading', { name: '5 slots left, 7 days to go' })).toBeVisible();
  await expect(page.getByText('0 of 5 done')).toBeVisible();
});

test('without a previous week Plan shows no recap and no "Same as last week"', async ({ page }) => {
  await setupWeek(page);
  await page.getByRole('button', { name: 'Edit plan' }).click();
  await expect(page.getByLabel('Games: 2', { exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Last week' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Same as last week' })).toHaveCount(0);
});

test('on Sunday home offers "Plan next week"; on Monday that plan is active and unlocked', async ({ page }) => {
  await setupWeek(page);
  await expect(page.getByRole('button', { name: 'Plan next week' })).toHaveCount(0);
  await jumpTo(page, SUNDAY_10);
  await page.getByRole('button', { name: 'Plan next week' }).click();
  await expect(page.getByRole('region', { name: 'Last week' })).toContainText('0 of 5 done');
  await stepPlan(page, 'Project', 1);
  await page.getByRole('button', { name: 'Plan 6 slots' }).click();
  await expect(page.getByRole('heading', { name: '5 slots left, 1 day to go' })).toBeVisible();

  // Midnight passes while the app stays open: the 30 s tick rolls the week over without a reload.
  await page.clock.setSystemTime(MONDAY_0001);
  await page.clock.runFor(31_000);
  await expect(page.getByRole('heading', { name: '6 slots left, 7 days to go' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit plan' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Plan next week' })).toHaveCount(0);
});

test('a slot started Sunday 23:50 and finished after midnight counts for the week it started in', async ({ page }) => {
  await setupWeek(page);
  await jumpTo(page, new Date('2026-12-13T23:50:00+01:00'));
  await page.getByRole('button', { name: /^Games.*2 left/ }).click();
  await page.getByRole('button', { name: '← Week' }).click();
  await jumpTo(page, new Date('2026-12-14T00:10:00+01:00'));
  await page.getByRole('button', { name: /^Games running/ }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'No plan for this week' })).toBeVisible();
  await expect(page.getByText('1 of 5 done')).toHaveCount(0);
  await page.getByRole('button', { name: 'Plan this week' }).click();
  await expect(page.getByRole('region', { name: 'Last week' })).toContainText('1 of 5 done · Games 1/2 · Project 0/1 · Reading 0/2');
});

test('"Week complete." and "Add bonus slot" appear only when everything is done; a bonus in a category at its max brings its tile back', async ({ page }) => {
  await setupWeek(page);
  await page.getByRole('button', { name: 'Edit plan' }).click();
  await stepPlan(page, 'Games', 1);
  await page.getByRole('button', { name: 'Plan 6 slots' }).click();
  await expect(page.getByText('Week complete.')).toHaveCount(0);

  for (const name of [/^Games.*3 left/, /^Games.*2 left/, /^Games.*1 left/, /^Project.*1 left/, /^Reading.*2 left/]) await finish(page, name);
  await expect(page.getByText('Week complete.')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add bonus slot' })).toHaveCount(0);
  await finish(page, /^Reading.*1 left/);

  await expect(page.getByText('Week complete.')).toBeVisible();
  await expect(page.getByText('Every slot done').first()).toBeVisible();
  await expectNoAxeViolations(page);
  await page.getByRole('button', { name: 'Add bonus slot' }).click();
  await page.getByRole('button', { name: 'Games, add bonus slot' }).click();

  await expect(page.getByText('Week complete.')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Games.*1 left/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: '1 slot left, 4 days to go' })).toBeVisible();
  await expect(page.getByText('6 of 7 done')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /^Games.*1 left/ })).toBeVisible();
  await finish(page, /^Games.*1 left/);
  await expect(page.getByText('Week complete.')).toBeVisible();
});
