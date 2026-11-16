import { toWineSummary, toWineType, type ApiWine } from '../../../lib/mapWine';
import type { CategoryCount, LandingData, ReviewPreview, WineSummary } from '../../../lib/types';

/** A review in «Nylig dømt», as the API returns it. */
export interface ApiRecentReview {
  id: string;
  rating: number;
  comment: string | null;
  /** Null for anonymous reviews written before login. */
  author: string | null;
  createdAt: string;
  wine: { id: string; name: string; type: string };
}

/** The response from LANDING_QUERY. */
export interface LandingQueryData {
  topRated: {
    totalCount: number;
    edges: { node: ApiWine }[];
  };
  filterOptions: {
    types: { value: string; count: number }[];
    countries: { value: string }[];
  };
  recentReviews: ApiRecentReview[];
}

/** Builds the landing page data from the response of LANDING_QUERY. */
export function toLandingData({
  topRated,
  filterOptions,
  recentReviews,
}: LandingQueryData): LandingData {
  return {
    stats: {
      wineCount: topRated.totalCount,
      countryCount: filterOptions.countries.length,
    },
    categories: filterOptions.types.flatMap(({ value, count }): CategoryCount[] => {
      const type = toWineType(value);
      return type ? [{ type, count }] : [];
    }),
    topRated: topRated.edges
      .map(({ node }) => toWineSummary(node))
      .filter((wine): wine is WineSummary => wine !== null),
    // Reviews of wines with an unknown type are left out, like the wines above.
    recentReviews: recentReviews.flatMap((review): ReviewPreview[] => {
      const type = toWineType(review.wine.type);
      return type ? [{ ...review, wine: { ...review.wine, type } }] : [];
    }),
  };
}
