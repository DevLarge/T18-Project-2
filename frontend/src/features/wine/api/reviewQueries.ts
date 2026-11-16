import { gql } from '@apollo/client';

/** A student review as the API returns it. */
export interface ApiReview {
  id: string;
  rating: number;
  comment: string | null;
  /** The author's username, or null for anonymous reviews written before login. */
  author: string | null;
  updatedAt: string;
}

/** How many gave one score (0.5–5), from X-Wines and students together. */
export interface RatingCount {
  rating: number;
  count: number;
}

export interface WineReviewsData {
  wine: {
    id: string;
    studentRating: { average: number | null; count: number };
    ratingDistribution: RatingCount[];
    reviews: ApiReview[];
  } | null;
  /** The logged-in user's review. Always null when logged out. */
  myReview: Pick<ApiReview, 'id' | 'rating' | 'comment'> | null;
}

/**
 * The reviews part of the wine page, and the user's own review, in one request.
 * The API finds the user from the session cookie, so no user ID is sent.
 */
export const WINE_REVIEWS_QUERY = gql`
  query WineReviews($id: ID!) {
    wine(id: $id) {
      id
      studentRating {
        average
        count
      }
      ratingDistribution {
        rating
        count
      }
      reviews(first: 10) {
        id
        rating
        comment
        author
        updatedAt
      }
    }
    myReview(wineId: $id) {
      id
      rating
      comment
    }
  }
`;

export const SAVE_REVIEW_MUTATION = gql`
  mutation SaveReview($input: ReviewInput!) {
    saveReview(input: $input) {
      id
      rating
      comment
    }
  }
`;

export const DELETE_REVIEW_MUTATION = gql`
  mutation DeleteReview($wineId: ID!) {
    deleteReview(wineId: $wineId)
  }
`;
