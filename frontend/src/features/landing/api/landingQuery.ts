/*
 * GraphQL-spørringen forsiden skal bruke når backend er klar.
 * Hele forsiden hentes i ÉN spørring med bare feltene som vises
 * (bærekraftsargument: én rundtur, minimalt med data).
 *
 * Ved wiring: bytt til `import { gql } from '@apollo/client'` og
 * `export const LANDING_QUERY = gql\`...\``, eller flytt til en
 * .graphql-fil som codegen plukker opp.
 */
export const LANDING_QUERY = /* GraphQL */ `
  query Landing($topRated: Int = 6, $recentReviews: Int = 5) {
    landing {
      stats {
        wineCount
        communityRatingCount
        studentReviewCount
      }
      categories {
        type
        count
      }
      topRated(first: $topRated, minReviews: 3) {
        id
        name
        winery
        country
        type
        grapes
        community {
          average
          count
        }
        students {
          average
          count
        }
      }
      recentReviews(first: $recentReviews) {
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
  }
`;
