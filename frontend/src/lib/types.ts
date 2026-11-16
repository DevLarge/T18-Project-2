/*
 * Domenetyper for frontend.
 * Speiler GraphQL-skjemaet fra planen (Wine, RatingSummary, Review).
 * Når graphql-codegen er på plass, erstattes disse med genererte typer
 * fra src/graphql – behold navnene så komponentene ikke må endres.
 */

export type WineType = 'RED' | 'WHITE' | 'ROSE' | 'SPARKLING' | 'DESSERT' | 'FORTIFIED';

export interface RatingSummary {
  /** Snitt på skala 1–5. `null` når det ikke finnes vurderinger. */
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
  /** Vurderinger fra X-Wines-fellesskapet. */
  community: RatingSummary;
  /** Dommer gitt av studenter på Kork & Krone. `null` til API-et støtter dommer. */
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
  /** Stjerner 1–5 (samme skala som X-Wines, så snittene kan sammenlignes). */
  rating: number;
  comment: string | null;
  /** The author's username, or null for anonymous reviews written before login. */
  author: string | null;
  /** ISO 8601-tidspunkt. */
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

/** Dataene forsiden viser (se `toLandingData`). */
export interface LandingData {
  stats: LandingStats;
  categories: CategoryCount[];
  topRated: WineSummary[];
  recentReviews: ReviewPreview[];
}
