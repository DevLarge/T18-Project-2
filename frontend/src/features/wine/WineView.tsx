import { Fragment, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { Bottle } from '../../components/ui/Bottle';
import { ChipLink } from '../../components/ui/Chip';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorNotice } from '../../components/ui/ErrorNotice';
import { Skeleton } from '../../components/ui/Skeleton';
import { WineListButtons } from '../lists/components/WineListButtons';
import { formatAbv, formatRating, pluralize } from '../../lib/format';
import { buildSearchUrl } from '../../lib/searchParams';
import type { WineDetails } from '../../lib/types';
import { WINE_TYPES, wineTypeToken } from '../../lib/wineTypes';
import type { WineResult } from './api/useWine';
import { StudentReviews } from './components/StudentReviews';
import styles from './WineView.module.css';
import { SimilarWines } from './components/SimilarWines';

type WineViewProps = WineResult & { notFound: boolean };

const ALL_WINES = { to: buildSearchUrl(), label: 'Utforsk alle viner' };

/**
 * The wine card sends along where the user came from. The state is
 * only trusted for pages we know, so the link can never lead out of the site.
 */
function backLink(state: unknown) {
  const from = (state as { from?: unknown } | null)?.from;
  if (from === '/') return { to: '/', label: 'Tilbake til forsiden' };
  if (from === '/sok' || (typeof from === 'string' && from.startsWith('/sok?'))) {
    return { to: from, label: 'Tilbake til søket' };
  }
  if (from === '/mine') return { to: from, label: 'Tilbake til Min side' };
  // A list or the reviews on «Min side», with the order and the search in the URL:
  // /mine/favoritter, /mine/dommer?sortering=eldste&q=r%C3%B8d+lam. The path is lowercase
  // letters and dashes, and the query only what a browser puts in an encoded query: no slash,
  // colon or angle bracket, so the link stays on the site.
  if (typeof from === 'string' && /^\/mine\/[a-z-]+(\?[A-Za-z0-9=&%+*._~-]*)?$/.test(from)) {
    return {
      to: from,
      label: from.startsWith('/mine/dommer') ? 'Tilbake til Mine dommer' : 'Tilbake til listen',
    };
  }
  return ALL_WINES;
}

/** Presentation of the detail page. Each state has an h1, which gets focus after navigation. */
export function WineView({ wine, loading, error, refetch, notFound }: WineViewProps) {
  const location = useLocation();
  const back = backLink(location.state);
  // Saving a review fetches the wine again. Only the first load is shown and announced.
  const firstLoad = loading && !wine;

  return (
    <div className={`container ${styles.page}`}>
      <Link to={back.to} className={styles.back}>
        {back.label}
      </Link>

      <p role="status" className="sr-only">
        {firstLoad ? 'Laster vin …' : ''}
      </p>

      {firstLoad && <Skeleton rows={2} />}

      {error && (
        <>
          <h1>Vin</h1>
          <ErrorNotice
            message="Vi fikk ikke hentet vinen akkurat nå."
            error={error}
            onRetry={refetch}
          />
        </>
      )}

      {notFound && (
        // No links of its own: the back link above already leads to the search or the front page.
        <EmptyState icon="bottle" title="Fant ikke vinen" titleAs="h1">
          <p>
            Lenken kan være feil, eller så finnes ikke vinen lenger. Prøv å søke etter navnet, eller
            utforsk alle viner.
          </p>
        </EmptyState>
      )}

      {wine && !error && <WineDetailsView wine={wine} />}
    </div>
  );
}

function WineDetailsView({ wine }: { wine: WineDetails }) {
  const origin = [wine.country, wine.region].filter(Boolean).join(', ');

  return (
    <article className={styles.wine}>
      <div
        className={styles.visual}
        style={{ ['--wine-bg' as string]: `var(--type-${wineTypeToken(wine.type)}-bg)` }}
      >
        <Bottle type={wine.type} size={280} />
      </div>

      <div className={styles.summary}>
        <p className={styles.meta}>
          {WINE_TYPES[wine.type].label} · {origin}
        </p>
        <h1 className={styles.name}>{wine.name}</h1>
        <p className={styles.winery}>{wine.winery}</p>

        <div className={styles.rating}>
          <p className={styles.ratingLabel}>Vinfellesskapet i X-Wines</p>
          {wine.community.average === null ? (
            <p>Ingen vurderinger ennå</p>
          ) : (
            <p className={styles.ratingValue}>
              <span className={styles.ratingNumber}>{formatRating(wine.community.average)}</span>
              <span>av 5 · {pluralize(wine.community.count, 'vurdering', 'vurderinger')}</span>
            </p>
          )}
        </div>

        <WineListButtons wineId={wine.id} />
      </div>

      <section className={styles.facts} aria-labelledby="facts-title">
        <h2 id="facts-title">Fakta om vinen</h2>
        <dl className={styles.factList}>
          {wine.abv !== null && <Fact term="Alkohol">{formatAbv(wine.abv)}</Fact>}
          {wine.body && <Fact term="Fylde">{wine.body}</Fact>}
          {wine.acidity && <Fact term="Syre">{wine.acidity}</Fact>}
          {wine.style && <Fact term="Stil">{wine.style}</Fact>}
          {wine.vintages && <Fact term="Årganger">{wine.vintages}</Fact>}
          {wine.grapes.length > 0 && (
            <Fact term="Druer">
              {wine.grapes.map((grape, index) => (
                <Fragment key={grape}>
                  {index > 0 && ', '}
                  <Link to={buildSearchUrl({ grapes: [grape] })}>{grape}</Link>
                </Fragment>
              ))}
            </Fact>
          )}
        </dl>
        {wine.website && (
          <a href={wine.website} rel="noopener noreferrer" className={styles.website}>
            Nettsiden til {wine.winery}
          </a>
        )}
      </section>

      {wine.foods.length > 0 && (
        <section className={styles.foods} aria-labelledby="foods-title">
          <h2 id="foods-title">Passer til</h2>
          <ul role="list" className={styles.foodList}>
            {wine.foods.map((food) => (
              <li key={food.value}>
                <ChipLink to={buildSearchUrl({ foods: [food.value] })}>{food.label}</ChipLink>
              </li>
            ))}
          </ul>
        </section>
      )}

      <StudentReviews wineId={wine.id} />
      <SimilarWines wine={wine} />
    </article>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className={styles.fact}>
      <dt>{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}
