import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { addCategory, THURSDAY } from './helpers';

test('first run: categories, plan 2/1/2, home pace card and tiles, survives reload', async ({ page }) => {
  await page.clock.install({ time: THURSDAY });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Create your categories' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();

  await addCategory(page, 'Reading');
  await addCategory(page, 'Running');
  await addCategory(page, 'Coding');
  await page.getByLabel('New item for Reading').fill('Dune');
  await page.getByRole('button', { name: 'Add item to Reading' }).click();

  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('heading', { name: 'Plan your week' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Plan 0 slots' })).toBeVisible();

  const more = (name: string) => page.getByRole('button', { name: `One slot more for ${name}` });
  await more('Reading').click({ clickCount: 2 });
  await more('Running').click();
  await more('Coding').click({ clickCount: 2 });
  await page.getByRole('button', { name: 'Plan 5 slots' }).click();

  const check = async () => {
    await expect(page.getByText('5 slots left, 4 days to go')).toBeVisible();
    await expect(page.getByText('0 of 5 done')).toBeVisible();
    const tiles = page.getByRole('list', { name: 'Open slots per category' }).getByRole('listitem');
    await expect(tiles).toHaveCount(3);
    await expect(tiles.nth(0)).toContainText('Reading');
    await expect(tiles.nth(0)).toContainText('2 left');
    await expect(tiles.nth(0)).toContainText('Dune');
    await expect(tiles.nth(1)).toContainText('1 left');
  };
  await check();
  await page.reload();
  await check(); // setup never shows again
});

test('plan steppers clamp at 0 and at the max of 3', async ({ page }) => {
  await page.goto('./');
  await addCategory(page, 'Reading');
  await page.getByRole('button', { name: 'Next' }).click();
  const more = page.getByRole('button', { name: 'One slot more for Reading' });
  const less = page.getByRole('button', { name: 'One slot less for Reading' });
  await less.click();
  await expect(page.getByLabel('Slots planned for Reading')).toHaveText('0');
  await more.click({ clickCount: 5 });
  await expect(page.getByLabel('Slots planned for Reading')).toHaveText('3');
  await expect(page.getByRole('button', { name: 'Plan 3 slots' })).toBeVisible();
});

test('categories: colours are unique, 7th disabled, items, rename and delete persist', async ({ page }) => {
  await page.goto('./');
  await addCategory(page, 'One', 'Teal');
  // Teal is taken now
  await page.getByRole('button', { name: '+ New category' }).click();
  await expect(page.getByLabel('Teal', { exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel' }).click();
  for (const n of ['Two', 'Three', 'Four', 'Five', 'Six']) await addCategory(page, n);
  await expect(page.getByRole('button', { name: '+ New category' })).toBeDisabled();

  // finish setup, then manage on the Categories tab
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'One slot more for One' }).click();
  await page.getByRole('button', { name: 'One slot more for Three' }).click({ clickCount: 2 });
  await page.getByRole('button', { name: 'Plan 3 slots' }).click();
  const tiles = page.getByRole('list', { name: 'Open slots per category' });
  await expect(tiles.getByText('Three', { exact: true })).toBeVisible();
  await expect(page.getByText(/^3 slots left/)).toBeVisible();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Categories' }).click();

  for (const i of ['a', 'b', 'c', 'd', 'e']) {
    await page.getByLabel('New item for One').fill(i);
    await page.getByRole('button', { name: 'Add item to One' }).click();
  }
  await expect(page.getByLabel('New item for One')).toHaveCount(0);
  await page.getByRole('button', { name: 'Remove item e' }).click();
  await expect(page.getByLabel('New item for One')).toBeVisible();

  await page.getByRole('button', { name: 'Rename item a' }).click();
  await page.getByLabel('Rename item a').fill('alpha');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Rename category Two' }).click();
  await page.getByLabel('Rename category Two').fill('Second');
  await page.keyboard.press('Enter');

  await page.getByRole('button', { name: 'Delete Three' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();

  const check = async () => {
    const list = page.getByRole('list', { name: 'Your categories' });
    await expect(list.getByText('alpha', { exact: true })).toBeVisible();
    await expect(list.getByText('Second', { exact: true })).toBeVisible();
    await expect(list.getByText('Three', { exact: true })).toHaveCount(0);
    await expect(list.getByText('e', { exact: true })).toHaveCount(0);
  };
  await check();
  await page.reload();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Categories' }).click();
  await check();
  await expect(page.getByRole('button', { name: '+ New category' })).toBeEnabled(); // 5 left

  // gone from home (tile and its slots) and Plan too
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Week' }).click();
  await expect(tiles.getByText('Three', { exact: true })).toHaveCount(0);
  await expect(page.getByText(/^1 slot left/)).toBeVisible();
  await page.getByRole('button', { name: 'Edit plan' }).click();
  await expect(page.getByRole('list', { name: 'Slots per category' }).getByText('Three', { exact: true })).toHaveCount(0);
});

test('no plan state, then plan this week, then edit the plan from home', async ({ page }) => {
  await page.clock.install({ time: THURSDAY });
  await page.goto('./');
  await addCategory(page, 'Reading');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Plan 0 slots' }).click(); // setup done, nothing planned
  await expect(page.getByText('No plan for this week')).toBeVisible();

  await page.reload();
  await expect(page.getByText('No plan for this week')).toBeVisible();
  await page.getByRole('button', { name: 'Plan this week' }).click();
  await page.getByRole('button', { name: 'One slot more for Reading' }).click();
  await page.getByRole('button', { name: 'Plan 1 slot' }).click();
  await expect(page.getByText('1 slot left, 4 days to go')).toBeVisible();

  await page.getByRole('button', { name: 'Edit plan' }).click();
  await page.getByRole('button', { name: 'One slot less for Reading' }).click();
  await page.getByRole('button', { name: 'Plan 0 slots' }).click();
  await expect(page.getByText('No plan for this week')).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`no axe violations on setup, plan, home and categories (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('./');
    await addCategory(page, 'Reading');
    await page.getByLabel('New item for Reading').fill('Dune');
    await page.getByRole('button', { name: 'Add item to Reading' }).click();
    await page.getByRole('button', { name: '+ New category' }).click();
    expect((await new AxeBuilder({ page }).analyze()).violations, 'setup').toEqual([]);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('button', { name: 'One slot more for Reading' }).click();
    expect((await new AxeBuilder({ page }).analyze()).violations, 'plan').toEqual([]);
    await page.getByRole('button', { name: 'Plan 1 slot' }).click();
    await expect(page.getByText('1 slot left')).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations, 'home').toEqual([]);
    await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Categories' }).click();
    expect((await new AxeBuilder({ page }).analyze()).violations, 'categories').toEqual([]);
  });
}
