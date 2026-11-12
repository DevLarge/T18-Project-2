import { useId } from 'react';
import styles from './Stars.module.css';

const STAR_PATH =
  'M12 2.5l2.94 5.96 6.56.95-4.75 4.63 1.12 6.54L12 17.5l-5.87 3.08 1.12-6.54L2.5 9.41l6.56-.95z';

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

/** One star. Hidden from screen readers, so the text next to it is what they read. */
export function StarIcon({ fill, size = 20 }: { fill: StarFill; size?: number }) {
  // The id must be unique on the page and valid in url(#...), so special characters are removed.
  const clipId = `half-star-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={styles.star}
      aria-hidden="true"
      focusable="false"
    >
      {fill === 'half' && (
        <defs>
          <clipPath id={clipId}>
            <rect x="0" y="0" width="12" height="24" />
          </clipPath>
        </defs>
      )}
      <path d={STAR_PATH} className={styles.outline} />
      {fill !== 'empty' && (
        <path
          d={STAR_PATH}
          className={styles.fill}
          clipPath={fill === 'half' ? `url(#${clipId})` : undefined}
        />
      )}
    </svg>
  );
}

interface StarsProps {
  /** 0.5–5. Rounded to the nearest half star. */
  value: number;
  size?: number;
}

/** A rating as five stars, with the text «3,5 av 5 stjerner» for screen readers. */
export function Stars({ value, size = 20 }: StarsProps) {
  const rounded = Math.min(5, Math.max(0, Math.round(value * 2) / 2));
  return (
    <span className={styles.stars}>
      <span className={styles.icons} aria-hidden="true">
        {[1, 2, 3, 4, 5].map((star) => (
          <StarIcon key={star} fill={starFill(star, rounded)} size={size} />
        ))}
      </span>
      <span className="sr-only">{formatStars(rounded)} av 5 stjerner</span>
    </span>
  );
}