import { formatCompact, formatCount } from '../../../lib/format';
import type { LandingStats } from '../../../lib/types';
import styles from './StatsBar.module.css';

/** Nøkkeltall som viser omfanget av data og brukerbidrag. */
export function StatsBar({ stats }: { stats: LandingStats }) {
  const items = [
    { value: formatCount(stats.wineCount), label: 'viner å utforske' },
    { value: formatCompact(stats.communityRatingCount), label: 'vurderinger fra fellesskapet' },
    { value: formatCount(stats.studentReviewCount), label: 'dommer fra studenter' },
  ];
  return (
    <div className="container">
      <dl className={styles.bar}>
        {items.map((item) => (
          <div key={item.label} className={styles.item}>
            <dt className={styles.label}>{item.label}</dt>
            <dd className={styles.value}>{item.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
