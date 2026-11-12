import styles from './Stars.module.css';

const STAR_PATH =
  'M12 2.5l2.94 5.96 6.56.95-4.75 4.63 1.12 6.54L12 17.5l-5.87 3.08 1.12-6.54L2.5 9.41l6.56-.95z';

/** One star. Hidden from screen readers, so the text next to it is what they read. */
export function StarIcon({ filled, size = 20 }: { filled: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={filled ? styles.filled : styles.empty}
      aria-hidden="true"
      focusable="false"
    >
      <path d={STAR_PATH} />
    </svg>
  );
}

interface StarsProps {
  /** 1–5. Rounded to whole stars. */
  value: number;
  size?: number;
}

/** A rating as five stars, with the text «4 av 5 stjerner» for screen readers. */
export function Stars({ value, size = 20 }: StarsProps) {
  const filled = Math.min(5, Math.max(0, Math.round(value)));
  return (
    <span className={styles.stars}>
      <span className={styles.icons} aria-hidden="true">
        {[1, 2, 3, 4, 5].map((star) => (
          <StarIcon key={star} filled={star <= filled} size={size} />
        ))}
      </span>
      <span className="sr-only">{filled} av 5 stjerner</span>
    </span>
  );
}
