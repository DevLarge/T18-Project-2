import { gql } from '@apollo/client';

/** One page of wines. Search, filtering and sorting run in the database. */
export const SEARCH_WINES_QUERY = gql`
  query SearchWines(
    $search: String
    $filter: WineFilter
    $sort: WineSort
    $first: Int
    $after: String
  ) {
    wines(search: $search, filter: $filter, sort: $sort, first: $first, after: $after) {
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
`;
