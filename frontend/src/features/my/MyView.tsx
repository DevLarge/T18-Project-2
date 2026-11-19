import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ErrorNotice } from '../../components/ui/ErrorNotice';
import { Skeleton } from '../../components/ui/Skeleton';
import { WineList } from '../../components/ui/WineList';
import { focusIfLost } from '../../lib/focus';
import { formatCount, pluralize } from '../../lib/format';
import { buildSearchUrl } from '../../lib/searchParams';
import type { MyWineListResult } from '../lists/api/useMyWineList';
import styles from './MyView.module.css';

interface MyViewProps {
  wantToTry: MyWineListResult;
}

/** Presentation of «Mine anmeldelser»: the «Vil prøve» list, stored on the user. */
export function MyView({ wantToTry }: MyViewProps) {
  const { wines, totalCount, loading, loadingMore, hasNextPage, error, loadMoreError } = wantToTry;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [previousCount, setPreviousCount] = useState(totalCount);
  const [message, setMessage] = useState('');

  // A wine taken off the list with its bookmark disappears, and the button with it.
  // Saying so in the live region tells screen reader users that the click worked.
  if (totalCount !== previousCount) {
    setPreviousCount(totalCount);
    const removed =
      totalCount !== undefined && previousCount !== undefined && totalCount < previousCount;
    setMessage(
      removed
        ? `Fjernet fra listen. ${totalCount === 0 ? 'Listen er tom.' : `${pluralize(totalCount, 'vin', 'viner')} igjen.`}`
        : '',
    );
  }

  // «Last inn flere» can disappear after the last page, so focus moves to the first new wine,
  // where the user wants to go on reading. The same as on the search page.
  const listRef = useRef<HTMLUListElement>(null);
  const firstNewWine = useRef<number | null>(null);
  useEffect(() => {
    if (loadingMore || firstNewWine.current === null) return;
    const index = firstNewWine.current;
    firstNewWine.current = null;
    listRef.current?.children[index]?.querySelector('a')?.focus();
  }, [loadingMore, wines.length]);

  function loadMore() {
    firstNewWine.current = wines.length;
    void wantToTry.loadMore();
  }

  // The removed card had focus, so it moves to the heading of the list.
  const countBefore = useRef(totalCount);
  useEffect(() => {
    const before = countBefore.current;
    countBefore.current = totalCount;
    if (totalCount !== undefined && before !== undefined && totalCount < before) {
      focusIfLost(headingRef.current);
    }
  }, [totalCount]);

  return (
    <div className={`container ${styles.page}`}>
      <h1>Mine anmeldelser</h1>

      <section aria-labelledby="wishlist-title">
        <h2 id="wishlist-title" ref={headingRef}>
          Vil prøve
        </h2>

        <p role="status" className="sr-only">
          {loading ? 'Laster viner …' : loadingMore ? 'Laster flere viner …' : message}
        </p>

        {loading && <Skeleton rows={3} />}

        {error && !loading && wines.length === 0 && (
          <ErrorNotice
            message="Vi fikk ikke hentet vinene akkurat nå."
            error={error}
            onRetry={wantToTry.refetch}
          />
        )}

        {totalCount === 0 && (
          <p className={styles.empty}>
            Du har ikke lagret noen viner ennå. Trykk på bokmerket på en vin for å legge den her.{' '}
            <Link to={buildSearchUrl()}>Utforsk viner</Link>
          </p>
        )}

        {totalCount !== undefined && totalCount > 0 && (
          <>
            <p className={styles.count}>
              {wines.length < totalCount
                ? `Viser ${formatCount(wines.length)} av ${pluralize(totalCount, 'vin', 'viner')}`
                : pluralize(totalCount, 'vin', 'viner')}
            </p>
            <WineList ref={listRef} wines={wines} label="Viner du vil prøve" />
          </>
        )}

        {loadMoreError && (
          <ErrorNotice
            message="Vi fikk ikke hentet flere viner."
            error={loadMoreError}
            onRetry={loadMore}
          />
        )}

        {hasNextPage && !loadMoreError && (
          <p className={styles.more}>
            <button
              type="button"
              className={styles.moreButton}
              aria-disabled={loadingMore || undefined}
              onClick={loadMore}
            >
              {loadingMore ? 'Laster …' : 'Last inn flere'}
            </button>
          </p>
        )}
      </section>

      <section aria-labelledby="reviews-title">
        <h2 id="reviews-title">Mine dommer</h2>
        <p className={styles.empty}>
          Dommene dine kommer her snart. Fram til da finner du dem på siden til hver vin.
        </p>
      </section>
    </div>
  );
}
