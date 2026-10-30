import styles from './DiceFace.module.css';

/** Prikkposisjoner (3×3-rutenett, 0–8) per terningverdi. */
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
};

interface DiceFaceProps {
  /** 1–5. Verdier utenfor området klemmes. */
  value: number;
  size?: number;
}

/**
 * Terningkast som grafikk + tekst. Grafikken er skjult for skjermlesere;
 * teksten «Terningkast 4» er den tilgjengelige verdien.
 */
export function DiceFace({ value, size = 36 }: DiceFaceProps) {
  const v = Math.min(5, Math.max(1, Math.round(value)));
  return (
    <span className={styles.wrapper}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 30 30"
        className={styles.die}
        aria-hidden="true"
        focusable="false"
      >
        <rect x="1" y="1" width="28" height="28" rx="6" className={styles.face} />
        {PIPS[v].map((pos) => (
          <circle
            key={pos}
            cx={8 + (pos % 3) * 7}
            cy={8 + Math.floor(pos / 3) * 7}
            r="2.6"
            className={styles.pip}
          />
        ))}
      </svg>
      <span className="sr-only">Terningkast {v} av 5</span>
    </span>
  );
}
