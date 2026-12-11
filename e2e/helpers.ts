import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** Thursday 2026-12-10 12:00 in Berlin, so "4 days to go" and week 50 are stable. */
export const THURSDAY = new Date('2026-12-10T12:00:00+01:00');

export async function openAt(page: Page, time: Date = THURSDAY) {
  await page.clock.install({ time });
  await page.goto('./');
}

export async function addCategory(page: Page, name: string, colour?: string) {
  const newButton = page.getByRole('button', { name: '+ New category' });
  if (await newButton.isVisible()) await newButton.click();
  await page.getByRole('textbox', { name: 'Category name' }).fill(name);
  if (colour) await page.getByRole('radio', { name: colour }).check();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('region', { name })).toBeVisible();
}

export async function addItems(page: Page, category: string, items: string[]) {
  for (const item of items) {
    await page.getByRole('textbox', { name: `New item for ${category}` }).fill(item);
    await page.getByRole('button', { name: `Add item to ${category}` }).click();
    await expect(page.getByRole('textbox', { name: `Rename item ${item}` })).toBeVisible();
  }
}

export async function stepPlan(page: Page, category: string, times: number) {
  for (let i = 0; i < times; i++) await page.getByRole('button', { name: `One slot more for ${category}` }).click();
}

/** Setup with Games (3 items), Project (1), Reading (2), planned 2/1/2. Ends on home. */
export async function setupWeek(page: Page) {
  await openAt(page);
  await addCategory(page, 'Games', 'Blue');
  await addItems(page, 'Games', ['Forza', 'Dark Souls', 'Mario']);
  await addCategory(page, 'Project', 'Green');
  await addItems(page, 'Project', ['SlotTracker']);
  await addCategory(page, 'Reading', 'Amber');
  await addItems(page, 'Reading', ['Project Hail Mary', 'Atomic Habits']);
  await page.getByRole('button', { name: 'Next' }).click();
  await stepPlan(page, 'Games', 2);
  await stepPlan(page, 'Project', 1);
  await stepPlan(page, 'Reading', 2);
  await page.getByRole('button', { name: 'Plan 5 slots' }).click();
  await expect(page.getByRole('heading', { name: '5 slots left, 4 days to go' })).toBeVisible();
}

export async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
}
