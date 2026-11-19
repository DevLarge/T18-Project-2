import { useQuery } from '@apollo/client/react';
import { toWineSummary, type ApiWine } from '../../../lib/mapWine';
import type { WineSummary } from '../../../lib/types';
import type { WineListName } from '../../../lib/wineLists';
import type { MyReview } from './myReviewsQuery';
import {
  MY_PROFILE_QUERY,
  PREVIEW_SIZE,
  type ApiListPreview,
  type MyProfileData,
} from './myProfileQuery';

export interface ListPreview {
  /** The newest wines, at most PREVIEW_SIZE. */
  wines: WineSummary[];
  totalCount: number;
}

export interface MyProfile {
  username: string;
  createdAt: string;
  topFavourites: WineSummary[];
  lists: Record<WineListName, ListPreview>;
  /** The newest reviews, at most PREVIEW_SIZE, and how many the user has in all. */
  reviews: { reviews: MyReview[]; totalCount: number };
}

export interface MyProfileResult {
  profile: MyProfile | null;
  /** The first load. A later fetch keeps the profile on the page. */
  loading: boolean;
  error: Error | undefined;
  refetch: () => void;
}

const toSummaries = (wines: ApiWine[]) =>
  wines.map(toWineSummary).filter((wine): wine is WineSummary => wine !== null);

/** The list pages share these lists in the cache, so a list can hold more than the preview. */
const toPreview = (connection: ApiListPreview): ListPreview => ({
  wines: toSummaries(connection.edges.map((edge) => edge.node)).slice(0, PREVIEW_SIZE),
  totalCount: connection.totalCount,
});

/** Everything «Min side» shows, in one request. */
export function useMyProfile(): MyProfileResult {
  const { data, previousData, loading, error, refetch } = useQuery<MyProfileData>(
    MY_PROFILE_QUERY,
    { variables: { preview: PREVIEW_SIZE } },
  );
  // A list the user adds a wine to is fetched again (see updateListPages). Until the answer
  // comes, the page keeps showing what it had, instead of flashing back to «Laster …».
  const me = (data ?? previousData)?.me ?? null;

  return {
    profile: me && {
      username: me.username,
      createdAt: me.createdAt,
      topFavourites: toSummaries(me.topFavourites),
      lists: {
        FAVOURITE: toPreview(me.favourites),
        WANT_TO_TRY: toPreview(me.wantToTry),
        TRIED: toPreview(me.tried),
      },
      reviews: {
        reviews: me.reviews.edges.map((edge) => edge.node).slice(0, PREVIEW_SIZE),
        totalCount: me.reviews.totalCount,
      },
    },
    loading: loading && !me,
    error,
    refetch: () => void refetch().catch(() => undefined),
  };
}
