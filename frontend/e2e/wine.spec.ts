import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubGraphQL, type Handler } from './support/graphql';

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
  myLists: [],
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

/** A logged-in user, for the tests of the list buttons. */
const KARI = { __typename: 'User', id: '1', username: 'kari', createdAt: '2026-11-19T12:00:00Z' };

/** `overrides` replaces or adds handlers, for example `Me` for a logged-in user. */
async function stubApi(page: Page, overrides: Record<string, Handler> = {}) {
  await stubGraphQL(page, {
    Wine: (variables: { id?: string }) => ({
      data: { wine: variables.id === wine.id ? wine : null },
    }),
    WineReviews: () => ({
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
    }),
    // Both the search page and «Lignende viner» on the wine page use SearchWines.
    SearchWines: () => searchResult,
    ...overrides,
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

  test('en besøkende som vil lagre vinen, sendes til innlogging', async ({ page }) => {
    await stubApi(page);
    await page.goto('./vin/100062');

    await page.getByRole('button', { name: 'Vil prøve' }).click();

    await expect(page).toHaveURL(/\/konto$/);
  });

  test('listene ligger på serveren, så de er der etter omlasting', async ({ page }) => {
    // A small fake server: it remembers the lists between requests, like the real API.
    let myLists: string[] = [];
    await stubApi(page, {
      Me: () => ({ data: { me: KARI } }),
      // Both queries that return this wine must give the same lists, like the real API does.
      // The cache keeps one copy of the wine, and the answer that comes last decides.
      Wine: () => ({ data: { wine: { ...wine, myLists } } }),
      SearchWines: () => ({
        data: {
          wines: {
            ...searchResult.data.wines,
            edges: [{ __typename: 'WineEdge', cursor: '1', node: { ...wine, myLists } }],
          },
        },
      }),
      SetWineInList: (variables: { list: string; inList: boolean }) => {
        myLists = variables.inList
          ? [...myLists, variables.list]
          : myLists.filter((list) => list !== variables.list);
        return { data: { setWineInList: { __typename: 'Wine', id: wine.id, myLists } } };
      },
    });
    await page.goto('./vin/100062');
    // The header shows the username once the page knows who is logged in. A click before
    // that is ignored on purpose, so the test waits for it.
    await expect(page.getByRole('link', { name: 'kari', includeHidden: true })).toBeAttached();
    const favourite = page.getByRole('button', { name: 'Favoritt' });

    // With the keyboard: focus the button and press Space.
    await favourite.focus();
    await page.keyboard.press('Space');
    await expect(favourite).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => myLists).toEqual(['FAVOURITE']);

    await page.reload();

    await expect(page.getByRole('button', { name: 'Favoritt' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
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
