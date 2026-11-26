import { gql } from '@apollo/client';
import type { ApiWine } from '../../../lib/mapWine';
import { WINE_CARD_FIELDS } from './wineCardFields';

/** The same values as the GraphQL enum WineListSort. See docs/api.md. */
export type WineListSort = 'NEWEST' | 'OWN_RATING' | 'COMMUNITY_RATING' | 'NAME';

/**
 * One page of one of the logged-in user's lists, newest first unless `sort` says otherwise. The
 * wine fields are the same as on the wine cards, with `myLists`, so the buttons on the cards
 * know their state.
 */
export const MY_WINE_LIST_QUERY = gql`
  query MyWineList($list: WineList!, $sort: WineListSort, $first: Int, $after: String) {
    me {
      id
      wines(list: $list, sort: $sort, first: $first, after: $after) {
        totalCount
        edges {
          cursor
          node {
            ...WineCardFields
          }
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  }
  ${WINE_CARD_FIELDS}
`;

export interface MyWineListData {
  /** null when the session has ended. */
  me: {
    id: string;
    wines: {
      totalCount: number;
      edges: { cursor: string; node: ApiWine }[];
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
    };
  } | null;
}
