/*
 * Domain types for the frontend. The data hooks map the GraphQL responses to these types,
 * so the components do not depend on the shape of the API.
 */

export type WineType = 'RED' | 'WHITE' | 'ROSE' | 'SPARKLING' | 'DESSERT' | 'FORTIFIED';

export interface RatingSummary {
  /** Average out of 5. `null` when there are no ratings. */
  average: number | null;
  count: number;
}

export interface WineSummary {
  id: string;
  name: string;
  winery: string;
  country: string;
  type: WineType;
  grapes: string[];
  /** Ratings from the X-Wines community, and from students. */
  community: RatingSummary;
  /** Student reviews only. `null` on cards, which show the shared average in `community`. */
  students: RatingSummary | null;
}

/** Everything the detail page shows. Text is translated, and missing values are `null`. */
export interface WineDetails extends WineSummary {
  region: string | null;
  abv: number | null;
  body: string | null;
  acidity: string | null;
  style: string | null;
  /** `value` is what the API filters on, `label` is what the user reads. */
  foods: { value: string; label: string }[];
  /** «2005–2020». */
  vintages: string | null;
  website: string | null;
}

export interface ReviewPreview {
  id: string;
  /** 0.5 to 5 stars, on the same scale as X-Wines, so the averages can be compared. */
  rating: number;
  comment: string | null;
  /** The author's username, or null for anonymous reviews written before login. */
  author: string | null;
  /** ISO 8601 timestamp. */
  createdAt: string;
  wine: Pick<WineSummary, 'id' | 'name' | 'type'>;
}

export interface CategoryCount {
  type: WineType;
  count: number;
}

export interface LandingStats {
  wineCount: number;
  countryCount: number;
}

/** The data the landing page shows (see `toLandingData`). */
export interface LandingData {
  stats: LandingStats;
  categories: CategoryCount[];
  topRated: WineSummary[];
  recentReviews: ReviewPreview[];
}
