import { gql } from '@apollo/client';
import type { ApiWine } from '../../../lib/mapWine';

/**
 * One page of one of the logged-in user's lists, newest first. The wine fields are the same as
 * on the wine cards, with `myLists`, so the buttons on the cards know their state.
 */
export const MY_WINE_LIST_QUERY = gql`
  query MyWineList($list: WineList!, $first: Int, $after: String) {
    me {
      id
      wines(list: $list, first: $first, after: $after) {
        totalCount
        edges {
          cursor
          node {
            id
            name
            type
            grapes
            country
            countryCode
            wineryName
            communityRating
            communityRatingCount
            myLists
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
