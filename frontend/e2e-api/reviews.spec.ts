import { expect, test, type Page } from '@playwright/test';
import { needsTestDatabase, register } from './support/app';

/* Reviews against the real backend: two users, each in their own browser, review the same wine. */
needsTestDatabase();

const WINE = './vin/100191'; // Reserva Chardonnay. No other test reviews it.
const reviews = (page: Page) => page.getByRole('region', { name: 'Vurderinger' });

async function give(page: Page, stars: string, button: 'Lagre dommen' | 'Oppdater dommen') {
  // The radio buttons are hidden behind the stars, so the click goes to the label.
  await reviews(page).getByText(`${stars} av 5 stjerner`, { exact: true }).click({ force: true });
  await reviews(page).getByRole('button', { name: button }).click();
  await expect(reviews(page).getByRole('status')).toHaveText('Dommen er lagret.');
}

test('en annen bruker ser dommen, og snittet følger med når dommer endres og slettes', async ({
  page,
  browser,
}) => {
  const kari = await register(page);
  await page.goto(WINE);
  await reviews(page).getByLabel('Kommentar (valgfritt)').fill('Frisk og fin.');
  await give(page, '5', 'Lagre dommen');
  await expect(reviews(page).getByText('5,0 av 5 · 1 dom')).toBeVisible();

  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await register(otherPage);
  await otherPage.goto(WINE);

  // The other user sees the first review, with who wrote it.
  const list = otherPage.getByRole('list', { name: 'Studentenes dommer' });
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await expect(list).toContainText(kari);
  await expect(list).toContainText('Frisk og fin.');

  await give(otherPage, '3', 'Lagre dommen');
  await expect(reviews(otherPage).getByText('4,0 av 5 · 2 dommer')).toBeVisible();

  await give(otherPage, '4', 'Oppdater dommen');
  await expect(reviews(otherPage).getByText('4,5 av 5 · 2 dommer')).toBeVisible();

  await reviews(otherPage).getByRole('button', { name: 'Slett dommen' }).click();
  await expect(reviews(otherPage).getByRole('status')).toHaveText('Dommen er slettet.');
  await expect(reviews(otherPage).getByText('5,0 av 5 · 1 dom')).toBeVisible();
  await other.close();

  // The first user sees the same after a reload.
  await page.reload();
  await expect(reviews(page).getByText('5,0 av 5 · 1 dom')).toBeVisible();
});
