import { chromium, expect, test } from '@playwright/test';
import { addCategory, expectNoAxeViolations, openAt } from './helpers';

for (const scheme of ['light', 'dark'] as const) {
  test(`adds a category and keeps it after reload, no axe violations (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await openAt(page);
    await expect(page.getByRole('heading', { name: 'Create your categories' })).toBeVisible();
    await expectNoAxeViolations(page);

    await addCategory(page, 'Reading');
    await expectNoAxeViolations(page);
    await page.reload();
    await expect(page.getByRole('region', { name: 'Reading' })).toBeVisible();
  });
}

test('dark scheme uses the dark background token', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await openAt(page);
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(17, 18, 20)');
});

test('is installable and registers a service worker', async ({ baseURL }) => {
  // Own browser launch plus the service worker's precache: a loaded machine needs more than the default 30 s.
  test.setTimeout(120_000);
  // Chrome refuses installation in incognito contexts, so this needs a persistent profile. Playwright's default
  // headless shell never reports installability errors, so use a full browser: Chrome in cloud sessions, else Chromium.
  const browser = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chromium' };
  const context = await chromium.launchPersistentContext('', browser);
  const page = await context.newPage();
  await page.goto(baseURL ?? '');
  const workerState = () => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state);
  await expect.poll(workerState, { timeout: 60_000 }).toBe('activated');
  const cdp = await context.newCDPSession(page);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  expect(installabilityErrors).toEqual([]);
  const manifest = await page.evaluate(async () => {
    const href = document.querySelector<HTMLLinkElement>('link[rel=manifest]')?.href ?? '';
    return (await fetch(href)).json();
  });
  expect(manifest).toMatchObject({ name: 'SlotTracker', scope: '/SlotTracker/', display: 'standalone' });
  await context.close();
});

test('opens and adds a category while offline after the first load', async ({ page, context }) => {
  await openAt(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Create your categories' })).toBeVisible();
  await addCategory(page, 'Offline reading');
  await page.reload();
  await expect(page.getByRole('region', { name: 'Offline reading' })).toBeVisible();
});

test('shows the storage status in Settings', async ({ page }) => {
  await openAt(page);
  await addCategory(page, 'Reading');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'One slot more for Reading' }).click();
  await page.getByRole('button', { name: 'Plan 1 slot' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByTestId('storage-status')).toHaveText(/Storage: (persistent|may be cleared)/);
});
