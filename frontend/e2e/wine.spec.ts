import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/* E2E for the detail page. Runs against `vite preview` with a stubbed GraphQL API. */
const wine = {
  __typename: 'Wine',
  id: '100062',
  name: 'Origem Merlot',
  type: 'Red',
  grapes: ['Merlot'],
  country: 'Brazil',
  countryCode: 'BR',
  regionName: 'Vale dos Vinhedos',
  wineryName: 'Casa Valduga',
  website: 'http://www.casavalduga.com.br',
  elaborate: 'Varietal/100%',
  harmonize: ['Beef', 'Pizza'],
  abv: 13,
  body: 'Full-bodied',
  acidity: 'Medium',
  vintages: [2020, 2005],
  communityRating: 4.12,
  communityRatingCount: 12,
};

const searchResult = {
  data: {
    wines: {
      __typename: 'WineConnection',
      totalCount: 1,
      edges: [{ __typename: 'WineEdge', cursor: '1', node: wine }],
      pageInfo: { __typename: 'PageInfo', hasNextPage: false, endCursor: '1' },
    },
  },
};

async function stubApi(page: Page) {
  await page.route('**/project2/graphql', (route) => {
    const { operationName, variables } = route.request().postDataJSON() as {
      operationName: string;
      variables: { id?: string };
    };
    if (operationName === 'Wine') {
      return route.fulfill({
        json: { data: { wine: variables.id === wine.id ? wine : null } },
      });
    }
    if (operationName === 'WineReviews') {
      return route.fulfill({
        json: {
          data: {
            wine: {
              __typename: 'Wine',
              id: wine.id,
              studentRating: { __typename: 'StudentRating', average: null, count: 0 },
              ratingDistribution: [],
              reviews: [],
            },
            myReview: null,
          },
        },
      });
    }
    return route.fulfill({ json: searchResult });
  });
}

test.describe('Detaljsiden', () => {
  test('fra søk til vin og tilbake til samme søk', async ({ page }) => {
    await stubApi(page);
    await page.goto('./sok?q=merlot');

    await page.getByRole('link', { name: 'Origem Merlot' }).click();

    const heading = page.getByRole('heading', { level: 1, name: 'Origem Merlot' });
    await expect(heading).toBeFocused();
    await expect(page).toHaveTitle(/Origem Merlot/);
    await expect(page.getByText('Rødvin · Brasil, Vale dos Vinhedos')).toBeVisible();

    await page.getByRole('link', { name: 'Tilbake til søket' }).click();
    await expect(page).toHaveURL(/\/sok\?q=merlot$/);
    await expect(page.getByRole('searchbox', { name: 'Søk etter vin' })).toHaveValue('merlot');
  });

  test('tilbakelenken overlever omlasting', async ({ page }) => {
    await stubApi(page);
    await page.goto('./sok?q=merlot');
    await page.getByRole('link', { name: 'Origem Merlot' }).click();
    await expect(page.getByRole('link', { name: 'Tilbake til søket' })).toBeVisible();

    await page.reload();

    await expect(page.getByRole('link', { name: 'Tilbake til søket' })).toHaveAttribute(
      'href',
      /\/sok\?q=merlot$/,
    );
  });

  test('«Passer til» starter et søk på matrett', async ({ page }) => {
    await stubApi(page);
    await page.goto('./vin/100062');

    await page.getByRole('link', { name: 'Storfe' }).click();

    await expect(page).toHaveURL(/\/sok\?mat=Beef$/);
  });

  test('husker «Vil prøve» etter omlasting', async ({ page }) => {
    await stubApi(page);
    await page.goto('./vin/100062');
    const button = page.getByRole('button', { name: 'Vil prøve' });

    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await page.reload();

    await expect(button).toHaveAttribute('aria-pressed', 'true');
  });

  test('forklarer når vinen ikke finnes', async ({ page }) => {
    await stubApi(page);
    await page.goto('./vin/1');
    await expect(page.getByRole('heading', { level: 1, name: 'Fant ikke vinen' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Utforsk alle viner' })).toBeVisible();
  });

  test('har ingen axe-brudd (WCAG 2.1 AA)', async ({ page }) => {
    await stubApi(page);
    await page.goto('./vin/100062');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Origem Merlot');
    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(axe.violations).toEqual([]);
  });

  test('har ingen horisontal scroll ved 320 px', async ({ page }) => {
    await stubApi(page);
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('./vin/100062');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Origem Merlot');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
  });
});
