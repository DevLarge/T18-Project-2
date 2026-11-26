import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from '@apollo/client';
import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { ErrorLink } from '@apollo/client/link/error';

/**
 * A page of the `wines` field as it is stored in the Apollo cache. The user's `reviews` have the
 * same shape, with reviews instead of wines, so they are merged the same way.
 */
export interface WineConnection {
  totalCount: number;
  edges: { cursor: string; node: { __ref: string } }[];
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
}

/**
 * Adds a new page to the wines already in the cache. Without `after` this is
 * a first page, which replaces the list. A wine can move to the next page when
 * the data changes between two requests, so wines already in the list are skipped.
 */
export function mergeWineConnection(
  existing: WineConnection | undefined,
  incoming: WineConnection,
  after: string | null | undefined,
): WineConnection {
  if (!existing || !after) return incoming;

  const seen = new Set(existing.edges.map((edge) => edge.node.__ref));
  return {
    ...incoming,
    edges: [...existing.edges, ...incoming.edges.filter((edge) => !seen.has(edge.node.__ref))],
  };
}

export function createApolloCache() {
  return new InMemoryCache({
    typePolicies: {
      // The landing page and the search page ask for different groups of the same object.
      FilterOptions: { merge: true },
      User: {
        fields: {
          // One list per name (FAVOURITE, WANT_TO_TRY, TRIED) and order, with its pages added
          // after each other like the search results. Without a sort, the list is the newest
          // first, and «Min side» and the list page share it. See also updateListPages in
          // features/lists, which changes every order of a list.
          wines: {
            keyArgs: ['list', 'sort', 'minRating'],
            merge(existing: WineConnection | undefined, incoming: WineConnection, { args }) {
              return mergeWineConnection(existing, incoming, args?.after as string | undefined);
            },
          },
          // The user's reviews, one list per order and search, with the pages added after each
          // other. Without a search, the newest first is shared with «Min side».
          reviews: {
            keyArgs: ['order', 'search'],
            merge(existing: WineConnection | undefined, incoming: WineConnection, { args }) {
              return mergeWineConnection(existing, incoming, args?.after as string | undefined);
            },
          },
        },
      },
      Query: {
        fields: {
          wines: {
            // `after` is left out so all pages of a search share one list. `first` is
            // included so the six wines on the landing page never mix with a search.
            keyArgs: ['search', 'filter', 'sort', 'first'],
            merge(existing: WineConnection | undefined, incoming: WineConnection, { args }) {
              return mergeWineConnection(existing, incoming, args?.after as string | undefined);
            },
          },
        },
      },
    },
  });
}

/**
 * When the API says UNAUTHENTICATED, the session has ended while the page was open: it expired,
 * or the user logged out in another tab. `me` is then fetched again, so the whole app sees that
 * nobody is logged in (the header, the review form and the list buttons) instead of going on as
 * if the user still were. The failed request still fails, so the page can say what went wrong.
 */
export function createSessionLink() {
  return new ErrorLink(({ error, operation }) => {
    if (operation.operationName === 'Me') return; // `me` answers null, never UNAUTHENTICATED
    const unauthenticated =
      CombinedGraphQLErrors.is(error) &&
      error.errors.some((graphQLError) => graphQLError.extensions?.code === 'UNAUTHENTICATED');
    if (unauthenticated) void operation.client.refetchQueries({ include: ['Me'] });
  });
}

/** BASE_URL makes the endpoint /project2/graphql both on the VM and in development. */
export const apolloClient = new ApolloClient({
  link: ApolloLink.from([
    createSessionLink(),
    new HttpLink({ uri: `${import.meta.env.BASE_URL}graphql` }),
  ]),
  cache: createApolloCache(),
});
