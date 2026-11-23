import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubGraphQL } from './support/graphql';

/*
 * E2E for filters and sorting. Runs against `vite preview` with a stubbed GraphQL API.
 * The desktop project uses the sidebar, and the mobile project uses the dialog.
 */
interface Variables {
  sort?: string;
  filter?: { types?: string[] };
}

const wine = (id: number, type: string) => ({
  __typename: 'Wine',
  id: String(id),
  name: `${type} ${id}`,
  type,
  grapes: ['Merlot'],
  country: 'Italy',
  countryCode: 'IT',
  wineryName: 'Testprodusent',
  communityRating: 4,
  communityRatingCount: 10,
  myLists: [],
});

function winesResponse({ filter, sort }: Variables) {
  const types = filter?.types ?? ['Red', 'White'];
  const wines = types.map((type, index) => wine(index + 1, type));
  if (sort === 'NAME_ASC') wines.reverse();
  return {
    data: {
      wines: {
        __typename: 'WineConnection',
        totalCount: wines.length,
        edges: wines.map((node) => ({ __typename: 'WineEdge', cursor: node.id, node })),
        pageInfo: { __typename: 'PageInfo', hasNextPage: false, endCursor: null },
      },
    },
  };
}

const option = (value: string, count: number) => ({
  __typename: 'FilterOption',
  value,
  label: value,
  count,
});

const filterResponse = {
  data: {
    filterOptions: {
      __typename: 'FilterOptions',
      types: [option('Red', 53), option('White', 19)],
      countries: [option('IT', 25)],
      grapes: [option('Merlot', 9)],
      harmonize: [option('Beef', 53)],
    },
  },
};

async function stubApi(page: Page) {
  await stubGraphQL(page, {
    FilterOptions: () => filterResponse,
    SearchWines: (variables: Variables) => winesResponse(variables),
  });
}

/** Opens the dialog on mobile. On desktop the filters are always visible. */
async function openFilters(page: Page, isMobile: boolean) {
  if (isMobile) await page.getByRole('button', { name: /^Filtrer/ }).click();
}

async function closeFilters(page: Page, isMobile: boolean) {
  if (isMobile) await page.getByRole('button', { name: /^Vis \d+/ }).click();
}

const results = (page: Page) => page.getByRole('list', { name: 'Søkeresultater' });

test.describe('Filter og sortering', () => {
  test.beforeEach(async ({ page }) => {
    await stubApi(page);
    await page.goto('./sok');
    await expect(results(page).getByRole('article')).toHaveCount(2);
  });

  test('filtrer, sorter, last på nytt, angre og nullstill', async ({ page, isMobile }) => {
    await openFilters(page, isMobile);
    await page.getByRole('checkbox', { name: /Rødvin/ }).check();
    await closeFilters(page, isMobile);

    await expect(page).toHaveURL(/\/sok\?type=rodvin$/);
    await expect(results(page).getByRole('article')).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'Fjern filteret Rødvin' })).toBeVisible();

    await page.getByRole('combobox', { name: 'Sorter etter' }).selectOption('name');
    await expect(page).toHaveURL(/\/sok\?type=rodvin&sort=name$/);

    await page.reload();
    await expect(page.getByRole('combobox', { name: 'Sorter etter' })).toHaveValue('name');
    await expect(page.getByRole('link', { name: 'Fjern filteret Rødvin' })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/sok\?type=rodvin$/);

    await page.getByRole('link', { name: 'Nullstill filtre' }).click();
    await expect(page).toHaveURL(/\/sok$/);
    await expect(results(page).getByRole('article')).toHaveCount(2);
  });

  test('har ingen axe-brudd (WCAG 2.1 AA)', async ({ page, isMobile }) => {
    await openFilters(page, isMobile);
    await expect(page.getByRole('checkbox', { name: /Rødvin/ })).toBeVisible();
    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(axe.violations).toEqual([]);
  });

  test('filtrene kan brukes med bare tastatur', async ({ page, isMobile }) => {
    await openFilters(page, isMobile);
    const box = page.getByRole('checkbox', { name: /Rødvin/ });
    await box.focus();
    await page.keyboard.press('Space');
    await expect(page).toHaveURL(/type=rodvin/);
    await expect(box).toBeFocused();
    await expect(box).toBeChecked();
  });

  test('har ingen horisontal scroll ved 320 px med aktive filtre', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('./sok?type=rodvin&land=IT&vurdering=4&alkohol=hoy');
    await expect(results(page).getByRole('article')).toHaveCount(1);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
  });
});

test.describe('Filterdialogen på mobil', () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Dialogen finnes bare på små skjermer.');
    await stubApi(page);
    await page.goto('./sok');
    await expect(results(page).getByRole('article')).toHaveCount(2);
  });

  test('Escape lukker dialogen og gir fokus tilbake til knappen', async ({ page }) => {
    const opener = page.getByRole('button', { name: 'Filtrer' });
    await opener.click();
    await expect(page.getByRole('dialog', { name: 'Filtrer' })).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(opener).toBeFocused();
  });

  test('tastaturfokus blir værende i dialogen', async ({ page }) => {
    await page.getByRole('button', { name: 'Filtrer' }).click();
    await expect(page.getByRole('checkbox', { name: /Rødvin/ })).toBeVisible();

    for (let press = 0; press < 25; press += 1) {
      await page.keyboard.press('Tab');
      // The focus can also leave the page for the browser, which gives `body`.
      const outside = await page.evaluate(
        () =>
          document.activeElement !== document.body && !document.activeElement?.closest('dialog'),
      );
      expect(outside).toBe(false);
    }
  });
});

test.describe('Lange filterlister på stor skjerm', () => {
  const codes =
    'AR AT AU BG BR CA CH CL CN CZ DE ES FR GB GR HU IL IT JP LB MX NZ PT RO SI SK TR US UY ZA';

  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(isMobile, 'Sidepanelet finnes bare på store skjermer.');
    await stubGraphQL(page, {
      FilterOptions: () => ({
        data: {
          filterOptions: {
            ...filterResponse.data.filterOptions,
            countries: codes.split(' ').map((code, index) => option(code, 60 - index)),
          },
        },
      }),
      SearchWines: () => {
        const wines = Array.from({ length: 24 }, (_, index) => wine(index + 1, 'Red'));
        return {
          data: {
            wines: {
              __typename: 'WineConnection',
              totalCount: wines.length,
              edges: wines.map((node) => ({ __typename: 'WineEdge', cursor: node.id, node })),
              pageInfo: { __typename: 'PageInfo', hasNextPage: false, endCursor: null },
            },
          },
        };
      },
    });
    await page.goto('./sok');
    await expect(results(page).getByRole('article')).toHaveCount(24);
  });

  test('en utvidet liste scroller selv, og knappen er synlig og har fokus når den lukkes', async ({
    page,
  }) => {
    const countries = page.getByRole('group', { name: 'Land' });
    const pageHeight = () => page.evaluate(() => document.documentElement.scrollHeight);
    const before = await pageHeight();

    await countries.getByRole('button', { name: 'Vis alle i Land (30)' }).click();

    const list = countries.getByRole('list');
    const sizes = await list.evaluate((element) => ({
      scroll: element.scrollHeight,
      client: element.clientHeight,
    }));
    expect(sizes.scroll).toBeGreaterThan(sizes.client);
    expect(await pageHeight()).toBeLessThan(before + 400);

    // As in the issue: scroll to the bottom of the list, then close it.
    await list.evaluate((element) => element.scrollTo(0, element.scrollHeight));
    await countries.getByRole('button', { name: 'Vis færre i Land' }).click();

    const toggle = countries.getByRole('button', { name: 'Vis alle i Land (30)' });
    await expect(toggle).toBeFocused();
    await expect(toggle).toBeInViewport();
  });

  test('søk i en utvidet liste finner riktig land', async ({ page }) => {
    const countries = page.getByRole('group', { name: 'Land' });
    await countries.getByRole('button', { name: 'Vis alle i Land (30)' }).click();

    await countries.getByRole('searchbox', { name: 'Søk i Land' }).fill('spa');

    await expect(countries.getByRole('checkbox')).toHaveCount(1);
    await countries.getByRole('checkbox', { name: /Spania/ }).check();
    await expect(page).toHaveURL(/land=ES/);
  });

  test('filtrene blir stående synlige når brukeren scroller i resultatene', async ({ page }) => {
    // Halfway through the results. At the very bottom the footer pushes the panel up, as it should.
    await page.evaluate(() => window.scrollTo(0, 1200));
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(1000);

    await expect(page.getByRole('heading', { level: 2, name: 'Filtre' })).toBeInViewport();
    await expect(page.getByRole('checkbox', { name: /Rødvin/ })).toBeInViewport();
  });

  test('har ingen axe-brudd med en utvidet liste og søk', async ({ page }) => {
    const countries = page.getByRole('group', { name: 'Land' });
    await countries.getByRole('button', { name: 'Vis alle i Land (30)' }).click();
    await countries.getByRole('searchbox', { name: 'Søk i Land' }).fill('xyz');
    await expect(countries.getByText('Ingen treff på «xyz».')).toBeVisible();

    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(axe.violations).toEqual([]);
  });
});
