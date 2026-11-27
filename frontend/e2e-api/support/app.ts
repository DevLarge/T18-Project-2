import { expect, test, type Page } from '@playwright/test';

/** Call at the top of each spec: without a test database there is no backend to test against. */
export function needsTestDatabase() {
  test.skip(
    !process.env.TEST_DATABASE_URL,
    'Needs TEST_DATABASE_URL. See «Database tests» in docs/api.md.',
  );
}

export const PASSWORD = 'langt-nok-passord';

/**
 * A username no other test has. It starts with "e2e_", which the backend's db:e2e:clean script
 * looks for when it removes the users from earlier runs.
 */
export function newUsername() {
  return `e2e_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

async function fillCredentials(page: Page, username: string, password: string) {
  await page.getByRole('textbox', { name: 'Brukernavn' }).fill(username);
  await page.getByLabel('Passord').fill(password);
}

/** Makes a new user on the account page. The user is logged in afterwards. */
export async function register(page: Page, username = newUsername()) {
  await page.goto('./konto');
  await page.getByRole('main').getByRole('button', { name: 'Lag bruker' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Lag bruker' })).toBeVisible();
  await fillCredentials(page, username, PASSWORD);
  await page.getByRole('main').getByRole('button', { name: 'Lag bruker' }).click();
  await expectLoggedIn(page, username);
  return username;
}

/** Fills in the login form on the account page and sends it. */
export async function logIn(page: Page, username: string, password = PASSWORD) {
  await page.goto('./konto');
  await fillCredentials(page, username, password);
  await page.getByRole('main').getByRole('button', { name: 'Logg inn', exact: true }).click();
}

/** Logs out with the button on the account page. */
export async function logOut(page: Page) {
  await page.goto('./konto');
  await page.getByRole('button', { name: 'Logg ut' }).click();
  await expect(
    page.getByRole('navigation', { name: 'Hovedmeny' }).getByRole('link', { name: 'Logg inn' }),
  ).toBeVisible();
}

/** The header shows the username once the page knows who is logged in. */
export const expectLoggedIn = (page: Page, username: string) =>
  expect(
    page.getByRole('navigation', { name: 'Hovedmeny' }).getByRole('link', { name: username }),
  ).toBeVisible();
