import { gql } from '@apollo/client';
import type { ApiWine } from '../../../lib/mapWine';
import { WINE_CARD_FIELDS } from '../../lists/api/wineCardFields';
import { MY_REVIEW_FIELDS, type ApiReviewConnection } from './myReviewsQuery';

/** How many wines «Min side» shows from each list. «Se alle» leads to the rest. */
export const PREVIEW_SIZE = 4;

/**
 * Everything «Min side» shows, in one request: the user, the top 4, the newest wines on each
 * list and the newest reviews. The lists are stored in the cache by name (User.wines in lib/apollo.ts), so they are the
 * same ones the list pages show, and a button on a card updates both.
 */
export const MY_PROFILE_QUERY = gql`
  query MyProfile($preview: Int!) {
    me {
      id
      username
      createdAt
      topFavourites {
        ...WineCardFields
      }
      favourites: wines(list: FAVOURITE, first: $preview) {
        ...ListPreview
      }
      wantToTry: wines(list: WANT_TO_TRY, first: $preview) {
        ...ListPreview
      }
      tried: wines(list: TRIED, first: $preview) {
        ...ListPreview
      }
      # order is written out, so the cache keeps these with the reviews page's «Nyeste først».
      reviews(first: $preview, order: NEWEST) {
        totalCount
        edges {
          cursor
          node {
            ...MyReviewFields
          }
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  }

  fragment ListPreview on WineConnection {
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
  ${WINE_CARD_FIELDS}
  ${MY_REVIEW_FIELDS}
`;

export interface ApiListPreview {
  totalCount: number;
  edges: { cursor: string; node: ApiWine }[];
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
}

export interface MyProfileData {
  /** null when the session has ended. */
  me: {
    id: string;
    username: string;
    createdAt: string;
    topFavourites: ApiWine[];
    favourites: ApiListPreview;
    wantToTry: ApiListPreview;
    tried: ApiListPreview;
    reviews: ApiReviewConnection;
  } | null;
}
