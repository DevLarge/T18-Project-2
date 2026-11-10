import gridStyles from './WineList.module.css';
import styles from './Skeleton.module.css';

/** Grey placeholders while data loads. Hidden from screen readers, which get a status text. */
export function Skeleton({ rows, tall = true }: { rows: number; tall?: boolean }) {
  return (
    <div className={gridStyles.grid} aria-hidden="true" data-testid="skeleton">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={`${styles.skeleton} ${tall ? styles.tall : ''}`} />
      ))}
    </div>
  );
}
