import { expect, test } from '@playwright/test';
import { needsTestDatabase, register } from './support/app';

/*
 * The main way through the site, against the real backend and PostgreSQL: search, open a wine,
 * save a review and find it on «Min side».
 */
needsTestDatabase();

test('søk, åpne en vin, gi en dom og finn den igjen på «Min side»', async ({ page }) => {
  await register(page);

  await page.goto('./sok');
  await page.getByRole('searchbox', { name: 'Søk etter vin' }).fill('merlot');
  await expect(page.getByRole('main').getByRole('status').first()).toContainText('for «merlot»');
  await page.getByRole('link', { name: 'Origem Merlot' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Origem Merlot' })).toBeVisible();

  const reviews = page.getByRole('region', { name: 'Vurderinger' });
  await expect(reviews.getByText('Ingen dommer ennå')).toBeVisible();
  // The radio buttons are hidden behind the stars, so the click goes to the label.
  await reviews.getByText('4 av 5 stjerner', { exact: true }).click({ force: true });
  await reviews.getByLabel('Kommentar (valgfritt)').fill('Myk og god til pizza.');
  await reviews.getByRole('button', { name: 'Lagre dommen' }).click();
  await expect(reviews.getByRole('status')).toHaveText('Dommen er lagret.');
  await expect(reviews.getByText('4,0 av 5 · 1 dom')).toBeVisible();

  await page
    .getByRole('navigation', { name: 'Hovedmeny' })
    .getByRole('link', { name: 'Min side' })
    .click();
  const myReviews = page.getByRole('region', { name: 'Mine dommer' });
  await expect(myReviews.getByRole('link', { name: 'Origem Merlot' })).toBeVisible();
  await expect(myReviews.getByText('Myk og god til pizza.')).toBeVisible();
  // A reviewed wine is also put on «Har prøvd».
  await expect(
    page.getByRole('region', { name: 'Har prøvd' }).getByRole('link', { name: 'Origem Merlot' }),
  ).toBeVisible();

  // Still there after a reload, so it came from the database and not from the page's memory.
  await page.reload();
  await expect(myReviews.getByText('Myk og god til pizza.')).toBeVisible();
});
