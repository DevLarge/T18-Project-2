import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/*
 * E2E for what a screen reader user depends on beyond the markup: where focus goes when the
 * element the user was on disappears, and what the live regions say. jsdom keeps focus on
 * a disabled button, so these flows are only tested properly in a real browser.
 * Runs against `vite preview` with a stubbed GraphQL API.
 */
interface Variables {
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

function winesResponse({ filter }: Variables, search?: string) {
  const types = search === 'finnesikke' ? [] : (filter?.types ?? ['Red', 'White']);
  const wines = types.map((type, index) => wine(index + 1, type));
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
  await page.route('**/project2/graphql', (route) => {
    const { operationName, variables } = route.request().postDataJSON() as {
      operationName: string;
      variables: Variables & { search?: string };
    };
    switch (operationName) {
      case 'Me':
        return route.fulfill({ json: { data: { me: null } } });
      case 'Login':
        return route.fulfill({
          json: {
            errors: [
              { message: 'Invalid credentials', extensions: { code: 'INVALID_CREDENTIALS' } },
            ],
          },
        });
      case 'FilterOptions':
        return route.fulfill({ json: filterResponse });
      case 'SearchWines':
        return route.fulfill({ json: winesResponse(variables, variables.search) });
      default:
        return route.abort();
    }
  });
}

const heading = (page: Page) => page.getByRole('heading', { level: 1 });
// Scoped to <main>: the layout has its own live region for the connection banner.
const mainStatus = (page: Page) => page.getByRole('main').getByRole('status');

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(axe.violations).toEqual([]);
}

test.describe('Skjermleser og fokus', () => {
  test.beforeEach(async ({ page }) => {
    await stubApi(page);
  });

  test('fokus går til neste filter når et filter fjernes, og til h1 når alle er borte', async ({
    page,
  }) => {
    await page.goto('./sok?type=rodvin&type=hvitvin');
    const removeRed = page.getByRole('link', { name: 'Fjern filteret Rødvin' });
    await removeRed.focus();
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(/\/sok\?type=hvitvin$/);
    const removeWhite = page.getByRole('link', { name: 'Fjern filteret Hvitvin' });
    await expect(removeWhite).toBeFocused();
    await expect(mainStatus(page)).toHaveText('Viser 1 av 1 vin');

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/sok$/);
    await expect(heading(page)).toBeFocused();
    await expect(mainStatus(page)).toHaveText('Viser 2 av 2 viner');
  });

  test('fokus blir på knappen når innloggingen feiler, og feilen leses opp', async ({ page }) => {
    await page.goto('./konto');
    await page.getByRole('textbox', { name: 'Brukernavn' }).fill('ola');
    await page.getByLabel('Passord').fill('feilpassord');
    const submit = page.getByRole('main').getByRole('button', { name: 'Logg inn', exact: true });
    await submit.focus();
    await page.keyboard.press('Enter');

    await expect(page.getByRole('alert')).toHaveText('Feil brukernavn eller passord.');
    await expect(submit).toBeFocused();
  });

  test('fokus går til overskriften når skjemaet byttes til «Lag bruker»', async ({ page }) => {
    await page.goto('./konto');
    await page.getByRole('button', { name: 'Lag bruker' }).click();

    await expect(heading(page)).toHaveText('Lag bruker');
    await expect(heading(page)).toBeFocused();
    await expect(page).toHaveTitle('Lag bruker – Kork & Krone');
  });

  for (const [name, path, title] of [
    ['innlogging', './konto', 'Logg inn'],
    // Behind login: a visitor is sent to /konto. The page itself is tested in lists.spec.ts.
    ['Mine anmeldelser for en besøkende', './mine', 'Logg inn'],
    ['søk uten treff', './sok?q=finnesikke', 'Utforsk viner'],
    ['siden som ikke finnes', './finnesikke', 'Fant ikke siden'],
  ]) {
    test(`har ingen axe-brudd: ${name}`, async ({ page }) => {
      await page.goto(path);
      await expect(heading(page)).toHaveText(title);
      await expectNoAxeViolations(page);
    });
  }
});
