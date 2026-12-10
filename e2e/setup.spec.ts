import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('first run: add a category and it survives a reload', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Create your categories' })).toBeVisible();

  await page.getByLabel('Category name').fill('Reading');
  await page.getByRole('button', { name: 'Add' }).click();
  await expect(page.getByRole('list', { name: 'Your categories' }).getByText('Reading')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('list', { name: 'Your categories' }).getByText('Reading')).toBeVisible();
});

test('shows an error when saving a category fails', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Create your categories' })).toBeVisible();
  await page.evaluate(() => {
    const add = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function (...args: Parameters<typeof add>) {
      const request = add.apply(this, args);
      request.addEventListener('success', () => this.transaction.abort());
      return request;
    };
  });
  await page.getByLabel('Category name').fill('Reading');
  await page.getByRole('button', { name: 'Add' }).click();
  await expect(page.getByRole('alert')).toHaveText('Could not save the category. Please try again.');
  await expect(page.getByLabel('Category name')).toHaveValue('Reading');
});

test('Next opens the 3-tab shell and Settings shows the storage status', async ({ page }) => {
  await page.goto('./');
  await page.getByLabel('Category name').fill('Reading');
  await page.getByRole('button', { name: 'Add' }).click();
  await page.getByRole('button', { name: 'Next' }).click();

  const tabs = page.getByRole('navigation', { name: 'Main' });
  await expect(tabs.getByRole('button')).toHaveText(['Week', 'Categories', 'Settings']);

  await tabs.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByText(/Storage: (persistent|may be cleared)/)).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`no axe violations on the setup screen (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('./');
    await page.getByLabel('Category name').fill('Reading');
    await page.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByText('Reading')).toBeVisible();
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test(`no axe violations in the shell (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('./');
    await page.getByLabel('Category name').fill('Reading');
    await page.getByRole('button', { name: 'Add' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    for (const tab of ['Week', 'Categories', 'Settings']) {
      await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: tab }).click();
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations, tab).toEqual([]);
    }
  });
}

test('dark system theme uses the dark background token', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('./');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(17, 18, 20)');
});

test('works offline after the first load', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Reload once so the page is controlled by the service worker.
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Create your categories' })).toBeVisible();
  await page.getByLabel('Category name').fill('Offline read');
  await page.getByRole('button', { name: 'Add' }).click();
  await expect(page.getByText('Offline read')).toBeVisible();
});

test('page.clock controls time in the app (harness for later tickets)', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-06-03T10:00:00') });
  await page.goto('./');
  expect(await page.evaluate(() => new Date().getFullYear())).toBe(2026);
});

test('the web manifest is valid', async ({ page, request }) => {
  await page.goto('./');

  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const res = await request.get(new URL(href ?? '', page.url()).toString());
  const manifest = await res.json();
  expect(manifest).toMatchObject({
    name: 'SlotTracker',
    start_url: '/SlotTracker/',
    scope: '/SlotTracker/',
    display: 'standalone',
  });
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(
    expect.arrayContaining(['192x192', '512x512']),
  );
});
