import { gql } from '@apollo/client';

/*
 * The whole landing page is fetched in ONE query with only the fields it shows:
 * one round trip and as little data as possible.
 */
export const LANDING_QUERY = gql`
  query Landing($topRated: Int = 6) {
    topRated: wines(sort: TOP_RATED, first: $topRated) {
      totalCount
      edges {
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
    }
    filterOptions {
      types {
        value
        count
      }
      countries {
        value
      }
    }
    recentReviews(first: 5) {
      id
      rating
      comment
      author
      createdAt
      wine {
        id
        name
        type
      }
    }
  }
`;
