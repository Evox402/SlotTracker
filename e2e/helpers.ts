import { expect, type Page } from '@playwright/test';

/** Adds a category through "+ New category" (works in setup and on the Categories tab). */
export async function addCategory(page: Page, name: string, colour?: string) {
  await page.getByRole('button', { name: '+ New category' }).click();
  await page.getByLabel('Category name').fill(name);
  if (colour) await page.getByLabel(colour, { exact: true }).check({ force: true });
  await page.getByRole('button', { name: 'Add category' }).click();
  await expect(page.getByRole('list', { name: 'Your categories' }).getByText(name, { exact: true })).toBeVisible();
}

/** From the setup screen: Next, then save the plan as it is. */
export async function finishSetupWithPlan(page: Page) {
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: /^Plan \d+ slots?$/ }).click();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
}

export const THURSDAY = new Date('2026-06-04T10:00:00'); // a Thursday: 4 days left
