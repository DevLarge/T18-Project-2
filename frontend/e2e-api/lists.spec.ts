import { expect, test } from '@playwright/test';
import { expectLoggedIn, logIn, needsTestDatabase, register } from './support/app';

/* The lists against the real backend: a saved wine is stored on the server, not in the browser. */
needsTestDatabase();

test('en favoritt lagres på serveren og følger brukeren til en annen nettleser', async ({
  page,
  browser,
}) => {
  const username = await register(page);

  await page.goto('./vin/102079');
  await expect(page.getByRole('heading', { level: 1, name: 'Maré Alta' })).toBeVisible();
  const favourite = page.getByRole('button', { name: 'Favoritt', exact: true });
  await favourite.click();
  await expect(favourite).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await expect(favourite).toHaveAttribute('aria-pressed', 'true');

  // A browser that has never seen this user: all it knows comes from the server.
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await logIn(otherPage, username);
  await expectLoggedIn(otherPage, username);
  await otherPage.goto('./mine/favoritter');
  await expect(otherPage.getByRole('link', { name: 'Maré Alta' })).toBeVisible();
  await other.close();

  // Taken off again, and gone after a reload.
  await favourite.click();
  await expect(favourite).toHaveAttribute('aria-pressed', 'false');
  await page.goto('./mine/favoritter');
  await expect(page.getByText(/Du har ingen favoritter ennå/)).toBeVisible();
});

test('«Har prøvd» tar vinen av «Vil prøve»', async ({ page }) => {
  await register(page);
  await page.goto('./vin/102902');
  const wantToTry = page.getByRole('button', { name: 'Vil prøve', exact: true });
  const tried = page.getByRole('button', { name: 'Har prøvd', exact: true });

  await wantToTry.click();
  await expect(wantToTry).toHaveAttribute('aria-pressed', 'true');
  await tried.click();
  await expect(tried).toHaveAttribute('aria-pressed', 'true');
  await expect(wantToTry).toHaveAttribute('aria-pressed', 'false');

  // The server did the move, so the two list pages agree after a fresh load.
  await page.goto('./mine/har-provd');
  await expect(page.getByRole('link', { name: 'Pátria Alentejo Selection Reserva' })).toBeVisible();
  await page.goto('./mine/vil-prove');
  await expect(page.getByText(/Du har ikke lagret noen viner ennå/)).toBeVisible();
});
