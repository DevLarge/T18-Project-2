import { formatCount } from '../../../lib/format';
import type { LandingStats } from '../../../lib/types';
import styles from './StatsBar.module.css';

/** Key figures that show the size of the data and of the user contributions. */
export function StatsBar({ stats }: { stats: LandingStats }) {
  const items = [
    { value: formatCount(stats.wineCount), label: 'viner å utforske' },
    { value: formatCount(stats.countryCount), label: 'land representert' },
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
