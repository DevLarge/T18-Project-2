import { expect, test, type Page } from '@playwright/test';
import { needsTestDatabase } from './support/app';

/*
 * Search, filter, sorting and paging against the real backend. The test database has the 100
 * wines in backend/data/xwines-test, so the numbers below are known.
 */
needsTestDatabase();

const status = (page: Page) => page.getByRole('main').getByRole('status').first();
const results = (page: Page) => page.getByRole('list', { name: 'Søkeresultater' });

test('finner en vin fra ord i navnet', async ({ page }) => {
  await page.goto('./sok');
  await page.getByRole('searchbox', { name: 'Søk etter vin' }).fill('Reserva TAWNY');
  await expect(status(page)).toHaveText('Viser 1 av 1 vin for «Reserva TAWNY»');
  await expect(
    results(page).getByRole('link', { name: 'Dona Antonia Porto Reserva Tawny' }),
  ).toBeVisible();
});

test('sier fra når ingen viner passer', async ({ page }) => {
  await page.goto('./sok?q=finnesikke');
  await expect(page.getByText('Ingen viner passer til «finnesikke».')).toBeVisible();
});

test('filter og sortering gjelder hele katalogen, ikke bare de vinene som er lastet', async ({
  page,
}) => {
  await page.goto('./sok');
  await expect(status(page)).toHaveText('Viser 24 av 100 viner');

  // 53 of the 100 wines are red. Only 24 are on the page, so the count comes from the database.
  await page.getByRole('checkbox', { name: /Rødvin/ }).check();
  await expect(status(page)).toHaveText('Viser 24 av 53 viner');
  await expect(results(page).getByRole('article')).toHaveCount(24);
  await expect(results(page).getByText(/^Rødvin · /)).toHaveCount(24);

  await page.getByRole('link', { name: 'Fjern filteret Rødvin' }).click();
  await expect(status(page)).toHaveText('Viser 24 av 100 viner');
  await page.getByRole('combobox', { name: 'Sorter etter' }).selectOption({ label: 'Navn A–Å' });
  await expect(results(page).getByRole('article').first()).toContainText(
    'Al Poggio Chardonnay di Toscana',
  );
});

test('«Last inn flere» henter resten av vinene uten å vise noen to ganger', async ({ page }) => {
  await page.goto('./sok');
  await expect(status(page)).toHaveText('Viser 24 av 100 viner');

  for (const shown of [48, 72, 96, 100]) {
    await page.getByRole('button', { name: 'Last inn flere' }).click();
    await expect(status(page)).toHaveText(`Viser ${shown} av 100 viner`);
  }
  await expect(page.getByRole('button', { name: 'Last inn flere' })).toBeHidden();

  const links = await results(page)
    .getByRole('article')
    .getByRole('link')
    .evaluateAll((all) => all.map((link) => link.getAttribute('href')));
  expect(links).toHaveLength(100);
  expect(new Set(links).size).toBe(100);
});
