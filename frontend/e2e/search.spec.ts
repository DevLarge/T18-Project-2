import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubGraphQL } from './support/graphql';

/*
 * E2E for the search page. Runs against `vite preview` with a stubbed GraphQL API that
 * behaves like the real one: 30 wines match "pinot", nothing matches "finnesikke".
 */
interface Variables {
  search?: string;
  after?: string;
  first?: number;
}

const wine = (id: number) => ({
  __typename: 'Wine',
  id: String(id),
  name: `Pinot ${id}`,
  type: 'Red',
  grapes: ['Pinot Noir'],
  country: 'France',
  countryCode: 'FR',
  wineryName: 'Testprodusent',
  communityRating: 4.5,
  communityRatingCount: 10,
  myLists: [],
});

function winesResponse({ search, after, first = 24 }: Variables) {
  const total = search === 'finnesikke' ? 0 : 30;
  const start = Number(after ?? 0);
  const end = Math.min(start + first, total);
  const ids = Array.from({ length: Math.max(end - start, 0) }, (_, i) => start + i + 1);
  return {
    data: {
      wines: {
        __typename: 'WineConnection',
        totalCount: total,
        edges: ids.map((id) => ({
          __typename: 'WineEdge',
          cursor: String(id),
          node: wine(id),
        })),
        pageInfo: {
          __typename: 'PageInfo',
          hasNextPage: end < total,
          endCursor: ids.length ? String(end) : null,
        },
      },
    },
  };
}

async function stubApi(page: Page) {
  const searches: Variables[] = [];
  // FilterOptions has no stub, so the filter panel shows its error. These tests are about the results.
  await stubGraphQL(page, {
    SearchWines: (variables: Variables) => {
      searches.push(variables);
      return winesResponse(variables);
    },
  });
  return searches;
}

const searchbox = (page: Page) => page.getByRole('searchbox', { name: 'Søk etter vin' });
const results = (page: Page) => page.getByRole('list', { name: 'Søkeresultater' });
// Scoped to <main>: the layout has its own live region for the connection banner.
const searchStatus = (page: Page) => page.getByRole('main').getByRole('status');

test.describe('Søkesiden', () => {
  test('søk, last inn flere, last siden på nytt og gå tilbake', async ({ page }) => {
    await stubApi(page);
    await page.goto('./sok');
    await expect(results(page).getByRole('article')).toHaveCount(24);

    await searchbox(page).pressSequentially('pinot', { delay: 30 });
    await expect(page).toHaveURL(/\/sok\?q=pinot$/);
    await expect(searchStatus(page)).toHaveText('Viser 24 av 30 viner for «pinot»');

    await page.getByRole('button', { name: 'Last inn flere' }).click();
    await expect(results(page).getByRole('article')).toHaveCount(30);
    await expect(page.getByRole('link', { name: 'Pinot 25' })).toBeFocused();
    await expect(page.getByRole('button', { name: 'Last inn flere' })).toHaveCount(0);

    await page.reload();
    await expect(searchbox(page)).toHaveValue('pinot');
    await expect(searchStatus(page)).toHaveText('Viser 24 av 30 viner for «pinot»');

    await page.getByRole('link', { name: 'Pinot 1', exact: true }).click();
    await expect(page).toHaveURL(/\/vin\/1$/);
    await page.goBack();
    await expect(searchbox(page)).toHaveValue('pinot');
  });

  test('sender bare ett søk når brukeren skriver et helt ord', async ({ page }) => {
    await page.clock.install();
    const searches = await stubApi(page);
    await page.goto('./sok');
    await expect(results(page).getByRole('article')).toHaveCount(24);

    // The page's clock stands still while the user types, so no pause between two keys can
    // run out, however slow the machine is. Then it runs past the 300 ms pause, once.
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await searchbox(page).pressSequentially('riesling');
    await page.clock.runFor(300);
    await page.clock.resume();

    await expect(page).toHaveURL(/\/sok\?q=riesling$/);
    await expect(searchStatus(page)).toContainText('riesling');

    expect(searches.map((variables) => variables.search)).toEqual([undefined, 'riesling']);
  });

  test('forklarer når søket ikke gir treff, og kan gå tilbake til alle viner', async ({ page }) => {
    await stubApi(page);
    await page.goto('./sok?q=finnesikke');
    await expect(page.getByText('Ingen viner passer til «finnesikke».')).toBeVisible();

    await page.getByRole('link', { name: 'Se alle viner' }).click();

    await expect(searchbox(page)).toHaveValue('');
    await expect(results(page).getByRole('article')).toHaveCount(24);
  });

  test('viser feil og kan prøve igjen når API-et er nede', async ({ page }) => {
    let down = true;
    await page.route('**/project2/graphql', (route) => {
      if (down) return route.fulfill({ status: 503, body: 'Service Unavailable' });
      return route.fulfill({ json: winesResponse({}) });
    });
    await page.goto('./sok');
    await expect(page.getByRole('alert')).toContainText('Vi fikk ikke søkt');
    await expect(page.getByRole('alert')).toContainText('Feilen er hos oss, ikke hos deg.');

    down = false;
    await page.getByRole('button', { name: 'Prøv igjen' }).click();

    await expect(results(page).getByRole('article')).toHaveCount(24);
  });

  test('kan brukes med bare tastatur', async ({ page }) => {
    await stubApi(page);
    await page.goto('./sok');
    await expect(results(page).getByRole('article')).toHaveCount(24);

    await searchbox(page).focus();
    await page.keyboard.type('pinot');
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(/\/sok\?q=pinot$/);
    await expect(searchbox(page)).toBeFocused();
  });

  test('«Hopp til resultatene» går forbi søkefeltet og filtrene', async ({ page }) => {
    await stubApi(page);
    await page.goto('./sok');
    await expect(results(page).getByRole('article')).toHaveCount(24);

    // «Hopp til hovedinnhold» first, and then the next Tab is the link to the results.
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Hopp til resultatene' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();

    await page.keyboard.press('Enter');
    await expect(searchStatus(page)).toBeFocused();
    await expect(searchStatus(page)).toHaveText('Viser 24 av 30 viner');
    await expect(page).not.toHaveURL(/#results/);
  });

  test('har ingen axe-brudd (WCAG 2.1 AA)', async ({ page }) => {
    await stubApi(page);
    await page.goto('./sok?q=pinot');
    await expect(results(page).getByRole('article')).toHaveCount(24);
    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(axe.violations).toEqual([]);
  });

  test('har ingen horisontal scroll ved 320 px, heller ikke med et langt søkeord', async ({
    page,
  }) => {
    await stubApi(page);
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(`./sok?q=${'a'.repeat(200)}`);
    await expect(results(page).getByRole('article')).toHaveCount(24);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
  });
});
