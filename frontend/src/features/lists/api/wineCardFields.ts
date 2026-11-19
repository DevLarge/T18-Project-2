import { gql } from '@apollo/client';

/**
 * The fields a wine card shows, with `myLists` for its buttons. Used by every query for the
 * user's lists, so a wine looks the same on «Min side» and on the list pages.
 */
export const WINE_CARD_FIELDS = gql`
  fragment WineCardFields on Wine {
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
`;
