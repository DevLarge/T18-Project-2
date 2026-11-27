import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { formatRatingSummary } from '../../lib/format';
import type { WineSummary } from '../../lib/types';
import { WINE_TYPES, wineTypeToken } from '../../lib/wineTypes';
import { Bottle } from './Bottle';
import styles from './WineCard.module.css';

interface WineCardProps {
  wine: WineSummary;
  /** Heading level for the wine name, so the card fits the heading structure of the page. */
  headingLevel?: 'h2' | 'h3' | 'h4';
  /** Buttons in the corner of the card, such as the heart and the bookmark from features/lists. */
  actions?: ReactNode;
}

/**
 * A wine card in a list of wines.
 * The whole card is clickable through an expanded link on the name (one tab stop for the link,
 * and one for each button in `actions`), instead of a link around everything.
 */
export function WineCard({ wine, headingLevel: Heading = 'h3', actions }: WineCardProps) {
  const typeMeta = WINE_TYPES[wine.type];
  const { pathname, search } = useLocation();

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
          <Link to={`/vin/${wine.id}`} state={{ from: pathname + search }} className={styles.link}>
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

      {actions}
    </article>
  );
}
