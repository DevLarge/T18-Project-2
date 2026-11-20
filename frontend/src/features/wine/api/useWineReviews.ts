import type { ApolloCache } from '@apollo/client';
import { useMutation, useQuery } from '@apollo/client/react';
import { useAuth } from '../../auth/useAuth';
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

/** How a save or delete went. A failure keeps the error, so the form can say why. */
export type ReviewChange = { ok: true } | { ok: false; error: unknown };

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
  save: (draft: ReviewDraft) => Promise<ReviewChange>;
  remove: () => Promise<ReviewChange>;
  saving: boolean;
}

/** The student reviews of one wine, and functions to save or delete the user's own review. */
export function useWineReviews(wineId: string): WineReviewsResult {
  const { user } = useAuth();
  const { data, loading, error, refetch } = useQuery<WineReviewsData>(WINE_REVIEWS_QUERY, {
    variables: { id: wineId },
  });

  // After a change: fetch this wine's reviews again, and remove «Nylig dømt» from the cache,
  // so the landing page asks for the new list the next time it is shown.
  const afterChange = {
    refetchQueries: ['WineReviews', 'Wine'],
    awaitRefetchQueries: true,
  };

  // Also the user's own reviews on «Min side», and the lists: a saved review puts the wine on
  // «Har prøvd» and takes it off «Vil prøve». They are fetched again the next time they are shown.
  function forgetChangedLists(cache: ApolloCache) {
    cache.evict({ fieldName: 'recentReviews' });
    const me = user && cache.identify({ __typename: 'User', id: user.id });
    if (me) {
      cache.evict({ id: me, fieldName: 'reviews' });
      cache.evict({ id: me, fieldName: 'wines' });
    }
  }

  const [saveReview, saveState] = useMutation(SAVE_REVIEW_MUTATION, {
    ...afterChange,
    update: forgetChangedLists,
  });

  const [deleteReview, deleteState] = useMutation(DELETE_REVIEW_MUTATION, {
    ...afterChange,
    update: forgetChangedLists,
  });

  async function save({ rating, comment }: ReviewDraft): Promise<ReviewChange> {
    try {
      await saveReview({
        variables: { input: { wineId, rating, comment: comment.trim() || null } },
      });
      return { ok: true };
    } catch (error) {
      return { ok: false, error }; // The form shows its own message in Norwegian.
    }
  }

  async function remove(): Promise<ReviewChange> {
    try {
      await deleteReview({ variables: { wineId } });
      return { ok: true };
    } catch (error) {
      return { ok: false, error };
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
