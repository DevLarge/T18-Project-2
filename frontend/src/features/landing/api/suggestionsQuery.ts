import { gql } from '@apollo/client';

/** A few wines for the search suggestions, with only the fields the list shows. */
export const SUGGESTIONS_QUERY = gql`
  query WineSuggestions($search: String!, $first: Int!) {
    wines(search: $search, first: $first, sort: TOP_RATED) {
      totalCount
      edges {
        node {
          id
          name
          type
          wineryName
          country
          countryCode
        }
      }
    }
  }
`;
