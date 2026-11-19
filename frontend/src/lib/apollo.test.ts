import { describe, expect, it, vi } from 'vitest';
import { ApolloClient, ApolloLink, gql } from '@apollo/client';
import { MockLink } from '@apollo/client/testing';
import {
  createApolloCache,
  createSessionLink,
  mergeWineConnection,
  type WineConnection,
} from './apollo';

const connection = (ids: string[], hasNextPage = true): WineConnection => ({
  totalCount: 10,
  edges: ids.map((id) => ({ cursor: `cursor-${id}`, node: { __ref: `Wine:${id}` } })),
  pageInfo: { hasNextPage, endCursor: `cursor-${ids.at(-1)}` },
});

const ids = (result: WineConnection) => result.edges.map((edge) => edge.node.__ref);

describe('mergeWineConnection', () => {
  it('uses the incoming page when there is no existing data', () => {
    const incoming = connection(['1', '2']);
    expect(mergeWineConnection(undefined, incoming, undefined)).toBe(incoming);
  });

  it('replaces the list when the first page is fetched again', () => {
    const result = mergeWineConnection(connection(['1', '2']), connection(['3']), undefined);
    expect(ids(result)).toEqual(['Wine:3']);
  });

  it('adds the next page after the existing wines', () => {
    const result = mergeWineConnection(connection(['1']), connection(['2'], false), 'cursor-1');
    expect(ids(result)).toEqual(['Wine:1', 'Wine:2']);
  });

  it('uses the page info from the newest page', () => {
    const result = mergeWineConnection(connection(['1']), connection(['2'], false), 'cursor-1');
    expect(result.pageInfo).toEqual({ hasNextPage: false, endCursor: 'cursor-2' });
  });

  it('leaves out wines that are already in the list when the data has shifted', () => {
    const result = mergeWineConnection(connection(['1', '2']), connection(['2', '3']), 'cursor-2');
    expect(ids(result)).toEqual(['Wine:1', 'Wine:2', 'Wine:3']);
  });
});

describe('createApolloCache', () => {
  const write = (cache: ReturnType<typeof createApolloCache>, first: number) =>
    cache.writeQuery({
      query: gql`
        query Wines($first: Int) {
          wines(first: $first) {
            totalCount
          }
        }
      `,
      variables: { first },
      data: { wines: { __typename: 'WineConnection', totalCount: first } },
    });

  it('keeps lists with different page sizes apart, so the landing page stays at six wines', () => {
    const cache = createApolloCache();
    write(cache, 6);
    write(cache, 24);
    const keys = Object.keys(cache.extract().ROOT_QUERY ?? {}).filter((key) =>
      key.startsWith('wines'),
    );
    expect(keys).toHaveLength(2);
  });
});

describe('createApolloCache – User.wines', () => {
  const LIST = gql`
    query List($list: WineList!, $after: String) {
      me {
        id
        wines(list: $list, after: $after) {
          totalCount
          edges {
            cursor
            node {
              id
            }
          }
          pageInfo {
            hasNextPage
            endCursor
          }
        }
      }
    }
  `;
  const page = (list: string, ids: string[], after?: string) => ({
    query: LIST,
    variables: { list, after },
    data: {
      me: {
        __typename: 'User',
        id: '1',
        wines: {
          __typename: 'WineConnection',
          totalCount: 3,
          edges: ids.map((id) => ({
            __typename: 'WineEdge',
            cursor: id,
            node: { __typename: 'Wine', id },
          })),
          pageInfo: { __typename: 'PageInfo', hasNextPage: true, endCursor: ids.at(-1) ?? null },
        },
      },
    },
  });
  const idsOn = (cache: ReturnType<typeof createApolloCache>, list: string) =>
    cache
      .readQuery<{ me: { wines: { edges: { node: { id: string } }[] } } }>({
        query: LIST,
        variables: { list },
      })
      ?.me.wines.edges.map((edge) => edge.node.id);

  it('keeps each list apart, and adds the next page of a list after the first', () => {
    const cache = createApolloCache();
    cache.writeQuery(page('FAVOURITE', ['1', '2']));
    cache.writeQuery(page('TRIED', ['9']));
    cache.writeQuery(page('FAVOURITE', ['3'], '2'));

    expect(idsOn(cache, 'FAVOURITE')).toEqual(['1', '2', '3']);
    expect(idsOn(cache, 'TRIED')).toEqual(['9']);
  });
});

describe('createSessionLink', () => {
  const ME = gql`
    query Me {
      me {
        id
        username
      }
    }
  `;
  const SAVE = gql`
    mutation Save($id: ID!) {
      save(id: $id)
    }
  `;
  const USER = { __typename: 'User', id: '1', username: 'kari' };

  /** A client whose server answers `me` with the user first, and null after that. */
  function setup(saveResult: MockLink.MockedResponse['result']) {
    const meAnswer = (me: typeof USER | null): MockLink.MockedResponse => ({
      request: { query: ME },
      result: { data: { me } },
    });
    // Counts the `me` requests when they are sent, not when the mock answers.
    const meRequests = vi.fn();
    const counter = new ApolloLink((operation, forward) => {
      if (operation.operationName === 'Me') meRequests();
      return forward(operation);
    });
    const server = new MockLink([
      meAnswer(USER),
      { request: { query: SAVE, variables: { id: '1' } }, result: saveResult },
      meAnswer(null),
    ]);
    const client = new ApolloClient({
      link: ApolloLink.from([createSessionLink(), counter, server]),
      cache: createApolloCache(),
    });
    // An active `me` query, like the one in AuthProvider.
    const seen: unknown[] = [];
    const subscription = client.watchQuery({ query: ME }).subscribe(({ data }) => seen.push(data));
    return { client, meRequests, seen, stop: () => subscription.unsubscribe() };
  }

  it('fetches `me` again when the API says the session has ended', async () => {
    const { client, meRequests, seen, stop } = setup({
      errors: [{ message: 'You must be logged in.', extensions: { code: 'UNAUTHENTICATED' } }],
    });
    await vi.waitFor(() => expect(seen.at(-1)).toEqual({ me: USER }));

    await expect(client.mutate({ mutation: SAVE, variables: { id: '1' } })).rejects.toThrow(
      'You must be logged in.',
    );

    await vi.waitFor(() => expect(seen.at(-1)).toEqual({ me: null }));
    expect(meRequests).toHaveBeenCalledTimes(2);
    stop();
  });

  it('leaves `me` alone after other errors', async () => {
    const { client, meRequests, seen, stop } = setup({
      errors: [{ message: 'Wine not found.', extensions: { code: 'BAD_USER_INPUT' } }],
    });
    await vi.waitFor(() => expect(seen.at(-1)).toEqual({ me: USER }));

    await expect(client.mutate({ mutation: SAVE, variables: { id: '1' } })).rejects.toThrow(
      'Wine not found.',
    );

    // A refetch would be sent while the error passes through the link, before the mutation
    // rejects. One more turn of the event loop leaves room for it, so its absence means something.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(meRequests).toHaveBeenCalledOnce();
    stop();
  });
});
