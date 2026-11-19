import { describe, expect, it } from 'vitest';
import { gql } from '@apollo/client';
import { createApolloCache } from '../../../lib/apollo';
import type { WineListName } from '../../../lib/wineLists';
import { updateListPages } from './listCache';

const LIST = gql`
  query List($list: WineList!) {
    me {
      id
      wines(list: $list) {
        totalCount
        edges {
          cursor
          node {
            id
          }
        }
      }
    }
  }
`;

const TOP = gql`
  query Top {
    me {
      id
      topFavourites {
        id
      }
    }
  }
`;

const wineRef = (id: string) => ({ __typename: 'Wine', id });

/** A cache with the user's lists as the API last sent them. */
function cacheWith(lists: Partial<Record<WineListName, string[]>>, top: string[] = []) {
  const cache = createApolloCache();
  for (const [list, ids] of Object.entries(lists)) {
    cache.writeQuery({
      query: LIST,
      variables: { list },
      data: {
        me: {
          __typename: 'User',
          id: '1',
          wines: {
            __typename: 'WineConnection',
            totalCount: ids.length,
            edges: ids.map((id) => ({ __typename: 'WineEdge', cursor: id, node: wineRef(id) })),
          },
        },
      },
    });
  }
  cache.writeQuery({
    query: TOP,
    data: { me: { __typename: 'User', id: '1', topFavourites: top.map(wineRef) } },
  });
  return cache;
}

type ListData = { me: { wines: { totalCount: number; edges: { node: { id: string } }[] } } };

/** The ids on a cached list and its count, or null when the list is no longer in the cache. */
function read(cache: ReturnType<typeof createApolloCache>, list: WineListName) {
  const data = cache.readQuery<ListData>({ query: LIST, variables: { list } });
  if (!data) return null;
  return {
    ids: data.me.wines.edges.map((edge) => edge.node.id),
    totalCount: data.me.wines.totalCount,
  };
}

const topOf = (cache: ReturnType<typeof createApolloCache>) =>
  cache
    .readQuery<{ me: { topFavourites: { id: string }[] } }>({ query: TOP })
    ?.me.topFavourites.map((wine) => wine.id);

describe('updateListPages', () => {
  it('takes the wine out of the lists it left, and counts one less', () => {
    const cache = cacheWith({ WANT_TO_TRY: ['7', '8'], FAVOURITE: ['7'] });

    updateListPages(cache, {
      userId: '1',
      wineId: '7',
      before: ['FAVOURITE', 'WANT_TO_TRY'],
      after: ['FAVOURITE', 'TRIED'],
    });

    expect(read(cache, 'WANT_TO_TRY')).toEqual({ ids: ['8'], totalCount: 1 });
    expect(read(cache, 'FAVOURITE')).toEqual({ ids: ['7'], totalCount: 1 });
  });

  it('removes a list the wine joined, so it is fetched again with the wine at the top', () => {
    const cache = cacheWith({ TRIED: ['8'], FAVOURITE: ['8'] });

    updateListPages(cache, { userId: '1', wineId: '7', before: [], after: ['TRIED'] });

    expect(read(cache, 'TRIED')).toBeNull();
    expect(read(cache, 'FAVOURITE')).toEqual({ ids: ['8'], totalCount: 1 });
  });

  it('takes a wine out of the top 4 when it is no longer a favourite, and keeps the order', () => {
    const cache = cacheWith({ FAVOURITE: ['7', '8', '9'] }, ['9', '7', '8']);

    updateListPages(cache, { userId: '1', wineId: '7', before: ['FAVOURITE'], after: [] });

    expect(topOf(cache)).toEqual(['9', '8']);
    expect(read(cache, 'FAVOURITE')).toEqual({ ids: ['8', '9'], totalCount: 2 });
  });

  it('changes nothing when the lists are the same', () => {
    const cache = cacheWith({ FAVOURITE: ['7'] }, ['7']);

    updateListPages(cache, {
      userId: '1',
      wineId: '7',
      before: ['FAVOURITE'],
      after: ['FAVOURITE'],
    });

    expect(read(cache, 'FAVOURITE')).toEqual({ ids: ['7'], totalCount: 1 });
    expect(topOf(cache)).toEqual(['7']);
  });
});
