import { useMutation, useQuery } from '@apollo/client/react';
import { useUserId } from '../../../hooks/useUserId';
import type { RatingSummary } from '../../../lib/types';
import {
  DELETE_REVIEW_MUTATION,
  SAVE_REVIEW_MUTATION,
  WINE_REVIEWS_QUERY,
  type ApiReview,
  type RatingCount,
  type WineReviewsData,
} from './reviewQueries';

export interface ReviewDraft {
  rating: number;
  comment: string;
}

export interface WineReviewsResult {
  students: RatingSummary | null;
  reviews: ApiReview[];
  distribution: RatingCount[];
  myReview: WineReviewsData['myReview'];
  /** True once the reviews have been fetched. Stays true while they are fetched again. */
  hasData: boolean;
  loading: boolean;
  error: Error | undefined;
  refetch: () => void;
  /** Returns true when the review was saved. */
  save: (draft: ReviewDraft) => Promise<boolean>;
  /** Returns true when the review was deleted. */
  remove: () => Promise<boolean>;
  saving: boolean;
}

/** The student reviews of one wine, and functions to save or delete the user's own review. */
export function useWineReviews(wineId: string): WineReviewsResult {
  const userId = useUserId();
  const { data, loading, error, refetch } = useQuery<WineReviewsData>(WINE_REVIEWS_QUERY, {
    variables: { id: wineId, userId },
  });

  // After a change: fetch this wine's reviews again, and remove «Nylig dømt» from the cache,
  // so the landing page asks for the new list the next time it is shown.
  const afterChange = {
    refetchQueries: ['WineReviews', 'Wine'],
    awaitRefetchQueries: true,
  };

  const [saveReview, saveState] = useMutation(SAVE_REVIEW_MUTATION, {
    ...afterChange,
    update(cache) {
      cache.evict({ fieldName: 'recentReviews' });
    },
  });

  const [deleteReview, deleteState] = useMutation(DELETE_REVIEW_MUTATION, {
    ...afterChange,
    update(cache) {
      cache.evict({ fieldName: 'recentReviews' });
    },
  });

  async function save({ rating, comment }: ReviewDraft) {
    try {
      await saveReview({
        variables: { input: { wineId, userId, rating, comment: comment.trim() || null } },
      });
      return true;
    } catch {
      return false; // The form shows its own message in Norwegian.
    }
  }

  async function remove() {
    try {
      await deleteReview({ variables: { wineId, userId } });
      return true;
    } catch {
      return false;
    }
  }

  return {
    students: data?.wine?.studentRating ?? null,
    reviews: data?.wine?.reviews ?? [],
    distribution: data?.wine?.ratingDistribution ?? [],
    myReview: data?.myReview ?? null,
    hasData: data !== undefined,
    loading,
    error,
    // A failed retry already shows up in `error`, so the rejected promise needs no handling.
    refetch: () => void refetch().catch(() => undefined),
    save,
    remove,
    saving: saveState.loading || deleteState.loading,
  };
}
