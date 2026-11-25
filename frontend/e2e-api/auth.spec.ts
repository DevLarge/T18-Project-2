import { expect, test, type Page } from '@playwright/test';
import {
  expectLoggedIn,
  logIn,
  logOut,
  needsTestDatabase,
  PASSWORD,
  register,
} from './support/app';

/* Users and sessions against the real backend: the password hash and the session are in PostgreSQL. */
needsTestDatabase();

const menu = (page: Page) => page.getByRole('navigation', { name: 'Hovedmeny' });

test('en ny bruker er fortsatt logget inn etter omlasting, og kan logge ut og inn igjen', async ({
  page,
}) => {
  const username = await register(page);

  // The session cookie is all the browser has. The server finds the user from it.
  await page.reload();
  await expectLoggedIn(page, username);

  await logOut(page);
  await page.reload();
  await expect(menu(page).getByRole('link', { name: 'Logg inn' })).toBeVisible();

  await logIn(page, username);
  await expectLoggedIn(page, username);
});

test('feil passord gir en feilmelding og logger ikke inn', async ({ page }) => {
  const username = await register(page);
  await logOut(page);

  await logIn(page, username, `${PASSWORD}-feil`);
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    /brukernavn eller passord/i,
  );
  await expect(menu(page).getByRole('link', { name: 'Logg inn' })).toBeVisible();
});

test('et brukernavn kan bare brukes én gang', async ({ page, browser }) => {
  const username = await register(page);

  // Someone else, in their own browser, tries the same name.
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await otherPage.goto('./konto');
  await otherPage.getByRole('main').getByRole('button', { name: 'Lag bruker' }).click();
  await otherPage.getByRole('textbox', { name: 'Brukernavn' }).fill(username);
  await otherPage.getByLabel('Passord').fill(PASSWORD);
  await otherPage.getByRole('main').getByRole('button', { name: 'Lag bruker' }).click();

  await expect(otherPage.getByRole('textbox', { name: 'Brukernavn' })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expect(menu(otherPage).getByRole('link', { name: 'Logg inn' })).toBeVisible();
  await other.close();
});
