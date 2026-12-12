import { expect, test } from '@playwright/test';
import { addCategory, addItems, expectNoAxeViolations, openAt, setupWeek, stepPlan } from './helpers';

test('first run: categories, then plan, then home, and setup never shows again', async ({ page }) => {
  await openAt(page);
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
  await addCategory(page, 'Games', 'Blue');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('2 of 2 · Plan this week')).toBeVisible();
  await stepPlan(page, 'Games', 2);
  await page.getByRole('button', { name: 'Plan 2 slots' }).click();
  await expect(page.getByRole('heading', { name: '2 slots left, 4 days to go' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: '2 slots left, 4 days to go' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Create your categories' })).toHaveCount(0);
});

test('categories: colours are unique, 6 is the maximum, items cap at 5 and edits survive a reload', async ({ page }) => {
  await openAt(page);
  const colours = ['Blue', 'Green', 'Amber', 'Red', 'Purple', 'Teal'];
  for (const [i, colour] of colours.entries()) await addCategory(page, `Cat ${i + 1}`, colour);
  await expect(page.getByRole('button', { name: '+ New category' })).toBeDisabled();

  await addItems(page, 'Cat 1', ['a', 'b', 'c', 'd', 'e']);
  await expect(page.getByRole('textbox', { name: 'New item for Cat 1' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Cat 1' }).getByText('5/5').first()).toBeVisible();

  await page.getByRole('textbox', { name: 'Rename item a' }).fill('alpha');
  await page.getByRole('textbox', { name: 'Rename item a' }).press('Enter');
  await page.getByRole('button', { name: 'Remove item e' }).click();
  await page.getByRole('textbox', { name: 'Rename category Cat 2' }).fill('Garden');
  await page.getByRole('textbox', { name: 'Rename category Cat 2' }).press('Enter');
  // The name shows only after it was written, so wait for it: a reload right after Enter can be faster than the write.
  await expect(page.getByRole('region', { name: 'Garden' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'New item for Cat 1' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Rename item alpha' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Rename item e' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Garden' })).toBeVisible();
});

test('the colour a category uses is disabled for the next one', async ({ page }) => {
  await openAt(page);
  await addCategory(page, 'Games', 'Blue');
  await page.getByRole('button', { name: '+ New category' }).click();
  await expect(page.getByRole('radio', { name: 'Blue' })).toBeDisabled();
  await expect(page.getByRole('radio', { name: 'Green' })).toBeChecked();
});

test('plan steppers clamp at 0 and 3 and the button shows the live total', async ({ page }) => {
  await openAt(page);
  await addCategory(page, 'Games', 'Blue');
  await addCategory(page, 'Project', 'Green');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'One slot less for Games' }).click();
  await expect(page.getByRole('button', { name: 'Plan 0 slots' })).toBeVisible();
  await stepPlan(page, 'Games', 5);
  await expect(page.getByRole('button', { name: 'Plan 3 slots' })).toBeVisible();
  await stepPlan(page, 'Project', 1);
  await expect(page.getByRole('button', { name: 'Plan 4 slots' })).toBeVisible();
});

test('home shows pace card and tiles after planning', async ({ page }) => {
  await setupWeek(page);
  await expect(page.getByText('0 of 5 done')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Games.*2 left/ })).toContainText('Forza · Dark Souls · Mario');
  await expect(page.getByRole('button', { name: /^Project.*1 left/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Reading.*2 left/ })).toBeVisible();
  await expectNoAxeViolations(page);

});

test('while no slot has started the plan can be reopened, changed and cleared to "No plan"', async ({ page }) => {
  await setupWeek(page);
  await page.getByRole('button', { name: 'Edit plan' }).click();
  await expect(page.getByRole('button', { name: 'Plan 5 slots' })).toBeVisible();
  await stepPlan(page, 'Project', 1);
  await page.getByRole('button', { name: 'Plan 6 slots' }).click();
  await expect(page.getByRole('button', { name: /^Project.*2 left/ })).toBeVisible();

  await page.getByRole('button', { name: 'Edit plan' }).click();
  for (const name of ['Games', 'Project', 'Reading']) {
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: `One slot less for ${name}` }).click();
  }
  await page.getByRole('button', { name: 'Plan 0 slots' }).click();
  await expect(page.getByRole('heading', { name: 'No plan for this week' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'No plan for this week' })).toBeVisible();

  await page.getByRole('button', { name: 'Plan this week' }).click();
  await stepPlan(page, 'Project', 2);
  await page.getByRole('button', { name: 'Plan 2 slots' }).click();
  await expect(page.getByRole('heading', { name: '2 slots left, 4 days to go' })).toBeVisible();
});

test('deleting a category (no slot started) asks for confirmation and removes it from Categories, Plan and home', async ({ page }) => {
  await setupWeek(page);
  await page.getByRole('button', { name: 'Categories' }).click();
  await page.getByRole('button', { name: 'Delete Project' }).click();
  await expect(page.getByRole('alertdialog', { name: 'Delete Project?' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Project' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Week' }).click();
  await expect(page.getByRole('heading', { name: '4 slots left, 4 days to go' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Project,/ })).toHaveCount(0);
});
