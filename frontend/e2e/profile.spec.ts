import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations } from './support/axe';
import { fakeApi, loggedIn } from './support/fakeApi';
import { skipWhereArrowKeysOpenSelect } from './support/select';

/*
 * E2E for «Min side», the whole way a user goes: log in, add favourites, choose the top 4 with
 * the keyboard, see the profile, and log out. Runs against `vite preview` with the fake API in
 * support/fakeApi.ts, which remembers the lists and the top 4 between page loads.
 */

const myReviews = (page: Page) => page.getByRole('list', { name: 'Mine dommer' }).getByRole('link');

const topPlaces = (page: Page) =>
  page.getByRole('list', { name: 'Topp 4 favoritter' }).getByRole('link');

async function logIn(page: Page) {
  await page.getByRole('textbox', { name: 'Brukernavn' }).fill('kari');
  await page.getByLabel('Passord').fill('langt-nok-passord');
  await page.getByRole('main').getByRole('button', { name: 'Logg inn', exact: true }).click();
}

/** Focuses a button and presses Enter, as a keyboard user does. */
async function press(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true }).focus();
  await page.keyboard.press('Enter');
}

test.describe('Min side', () => {
  test('logg inn, legg til favoritter, velg topp 4, se profilen og logg ut', async ({ page }) => {
    const api = await fakeApi(page, { loggedIn: false });

    // A visitor is sent to log in, and comes back to «Min side» afterwards.
    await page.goto('./mine');
    await expect(page).toHaveURL(/\/konto$/);
    await logIn(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Min side' })).toBeVisible();
    await expect(page.getByText('Ledig plass')).toHaveCount(4);

    // Two favourites from the search, with the keyboard.
    await page.goto('./sok');
    await loggedIn(page);
    await press(page, 'Favoritt Rødvin 1');
    await press(page, 'Favoritt Rødvin 2');
    await expect(page.getByRole('button', { name: 'Favoritt Rødvin 2' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Choose the top 4: both favourites, Rødvin 2 first.
    await page.goto('./mine');
    await press(page, 'Endre topp 4');
    await expect(page.getByRole('heading', { name: 'Endre topp 4' })).toBeFocused();
    await press(page, 'Legg til Rødvin 1');
    await press(page, 'Legg til Rødvin 2');
    await press(page, 'Flytt opp Rødvin 2');
    await expect(page.getByRole('button', { name: 'Flytt opp Rødvin 2' })).toBeFocused();
    await expectNoAxeViolations(page);
    await press(page, 'Lagre topp 4');

    await expect(topPlaces(page)).toHaveText(['Rødvin 2', 'Rødvin 1']);
    await expect(page.getByRole('button', { name: 'Endre topp 4' })).toBeFocused();
    await expect(page.getByText('Topp 4 er lagret.')).toBeAttached();
    expect(api.top()).toEqual(['2', '1']);

    // The profile comes from the server: the same after a reload.
    await page.reload();
    await expect(topPlaces(page)).toHaveText(['Rødvin 2', 'Rødvin 1']);
    await expect(page.getByText('Ledig plass')).toHaveCount(2);
    await expect(
      page.getByRole('region', { name: 'Favoritter' }).getByRole('link', { name: /Se alle/ }),
    ).toHaveText('Se alle 2 favoritter');
    await expectNoAxeViolations(page);

    // Log out: «Min side» asks for login again.
    await page.goto('./konto');
    await page.getByRole('button', { name: 'Logg ut' }).click();
    await expect(
      page.getByRole('main').getByRole('button', { name: 'Logg inn', exact: true }),
    ).toBeVisible();
    await page.goto('./mine');
    await expect(page).toHaveURL(/\/konto$/);
  });

  test('en vin som ikke lenger er favoritt, forsvinner fra topp 4', async ({ page }) => {
    await fakeApi(page);
    await page.goto('./sok');
    await loggedIn(page);
    await press(page, 'Favoritt Rødvin 1');
    await press(page, 'Favoritt Rødvin 3');

    await page.goto('./mine');
    await press(page, 'Endre topp 4');
    await press(page, 'Legg til Rødvin 1');
    await press(page, 'Legg til Rødvin 3');
    await press(page, 'Lagre topp 4');
    await expect(topPlaces(page)).toHaveText(['Rødvin 1', 'Rødvin 3']);

    // The heart in the favourites on the same page.
    await page
      .getByRole('region', { name: 'Favoritter' })
      .getByRole('button', { name: 'Favoritt Rødvin 1' })
      .click();

    await expect(topPlaces(page)).toHaveText(['Rødvin 3']);
  });

  /** «Mine dommer» with two reviews, opened after «Min side», so there is a page to go back to. */
  async function openMyReviews(page: Page) {
    await fakeApi(page);
    await page.goto('./mine');
    await page.goto('./mine/dommer');
    await expect(myReviews(page)).toHaveText(['Rødvin 2', 'Rødvin 1']);
    return page.getByRole('combobox', { name: 'Rekkefølge' });
  }

  test('rekkefølgen på «Mine dommer» står i URL-en, beholdes ved ny lasting, og tilbake forlater siden', async ({
    page,
  }) => {
    const order = await openMyReviews(page);

    await order.selectOption({ label: 'Eldste først' });
    await expect(page).toHaveURL(/\/mine\/dommer\?sortering=eldste$/);
    await expect(myReviews(page)).toHaveText(['Rødvin 1', 'Rødvin 2']);

    await page.reload();
    await expect(order).toHaveValue('OLDEST');
    await expect(myReviews(page)).toHaveText(['Rødvin 1', 'Rødvin 2']);
    await page.goBack();
    await expect(page).toHaveURL(/\/mine$/);
  });

  test('piltastene bytter rekkefølgen på «Mine dommer» uten at et trykk går tapt', async ({
    page,
    isMobile,
  }) => {
    skipWhereArrowKeysOpenSelect(isMobile);
    const order = await openMyReviews(page);

    // Down and up again at once: the second press must start from «Eldste først».
    await order.focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await expect(page).toHaveURL(/\/mine\/dommer$/);
    await expect(order).toHaveValue('NEWEST');

    await page.keyboard.press('ArrowDown');
    await expect(page).toHaveURL(/\/mine\/dommer\?sortering=eldste$/);
    await expect(myReviews(page)).toHaveText(['Rødvin 1', 'Rødvin 2']);
    await expect(order).toBeFocused();
  });

  test('søket på «Mine dommer» står i URL-en, beholdes ved ny lasting, og følger med tilbake fra vinen', async ({
    page,
  }) => {
    await openMyReviews(page);
    const search = page.getByRole('searchbox', { name: 'Søk i dommene dine' });

    // fill sets the whole word at once. The page searches after a short pause, and the
    // assertions below wait for it, however long the machine takes.
    await search.fill('LAM');
    await expect(page).toHaveURL(/\/mine\/dommer\?q=LAM$/);
    await expect(myReviews(page)).toHaveText(['Rødvin 2']);
    await expect(page.getByRole('main').getByRole('status')).toHaveText(
      'Viser 1 av 1 dom for «LAM», nyeste først',
    );
    await expect(search).toBeFocused();
    await expectNoAxeViolations(page);

    await page.reload();
    await expect(search).toHaveValue('LAM');
    await expect(myReviews(page)).toHaveText(['Rødvin 2']);

    await myReviews(page).first().click();
    await page.getByRole('link', { name: 'Tilbake til Mine dommer' }).click();
    await expect(page).toHaveURL(/\/mine\/dommer\?q=LAM$/);
    await expect(myReviews(page)).toHaveText(['Rødvin 2']);
  });
});
