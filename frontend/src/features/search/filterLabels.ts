import { formatRating } from '../../lib/format';
import type { AlcoholLevel } from '../../lib/searchParams';

export const ALCOHOL_LABELS: Record<AlcoholLevel, string> = {
  low: 'Under 12 %',
  medium: '12–14 %',
  high: 'Over 14 %',
};

export const ratingLabel = (rating: number) => `Minst ${formatRating(rating)} av 5`;
