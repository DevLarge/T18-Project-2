import type { WineType } from '../../lib/types';
import { wineTypeToken } from '../../lib/wineTypes';
import styles from './Bottle.module.css';

interface BottleProps {
  type: WineType;
  /** Height in px. The width scales with it. */
  size?: number;
  className?: string;
}

/**
 * One reusable SVG bottle, coloured by wine type, instead of product photos
 * (sustainability: about 1 kB instead of one image per wine). Purely decorative,
 * so it is hidden from screen readers; the wine type is always shown as text too.
 */
export function Bottle({ type, size = 120, className }: BottleProps) {
  const token = wineTypeToken(type);
  const isSparkling = type === 'SPARKLING';
  return (
    <svg
      className={[styles.bottle, className].filter(Boolean).join(' ')}
      style={{ ['--bottle-fill' as string]: `var(--type-${token}-fill)` }}
      width={size * 0.36}
      height={size}
      viewBox="0 0 36 100"
      aria-hidden="true"
      focusable="false"
    >
      {/* Kork eller folie */}
      <rect
        x="14"
        y="2"
        width="8"
        height="12"
        rx="1.5"
        className={isSparkling ? styles.foil : styles.cork}
      />
      {/* Neck and body */}
      <path
        className={styles.glass}
        d="M14 13h8v14c0 4 10 8 10 18v48a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V45c0-10 10-14 10-18z"
      />
      {/* Etikett */}
      <rect x="8" y="56" width="20" height="24" rx="2" className={styles.label} />
      <path d="M12 64h12M12 69h12M14 74h8" className={styles.labelLines} />
      {/* Glans */}
      <path d="M8 48v36" className={styles.shine} />
    </svg>
  );
}
