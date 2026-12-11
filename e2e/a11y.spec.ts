import { test, type Page } from '@playwright/test';
import { expectNoAxeViolations, setupWeek } from './helpers';

const checkScreens = async (page: Page) => {
  await expectNoAxeViolations(page); // week populated
  await page.getByRole('button', { name: 'Categories' }).click();
  await expectNoAxeViolations(page);
  await page.getByRole('button', { name: 'Delete Reading' }).click();
  await expectNoAxeViolations(page); // confirm dialog
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expectNoAxeViolations(page);
  await page.getByRole('button', { name: 'Week' }).click();
  await page.getByRole('button', { name: 'Edit plan' }).click();
  await expectNoAxeViolations(page); // plan editable
  await page.getByRole('button', { name: 'Week' }).click();
  await page.getByRole('button', { name: /^Games.*2 left/ }).click();
  await expectNoAxeViolations(page); // timer running
  await page.clock.runFor(61 * 60_000);
  await expectNoAxeViolations(page); // timer overtime
  await page.getByRole('button', { name: '← Week' }).click();
  await expectNoAxeViolations(page); // week running
  await page.getByRole('button', { name: /^Games running/ }).click();
  await page.getByRole('button', { name: 'Cancel · give slot back' }).click();
  await page.getByRole('button', { name: 'View plan' }).click();
  await expectNoAxeViolations(page); // plan locked
  await page.getByRole('button', { name: '← Back' }).click();
  await page.getByRole('button', { name: 'Categories' }).click();
  await page.getByRole('button', { name: 'Delete Reading' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expectNoAxeViolations(page); // delete refused
};

for (const scheme of ['light', 'dark'] as const) {
  test(`every screen passes axe (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await setupWeek(page);
    await checkScreens(page);
  });
}
