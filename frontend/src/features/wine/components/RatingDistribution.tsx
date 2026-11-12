import { pluralize } from '../../../lib/format';
import type { RatingCount } from '../api/reviewQueries';
import styles from './RatingDistribution.module.css';

export interface StarRow {
  stars: number;
  count: number;
}

/**
 * Groups the scores into five rows, one per whole star, highest first.
 * A half star counts with the star above it: 3.5 counts as 4, and 0.5 as 1.
 */
export function groupByStars(distribution: RatingCount[]): StarRow[] {
  const rows = [5, 4, 3, 2, 1].map((stars) => ({ stars, count: 0 }));
  for (const { rating, count } of distribution) {
    const stars = Math.min(5, Math.max(1, Math.ceil(rating)));
    rows[5 - stars].count += count;
  }
  return rows;
}

/** How many gave each score, as a list with bars. The bars are only decoration; the numbers are text. */
export function RatingDistribution({ distribution }: { distribution: RatingCount[] }) {
  const rows = groupByStars(distribution);
  const highest = Math.max(...rows.map((row) => row.count));
  if (highest === 0) return null;

  return (
    <div className={styles.distribution}>
      <h3 className={styles.title}>Alle vurderinger</h3>
      <p className={styles.note}>Fra X-Wines og studenter. Halve stjerner telles med stjernen over.</p>
      <ul className={styles.rows}>
        {rows.map(({ stars, count }) => (
          <li key={stars} className={styles.row}>
            <span className={styles.label}>{pluralize(stars, 'stjerne', 'stjerner')}</span>
            <span className={styles.bar} aria-hidden="true">
              <span className={styles.fill} style={{ width: `${(count / highest) * 100}%` }} />
            </span>
            <span className={styles.count}>
              {count}
              <span className="sr-only"> {count === 1 ? 'vurdering' : 'vurderinger'}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}