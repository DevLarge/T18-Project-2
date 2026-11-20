import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { ErrorNotice } from '../../components/ui/ErrorNotice';
import { Skeleton } from '../../components/ui/Skeleton';
import { WineList } from '../../components/ui/WineList';
import { formatCount, pluralize } from '../../lib/format';
import { buildSearchUrl } from '../../lib/searchParams';
import type { MyWineListResult } from '../lists/api/useMyWineList';
import type { MyListInfo } from './myLists';
import { useRemovalMessage } from './useRemovalMessage';
import styles from './MyListView.module.css';

interface MyListViewProps {
  info: MyListInfo;
  result: MyWineListResult;
}

/** Presentation of one whole list of the user's, newest first, with «Last inn flere». */
export function MyListView({ info, result }: MyListViewProps) {
  const { wines, totalCount, loading, loadingMore, hasNextPage, error, loadMoreError } = result;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const message = useRemovalMessage(totalCount, headingRef);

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
    void result.loadMore();
  }

  return (
    <div className={`container ${styles.page}`}>
      <Link to="/mine" className={styles.back}>
        Tilbake til Min side
      </Link>

      <h1 ref={headingRef}>{info.title}</h1>

      <p role="status" className="sr-only">
        {loading ? 'Laster viner …' : loadingMore ? 'Laster flere viner …' : message}
      </p>

      {loading && <Skeleton rows={3} />}

      {error && !loading && wines.length === 0 && (
        <ErrorNotice
          message="Vi fikk ikke hentet vinene akkurat nå."
          error={error}
          onRetry={result.refetch}
        />
      )}

      {totalCount === 0 && (
        <p className={styles.empty}>
          {info.empty} <Link to={buildSearchUrl()}>Utforsk viner</Link>
        </p>
      )}

      {totalCount !== undefined && totalCount > 0 && (
        <>
          <p className={styles.count}>
            {wines.length < totalCount
              ? `Viser ${formatCount(wines.length)} av ${pluralize(totalCount, 'vin', 'viner')}`
              : pluralize(totalCount, 'vin', 'viner')}
          </p>
          <WineList ref={listRef} wines={wines} headingLevel="h2" label={info.label} />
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
    </div>
  );
}
