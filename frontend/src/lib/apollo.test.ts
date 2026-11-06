import { describe, expect, it } from 'vitest';
import { gql } from '@apollo/client';
import { createApolloCache, mergeWineConnection, type WineConnection } from './apollo';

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
