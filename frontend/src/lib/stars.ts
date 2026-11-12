// Helpers for ratings in half stars from 0.5 to 5.

export type StarFill = 'full' | 'half' | 'empty';

/** How much of star number `star` (1–5) is filled for a rating. */
export function starFill(star: number, rating: number | null): StarFill {
  if (rating === null || rating < star - 0.5) return 'empty';
  return rating >= star ? 'full' : 'half';
}

/** «3,5» or «4»: one decimal only when needed. */
export function formatStars(rating: number): string {
  return new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 1 }).format(rating);
}

export interface StarRow {
  stars: number;
  count: number;
}

/**
 * Groups scores into five rows, one per whole star, highest first.
 * A half star counts with the star above it: 3.5 counts as 4, and 0.5 as 1.
 */
export function groupByStars(distribution: { rating: number; count: number }[]): StarRow[] {
  const rows = [5, 4, 3, 2, 1].map((stars) => ({ stars, count: 0 }));
  for (const { rating, count } of distribution) {
    const stars = Math.min(5, Math.max(1, Math.ceil(rating)));
    rows[5 - stars].count += count;
  }
  return rows;
}
