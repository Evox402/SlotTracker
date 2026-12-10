import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { addCategory, THURSDAY } from './helpers';

const tile = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${name}, \\d+ left, start slot$`) });
const nav = (page: Page, name: string) => page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name });

/** Games 2 / Reading 1 / Coding 2 on a Thursday; Games has items. */
async function setup(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __vibrations: unknown[] };
    w.__vibrations = [];
    navigator.vibrate = (pattern) => {
      w.__vibrations.push(pattern);
      return true;
    };
  });
  await page.clock.install({ time: THURSDAY });
  await page.goto('./');
  await addCategory(page, 'Games', 'Blue');
  await addCategory(page, 'Reading');
  await addCategory(page, 'Coding');
  await page.getByLabel('New item for Games').fill('Forza');
  await page.getByRole('button', { name: 'Add item to Games' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'One slot more for Games' }).click({ clickCount: 2 });
  await page.getByRole('button', { name: 'One slot more for Reading' }).click();
  await page.getByRole('button', { name: 'One slot more for Coding' }).click({ clickCount: 2 });
  await page.getByRole('button', { name: 'Plan 5 slots' }).click();
  await expect(page.getByText('5 slots left, 4 days to go')).toBeVisible();
}

test('start, adjust, reload mid-slot, overtime alert, done, cancel', async ({ page }) => {
  await setup(page);
  await tile(page, 'Games').click();
  await expect(page.getByText('Games', { exact: true })).toBeVisible();
  await expect(page.getByText(/^(60:00|59:5\d)$/)).toBeVisible();
  await expect(page.getByText('Forza')).toBeVisible();
  await expect(nav(page, 'Week')).toBeVisible();
  await expect(page.getByText('60 min slot')).toBeVisible();

  await page.getByRole('button', { name: '15 minutes more' }).click();
  await expect(page.getByText('75 min slot')).toBeVisible();
  await page.getByRole('button', { name: '15 minutes less' }).click({ clickCount: 2 });
  await expect(page.getByText('45 min slot')).toBeVisible();
  await page.getByRole('button', { name: '15 minutes more' }).click();
  await expect(page.getByText('60 min slot')).toBeVisible();

  // running bar on Week, nothing else can be started
  await page.getByRole('button', { name: '← Week' }).click();
  await expect(page.getByRole('button', { name: /^Games running/ })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Open slots per category' })).toHaveCount(0);

  // reload keeps the running slot, remaining time from the start time
  await page.clock.fastForward('10:00');
  await page.reload();
  await expect(page.getByText(/^(49:5\d|50:00)$/)).toBeVisible();

  // time runs out while the app is open: alert once, overtime
  await page.clock.fastForward('50:00');
  await expect(page.getByText(/^\+0[0-2]:\d\d$/)).toBeVisible();
  await expect(page.getByText("Time's up · tap Done")).toBeVisible();
  await page.clock.fastForward('00:10');
  expect(await page.evaluate(() => (window as unknown as { __vibrations: unknown[] }).__vibrations.length)).toBe(1);

  // Done: back on home, counts, dot on today
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.getByText('4 slots left, 4 days to go')).toBeVisible();
  await expect(page.getByText('1 of 5 done')).toBeVisible();
  await expect(tile(page, 'Games')).toContainText('1 left');
  await expect(page.getByRole('listitem', { name: 'Thursday, 1 slot done' })).toBeVisible();

  // Cancel gives the slot back
  await tile(page, 'Reading').click();
  await page.getByRole('button', { name: 'Cancel · give slot back' }).click();
  await expect(page.getByText('4 slots left, 4 days to go')).toBeVisible();
  await expect(tile(page, 'Reading')).toContainText('1 left');
  await expect(page.getByRole('listitem', { name: 'Thursday, 1 slot done' })).toBeVisible();
});

test('one left heading, Done chips, locked plan and refused delete', async ({ page }) => {
  await setup(page);
  await expect(page.getByRole('heading', { name: 'What now?' })).toBeVisible();
  const finish = async (name: string) => {
    await tile(page, name).click();
    await page.getByRole('button', { name: 'Done', exact: true }).click();
  };
  await finish('Games');
  await finish('Games');
  await finish('Reading');
  await expect(page.getByRole('list', { name: 'Done' })).toContainText('Games 2/2');
  await expect(page.getByRole('list', { name: 'Done' })).toContainText('Reading 1/1');
  await expect(tile(page, 'Games')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Only one left. No decision needed.' })).toBeVisible();
  await expect(page.getByText('2 slots left, 4 days to go')).toBeVisible();

  await page.getByRole('button', { name: 'Edit plan' }).click();
  await expect(page.getByText('Locked for this week')).toBeVisible();
  await expect(page.getByRole('button', { name: 'One slot more for Coding' })).toBeDisabled();
  await page.getByRole('button', { name: '← Back' }).click();

  await nav(page, 'Categories').click();
  await page.getByRole('button', { name: 'Delete Coding' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('Has open slots this week — delete after this week')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Your categories' }).getByText('Coding', { exact: true })).toBeVisible();
  // a category with all slots done can go
  await page.getByRole('button', { name: 'Delete Games' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Your categories' }).getByText('Games', { exact: true })).toHaveCount(0);
});

test('a cancelled slot still locks the plan', async ({ page }) => {
  await setup(page);
  await tile(page, 'Games').click();
  await page.getByRole('button', { name: 'Cancel · give slot back' }).click();
  await page.getByRole('button', { name: 'Edit plan' }).click();
  await expect(page.getByText('Locked for this week')).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`no axe violations on home, timer, overtime and running bar (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await setup(page);
    const axe = async (label: string) => expect((await new AxeBuilder({ page }).analyze()).violations, label).toEqual([]);
    await axe('home');
    await tile(page, 'Games').click();
    await expect(page.getByText('60 min slot')).toBeVisible();
    await axe('timer');
    await page.clock.fastForward('01:01:00');
    await expect(page.getByText("Time's up · tap Done")).toBeVisible();
    await axe('overtime');
    await page.getByRole('button', { name: '← Week' }).click();
    await expect(page.getByRole('button', { name: /^Games running/ })).toBeVisible();
    await axe('running bar');
  });
}
