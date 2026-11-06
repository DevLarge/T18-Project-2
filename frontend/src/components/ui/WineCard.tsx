import { Link } from 'react-router';
import { useWishlist } from '../../hooks/useWishlist';
import { formatRatingSummary } from '../../lib/format';
import type { WineSummary } from '../../lib/types';
import { WINE_TYPES, wineTypeToken } from '../../lib/wineTypes';
import { Bottle } from './Bottle';
import styles from './WineCard.module.css';

interface WineCardProps {
  wine: WineSummary;
  /** Overskriftsnivå for vinnavnet, slik at kortet passer inn i sidens hierarki. */
  headingLevel?: 'h2' | 'h3' | 'h4';
}

/**
 * Vinkort brukt på forsiden og i søkeresultatet.
 * Hele kortet er klikkbart via en utvidet lenke på navnet (én tabstopp
 * for lenken + én for hjerteknappen), i stedet for en lenke rundt alt.
 */
export function WineCard({ wine, headingLevel: Heading = 'h3' }: WineCardProps) {
  const { isSaved, toggle } = useWishlist(wine.id);
  const typeMeta = WINE_TYPES[wine.type];

  return (
    <article
      className={styles.card}
      style={{ ['--card-bg' as string]: `var(--type-${wineTypeToken(wine.type)}-bg)` }}
    >
      <div className={styles.visual}>
        <Bottle type={wine.type} size={112} />
      </div>

      <div className={styles.body}>
        <p className={styles.meta}>
          {typeMeta.label} · {wine.country}
        </p>
        <Heading className={styles.name}>
          <Link to={`/vin/${wine.id}`} className={styles.link}>
            {wine.name}
          </Link>
        </Heading>
        <p className={styles.winery}>{wine.winery}</p>

        <dl className={styles.ratings}>
          {wine.students && (
            <div className={styles.ratingRow}>
              <dt>Studenter</dt>
              <dd className={styles.student}>
                {formatRatingSummary(wine.students, { singular: 'dom', plural: 'dommer' })}
              </dd>
            </div>
          )}
          <div className={styles.ratingRow}>
            <dt>Fellesskapet</dt>
            <dd>{formatRatingSummary(wine.community)}</dd>
          </div>
        </dl>
      </div>

      <button
        type="button"
        className={styles.save}
        aria-pressed={isSaved}
        aria-label={`Vil prøve ${wine.name}`}
        onClick={toggle}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M12 20.5s-7.5-4.6-9.3-9.4C1.4 7.6 3.6 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4c3.6 0 5.8 3.6 4.5 7.1-1.8 4.8-9.3 9.4-9.3 9.4z" />
        </svg>
      </button>
    </article>
  );
}
