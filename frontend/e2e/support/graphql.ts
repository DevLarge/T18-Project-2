import type { Page } from '@playwright/test';

/** What a stub gets: the variables the page sent with the operation. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each spec types its own variables.
export type Handler = (variables: any) => unknown;

/** The answer to `Me` when nobody is logged in. AuthProvider asks for it on every page. */
export const LOGGED_OUT = { data: { me: null } };

/**
 * Stubs the GraphQL API, so the tests need no backend. Each operation is answered by the
 * handler with the same name as the operation (`query Landing` → `Landing`).
 *
 * `Me` answers «nobody is logged in» unless the spec gives its own handler. An operation
 * without a handler fails like a lost connection (route.abort), so a page never gets an
 * answer meant for another operation.
 *
 * Returns the operation names in the order the page sent them, for tests that count requests.
 */
export async function stubGraphQL(page: Page, handlers: Record<string, Handler>) {
  const operations: string[] = [];
  const all: Record<string, Handler> = { Me: () => LOGGED_OUT, ...handlers };

  await page.route('**/project2/graphql', (route) => {
    const { operationName, variables } = route.request().postDataJSON() as {
      operationName: string;
      variables?: Record<string, unknown>;
    };
    operations.push(operationName);

    const handler = all[operationName];
    if (!handler) return route.abort();
    return route.fulfill({ json: handler(variables ?? {}) });
  });

  return operations;
}

/** On a narrow screen the header links are behind the «Meny» button. Opens it if it is there. */
export async function openMenuIfCollapsed(page: Page) {
  const button = page.getByRole('button', { name: 'Meny' });
  if (await button.isVisible()) await button.click();
}
