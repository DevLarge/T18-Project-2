import { Bottle } from '../../../components/ui/Bottle';
import styles from './HowItWorks.module.css';

/*
 * Small decorative drawings for «Slik fungerer Kork & Krone». They are hidden from screen
 * readers, because each step also has a title and a text. Colours come from CSS, so they
 * follow light and dark mode.
 */

const STAR = 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z';

/** Step 1: a glass of red wine and a magnifying glass. */
export function SearchArt() {
  return (
    <svg width="130" height="110" viewBox="0 0 130 110" fill="none" aria-hidden="true">
      <path
        d="M38 14h40c2 22-4 40-20 42-16-2-22-20-20-42z"
        className={styles.paper}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M40 30h36c-1 14-7 23-18 24-11-1-17-10-18-24z" className={styles.wine} />
      <path d="M58 56v28M44 86h28" className={styles.ink} strokeWidth="3" strokeLinecap="round" />
      <circle cx="90" cy="64" r="17" className={styles.lens} strokeWidth="5" />
      <path d="M102 77l14 14" className={styles.emphasis} strokeWidth="7" strokeLinecap="round" />
      <path
        d="M83 57a9 9 0 0 1 9-3"
        className={styles.ink}
        strokeOpacity="0.5"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M20 22l3 3M24 18v4M16 30l4-1"
        className={styles.sparkle}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Step 2: three bottles next to a notepad with a bar chart. */
export function CompareArt() {
  return (
    <svg width="140" height="110" viewBox="0 0 140 110" fill="none" aria-hidden="true">
      <g transform="translate(14 20) rotate(-8)">
        <Bottle type="WHITE" size={70} />
      </g>
      <g transform="translate(38 8)">
        <Bottle type="RED" size={84} />
      </g>
      <g transform="translate(66 22) rotate(8)">
        <Bottle type="ROSE" size={66} />
      </g>
      <g transform="rotate(6 106 71)">
        <rect
          x="84"
          y="44"
          width="44"
          height="54"
          rx="5"
          className={styles.paper}
          strokeWidth="3"
        />
        <path d="M92 50h26" className={styles.muted} strokeWidth="2.5" strokeLinecap="round" />
        <rect x="92" y="74" width="7" height="16" rx="1.5" className={styles.barLow} />
        <rect x="102.5" y="64" width="7" height="26" rx="1.5" className={styles.wine} />
        <rect x="113" y="56" width="7" height="34" rx="1.5" className={styles.barHigh} />
      </g>
    </svg>
  );
}

/** Step 3: a rating of 4.5 out of 5 stars. */
export function RateArt() {
  const tops = [34, 28, 26, 28, 34];
  return (
    <svg width="150" height="110" viewBox="0 0 150 110" fill="none" aria-hidden="true">
      <defs>
        <clipPath id="how-half-star">
          <rect width="12" height="24" />
        </clipPath>
      </defs>
      {tops.map((y, i) => (
        <svg key={i} x={8 + i * 27} y={y} width="26" height="26" viewBox="0 0 24 24">
          {i < 4 ? (
            <path d={STAR} className={styles.star} />
          ) : (
            <>
              <path d={STAR} className={styles.starOutline} strokeWidth="1.6" />
              <path d={STAR} className={styles.star} clipPath="url(#how-half-star)" />
            </>
          )}
        </svg>
      ))}
      <text x="75" y="88" textAnchor="middle" className={styles.score}>
        4,5
      </text>
      <path
        d="M98 74c6 2 12 0 16-6M20 16l3 4M14 22l4 1M130 14l-3 4M137 21l-4 1"
        className={styles.sparkle}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
