import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations } from './support/axe';
import { fakeApi, loggedIn } from './support/fakeApi';
import { skipWhereArrowKeysOpenSelect } from './support/select';

/*
 * E2E for the wine lists: the buttons on the wine cards and the wine page, the list pages,
 * login on the way, and the move of an old «Vil prøve» list from the browser.
 * Runs against `vite preview` with the fake API in support/fakeApi.ts, which remembers the lists.
 */

const myList = (page: Page) => page.getByRole('list', { name: 'Viner du vil prøve' });

test.describe('Listene', () => {
  test('bokmerket på et kort legger vinen på «Vil prøve», og tar den av igjen', async ({
    page,
  }) => {
    await fakeApi(page);
    await page.goto('./sok');
    await loggedIn(page);

    // With the keyboard only.
    const bookmark = page.getByRole('button', { name: 'Vil prøve Rødvin 2' });
    await bookmark.focus();
    await page.keyboard.press('Enter');
    await expect(bookmark).toHaveAttribute('aria-pressed', 'true');

    // A new page load: the list comes from the API, not from this browser.
    await page.goto('./mine/vil-prove');
    await expect(myList(page).getByRole('link')).toHaveText(['Rødvin 2']);
    await expectNoAxeViolations(page);

    const onMyPage = page.getByRole('button', { name: 'Vil prøve Rødvin 2' });
    await onMyPage.focus();
    await page.keyboard.press('Enter');

    await expect(page.getByText('Fjernet fra listen. Listen er tom.')).toBeAttached();
    await expect(page.getByRole('heading', { level: 1, name: 'Vil prøve' })).toBeFocused();
    await expect(page.getByText(/Du har ikke lagret noen viner ennå/)).toBeVisible();
  });

  test('«Har prøvd» på vinsiden tar vinen av «Vil prøve»', async ({ page }) => {
    await fakeApi(page);
    await page.goto('./vin/1');
    await loggedIn(page);
    // exact: «Lignende viner» has cards with buttons like «Vil prøve Rødvin 2».
    const wantToTry = page.getByRole('button', { name: 'Vil prøve', exact: true });
    const tried = page.getByRole('button', { name: 'Har prøvd', exact: true });

    await wantToTry.click();
    await expect(wantToTry).toHaveAttribute('aria-pressed', 'true');
    await tried.click();

    await expect(tried).toHaveAttribute('aria-pressed', 'true');
    await expect(wantToTry).toHaveAttribute('aria-pressed', 'false');
    await page.goto('./mine/vil-prove');
    await expect(page.getByText(/Du har ikke lagret noen viner ennå/)).toBeVisible();
  });

  test('en prøvd vin kan legges på «Vil prøve» igjen, og står da på begge', async ({ page }) => {
    await fakeApi(page);
    await page.goto('./vin/1');
    await loggedIn(page);
    const wantToTry = page.getByRole('button', { name: 'Vil prøve', exact: true });
    const tried = page.getByRole('button', { name: 'Har prøvd', exact: true });
    const note = page.getByText(/Vil du smake den igjen, kan du legge den på «Vil prøve» på nytt/);
    await expect(note).toBeHidden();
    await page.getByRole('button', { name: 'Slik virker listene' }).click();
    await expect(note).toBeVisible();

    await tried.click();
    await expect(tried).toHaveAttribute('aria-pressed', 'true');
    await wantToTry.click();

    await expect(wantToTry).toHaveAttribute('aria-pressed', 'true');
    await expect(tried).toHaveAttribute('aria-pressed', 'true');
    await page.goto('./mine/vil-prove');
    await expect(myList(page).getByRole('link')).toHaveText(['Rødvin 1']);
  });

  test('en besøkende logger inn og kommer tilbake til søket', async ({ page }) => {
    await fakeApi(page, { loggedIn: false });
    await page.goto('./sok?q=rod');

    await page.getByRole('button', { name: 'Favoritt Rødvin 1' }).click();
    await expect(page).toHaveURL(/\/konto$/);
    await page.getByRole('textbox', { name: 'Brukernavn' }).fill('kari');
    await page.getByLabel('Passord').fill('langt-nok-passord');
    await page.getByRole('main').getByRole('button', { name: 'Logg inn', exact: true }).click();

    await expect(page).toHaveURL(/\/sok\?q=rod$/);
    await expect(page.getByRole('button', { name: 'Favoritt Rødvin 1' })).toBeVisible();
  });

  test('en «Vil prøve»-liste fra før innlogging flyttes til brukeren, én gang', async ({
    page,
  }) => {
    // The old list, oldest first, as the site stored it before login. Only on the first page
    // load: an init script runs again on every load, and would put the list back.
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', 'yes');
      localStorage.setItem('kk:wishlist', JSON.stringify(['2', '1']));
    });
    await fakeApi(page);
    await page.goto('./mine/vil-prove');

    await expect(myList(page).getByRole('link')).toHaveText(['Rødvin 1', 'Rødvin 2']);
    await expect.poll(() => page.evaluate(() => localStorage.getItem('kk:wishlist'))).toBeNull();

    // A new page load imports nothing more: the list is the same.
    await page.reload();
    await expect(myList(page).getByRole('link')).toHaveText(['Rødvin 1', 'Rødvin 2']);
  });

  /** Three wines on «Vil prøve», added 1, 2, 3, and the list page opened from «Min side». */
  async function openThreeWantToTry(page: Page) {
    await fakeApi(page);
    await page.goto('./sok');
    await loggedIn(page);
    for (const id of ['1', '2', '3']) {
      const bookmark = page.getByRole('button', { name: `Vil prøve Rødvin ${id}` });
      await bookmark.click();
      await expect(bookmark).toHaveAttribute('aria-pressed', 'true');
    }
    await page.goto('./mine');
    await page.getByRole('link', { name: /Se alle 3 viner du vil prøve/ }).click();
    await expect(myList(page).getByRole('link')).toHaveText(['Rødvin 3', 'Rødvin 2', 'Rødvin 1']);
    return page.getByRole('combobox', { name: 'Sorter etter' });
  }

  test('sorteringen står i URL-en, beholdes ved ny lasting, og tilbake forlater siden', async ({
    page,
  }) => {
    const sort = await openThreeWantToTry(page);

    await sort.selectOption({ label: 'Best vurdert' });
    await expect(page).toHaveURL(/\/mine\/vil-prove\?sortering=best-vurdert$/);
    await sort.selectOption({ label: 'Navn A–Å' });
    await expect(page).toHaveURL(/\/mine\/vil-prove\?sortering=navn$/);
    await expect(myList(page).getByRole('link')).toHaveText(['Rødvin 1', 'Rødvin 2', 'Rødvin 3']);
    await expectNoAxeViolations(page);

    await page.reload();
    await expect(sort).toHaveValue('NAME');
    await expect(myList(page).getByRole('link')).toHaveText(['Rødvin 1', 'Rødvin 2', 'Rødvin 3']);

    // Each change replaced the address, so one step back is «Min side».
    await page.goBack();
    await expect(page).toHaveURL(/\/mine$/);
  });

  test('piltastene bytter sortering uten at et trykk går tapt', async ({ page, isMobile }) => {
    skipWhereArrowKeysOpenSelect(isMobile);
    const sort = await openThreeWantToTry(page);

    // Three presses at once: each must start where the one before ended.
    await sort.focus();
    for (let step = 0; step < 3; step += 1) await page.keyboard.press('ArrowDown');

    await expect(page).toHaveURL(/\/mine\/vil-prove\?sortering=navn$/);
    await expect(myList(page).getByRole('link')).toHaveText(['Rødvin 1', 'Rødvin 2', 'Rødvin 3']);
    await expect(sort).toBeFocused();
  });

  test('har ingen axe-brudd på en tom «Min side» og en tom liste', async ({ page }) => {
    await fakeApi(page);
    await page.goto('./mine');
    await expect(page.getByText(/Du har ikke lagret noen viner ennå/)).toBeVisible();
    await expectNoAxeViolations(page);

    await page.goto('./mine/har-provd');
    await expect(page.getByText(/Du har ikke merket noen viner som prøvd ennå/)).toBeVisible();
    await expectNoAxeViolations(page);
  });
});
