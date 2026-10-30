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
  /** Dommer gitt av studenter på Kork & Krone. */
  students: RatingSummary;
}

export interface ReviewPreview {
  id: string;
  /** Terningkast 1–5 (samme skala som X-Wines, så snittene kan sammenlignes). */
  rating: number;
  comment: string | null;
  /** Visningsnavn, f.eks. «Student #4821». Ingen personopplysninger. */
  author: string;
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
  communityRatingCount: number;
  studentReviewCount: number;
}

/** Svaret fra `landing`-spørringen (én spørring for hele forsiden). */
export interface LandingData {
  stats: LandingStats;
  categories: CategoryCount[];
  topRated: WineSummary[];
  recentReviews: ReviewPreview[];
}
