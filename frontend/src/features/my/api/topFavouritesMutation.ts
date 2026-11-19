import { gql } from '@apollo/client';
import { WINE_CARD_FIELDS } from '../../lists/api/wineCardFields';

/**
 * Replaces the whole top 4 with these wines, in this order. Returns the user, so the top 4 on
 * «Min side» updates from the answer without a new request.
 */
export const SET_TOP_FAVOURITES_MUTATION = gql`
  mutation SetTopFavourites($wineIds: [ID!]!) {
    setTopFavourites(wineIds: $wineIds) {
      id
      topFavourites {
        ...WineCardFields
      }
    }
  }
  ${WINE_CARD_FIELDS}
`;
