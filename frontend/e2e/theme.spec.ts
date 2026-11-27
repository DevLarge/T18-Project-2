import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations } from './support/axe';
import { fakeApi } from './support/fakeApi';

/*
 * E2E for the light/dark/system choice. Dark is detected through the page background, which is
 * #1a1113 in dark mode and #fcf9f4 in light mode.
 */
const DARK_BG = 'rgb(26, 17, 19)';
const LIGHT_BG = 'rgb(252, 249, 244)';

const background = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const choice = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });

/** The control is in the menu on narrow screens, so it must be opened first (project «mobil»). */
async function openMenuIfNeeded(page: Page) {
  const menuButton = page.getByRole('button', { name: 'Meny' });
  if (await menuButton.isVisible()) await menuButton.click();
}

test.describe('Fargetema', () => {
  test.beforeEach(async ({ page }) => {
    await fakeApi(page, { loggedIn: false });
  });

  test('«System» er standard og følger innstillingen til systemet', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('./vin/1');
    await openMenuIfNeeded(page);
    await expect(choice(page, 'System')).toBeChecked();
    expect(await background(page)).toBe(DARK_BG);

    await page.emulateMedia({ colorScheme: 'light' });
    expect(await background(page)).toBe(LIGHT_BG);
  });

  test('et valg overstyrer systemet og huskes etter reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('./vin/1');
    await openMenuIfNeeded(page);
    await choice(page, 'Mørk').check();
    expect(await background(page)).toBe(DARK_BG);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.reload();
    await openMenuIfNeeded(page);
    await expect(choice(page, 'Mørk')).toBeChecked();
    expect(await background(page)).toBe(DARK_BG);

    await page.emulateMedia({ colorScheme: 'dark' });
    await choice(page, 'Lys').check();
    expect(await background(page)).toBe(LIGHT_BG);
    await page.reload();
    await openMenuIfNeeded(page);
    expect(await background(page)).toBe(LIGHT_BG);

    await choice(page, 'System').check();
    expect(await background(page)).toBe(DARK_BG);
    await expect(page.locator('html')).not.toHaveAttribute('data-theme');
  });

  test('på mobil ligger valget inne i den åpnede menyen', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto('./vin/1');
    await expect(page.getByRole('group', { name: 'Fargetema' })).toBeHidden();
    await page.getByRole('button', { name: 'Meny' }).click();
    await expect(page.getByRole('group', { name: 'Fargetema' })).toBeVisible();
    await expect(page.getByText('Fargetema')).toBeVisible();
    await choice(page, 'Mørk').check();
    expect(await background(page)).toBe(DARK_BG);
  });

  test('har ingen tilgjengelighetsfeil i mørk modus med valget synlig', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 700 });
    await page.goto('./vin/1');
    await openMenuIfNeeded(page);
    await choice(page, 'Mørk').check();
    await expect(page.getByRole('group', { name: 'Fargetema' })).toBeVisible();
    await expectNoAxeViolations(page);
  });
});
