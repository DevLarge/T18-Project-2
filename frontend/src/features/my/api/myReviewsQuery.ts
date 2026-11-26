import { gql } from '@apollo/client';

/** How many reviews the reviews page loads at a time. */
export const REVIEWS_PAGE_SIZE = 10;

/** By when each review was given. An edit does not move a review. */
export type ReviewOrder = 'NEWEST' | 'OLDEST';

/** The fields a review on «Min side» and the reviews page shows. */
export const MY_REVIEW_FIELDS = gql`
  fragment MyReviewFields on Review {
    id
    rating
    comment
    createdAt
    updatedAt
    wine {
      id
      name
      type
    }
  }
`;

/**
 * The logged-in user's reviews, one page at a time, newest or oldest first. With `search`, only
 * those with every word in the wine's name or the comment (see docs/api.md).
 */
export const MY_REVIEWS_QUERY = gql`
  query MyReviews($first: Int, $after: String, $order: ReviewOrder!, $search: String) {
    me {
      id
      reviews(first: $first, after: $after, order: $order, search: $search) {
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
  ${MY_REVIEW_FIELDS}
`;

export interface MyReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
  wine: { id: string; name: string; type: string };
}

export interface ApiReviewConnection {
  totalCount: number;
  edges: { cursor: string; node: MyReview }[];
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
}

export interface MyReviewsData {
  /** null when the session has ended. */
  me: { id: string; reviews: ApiReviewConnection } | null;
}
