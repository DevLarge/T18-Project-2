import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations } from './support/axe';
import { fakeApi } from './support/fakeApi';

/*
 * E2E for the header menu on a narrow screen. Runs against `vite preview` with the fake API in
 * support/fakeApi.ts. The wine page is used because its header also has the search field.
 */
test.describe('Menyen på mobil', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await fakeApi(page, { loggedIn: false });
    await page.goto('./vin/1');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  const menuButton = (page: Page) => page.getByRole('button', { name: 'Meny' });
  const menu = (page: Page) => page.getByRole('navigation', { name: 'Hovedmeny' });

  test('headeren tar én linje, og lenkene er skjult til menyen åpnes', async ({ page }) => {
    const header = await page.getByRole('banner').boundingBox();
    expect(header?.height).toBeLessThan(80);
    await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(menu(page)).toBeHidden();
    await expect(page.getByRole('search', { name: 'Søk i toppmenyen' })).toBeHidden();
  });

  test('åpnes med tastaturet, med «Utforsk» først, og lukkes med Escape', async ({ page }) => {
    await menuButton(page).focus();
    await page.keyboard.press('Enter');
    await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('search', { name: 'Søk i toppmenyen' })).toBeVisible();
    await expect(menu(page).getByRole('link')).toHaveText(['Utforsk', 'Min side', 'Logg inn']);
    await expectNoAxeViolations(page);

    await page.keyboard.press('Escape');
    await expect(menu(page)).toBeHidden();
    await expect(menuButton(page)).toBeFocused();
  });

  test('lukkes når brukeren går til en annen side', async ({ page }) => {
    await menuButton(page).click();
    await menu(page).getByRole('link', { name: 'Utforsk' }).click();
    await expect(page).toHaveURL(/\/sok$/);
    await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(menu(page)).toBeHidden();
  });

  test('har ingen horisontal scroll ved 320 px med menyen åpen (WCAG 1.4.10)', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await menuButton(page).click();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
  });

  test('på bred skjerm vises lenkene uten menyknapp', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 700 });
    await expect(menuButton(page)).toBeHidden();
    await expect(menu(page).getByRole('link', { name: 'Utforsk' })).toBeVisible();
  });
});
