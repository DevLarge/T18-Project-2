import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client';

/** A page of the `wines` field as it is stored in the Apollo cache. */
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

/** BASE_URL makes the endpoint /project2/graphql both on the VM and in development. */
export const apolloClient = new ApolloClient({
  link: new HttpLink({ uri: `${import.meta.env.BASE_URL}graphql` }),
  cache: createApolloCache(),
});
