import { toWineSummary, toWineType, type ApiWine } from '../../../lib/mapWine';
import type { CategoryCount, LandingData, WineSummary } from '../../../lib/types';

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
}

/** Builds the landing page data from the response of LANDING_QUERY. */
export function toLandingData({ topRated, filterOptions }: LandingQueryData): LandingData {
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
    recentReviews: [], // The API has no student reviews yet.
  };
}
