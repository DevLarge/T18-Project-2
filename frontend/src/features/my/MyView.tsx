import { Link } from 'react-router';
import { ErrorNotice } from '../../components/ui/ErrorNotice';
import { Skeleton } from '../../components/ui/Skeleton';
import { WineList } from '../../components/ui/WineList';
import { pluralize } from '../../lib/format';
import { buildSearchUrl } from '../../lib/searchParams';
import type { WishlistResult } from './api/useWishlistWines';
import styles from './MyView.module.css';

/** Presentation of «Mine anmeldelser». The list lives in the browser until we have login. */
export function MyView({ wines, savedCount, loading, error, refetch }: WishlistResult) {
  return (
    <div className={`container ${styles.page}`}>
      <h1>Mine anmeldelser</h1>

      <section aria-labelledby="wishlist-title">
        <h2 id="wishlist-title">Vil prøve</h2>

        <p role="status" className="sr-only">
          {loading ? 'Laster viner …' : ''}
        </p>

        {savedCount === 0 ? (
          <p className={styles.empty}>
            Du har ikke lagret noen viner ennå. Trykk på hjertet på en vin for å legge den her.{' '}
            <Link to={buildSearchUrl()}>Utforsk viner</Link>
          </p>
        ) : (
          <>
            <p className={styles.count}>{pluralize(savedCount, 'vin', 'viner')}</p>

            {loading && wines.length === 0 && <Skeleton rows={3} />}

            {error && (
              <ErrorNotice
                message="Vi fikk ikke hentet vinene akkurat nå."
                error={error}
                onRetry={refetch}
              />
            )}

            {wines.length > 0 && <WineList wines={wines} label="Viner du vil prøve" />}
          </>
        )}
      </section>

      <section aria-labelledby="reviews-title">
        <h2 id="reviews-title">Mine dommer</h2>
        <p className={styles.empty}>
          Dommene dine vises her når innlogging er på plass. Fram til da finner du dem på vinsiden.
        </p>
      </section>
    </div>
  );
}
