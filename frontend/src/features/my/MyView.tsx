import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ErrorNotice } from '../../components/ui/ErrorNotice';
import { Skeleton } from '../../components/ui/Skeleton';
import { WineList } from '../../components/ui/WineList';
import { focusIfLost } from '../../lib/focus';
import { pluralize } from '../../lib/format';
import { buildSearchUrl } from '../../lib/searchParams';
import type { WishlistResult } from './api/useWishlistWines';
import styles from './MyView.module.css';

/** Presentation of «Mine anmeldelser». The list lives in the browser until we have login. */
export function MyView({ wines, savedCount, loading, error, refetch }: WishlistResult) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [previousCount, setPreviousCount] = useState(savedCount);
  const [message, setMessage] = useState('');

  // A wine removed with its heart disappears from the list, and the button with it.
  // Saying so in the live region tells screen reader users that the click worked.
  if (savedCount !== previousCount) {
    setPreviousCount(savedCount);
    setMessage(
      savedCount < previousCount
        ? `Fjernet fra listen. ${savedCount === 0 ? 'Listen er tom.' : `${pluralize(savedCount, 'vin', 'viner')} igjen.`}`
        : '',
    );
  }

  // The removed card had focus, so it moves to the heading of the list.
  const countBefore = useRef(savedCount);
  useEffect(() => {
    const removed = savedCount < countBefore.current;
    countBefore.current = savedCount;
    if (removed) focusIfLost(headingRef.current);
  }, [savedCount]);

  return (
    <div className={`container ${styles.page}`}>
      <h1>Mine anmeldelser</h1>

      <section aria-labelledby="wishlist-title">
        <h2 id="wishlist-title" ref={headingRef}>
          Vil prøve
        </h2>

        <p role="status" className="sr-only">
          {loading ? 'Laster viner …' : message}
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
