import { gql } from '@apollo/client';

export const WINE_QUERY = gql`
  query Wine($id: ID!) {
    wine(id: $id) {
      id
      name
      type
      grapes
      country
      countryCode
      regionName
      wineryName
      website
      elaborate
      harmonize
      abv
      body
      acidity
      vintages
      communityRating
      communityRatingCount
      myLists
    }
  }
`;
