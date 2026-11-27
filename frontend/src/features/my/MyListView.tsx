import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ErrorNotice } from '../../components/ui/ErrorNotice';
import { Skeleton } from '../../components/ui/Skeleton';
import { WineList } from '../../components/ui/WineList';
import { wineCardActions } from '../lists/components/wineCardActions';
import { formatCount, pluralize } from '../../lib/format';
import { buildSearchUrl } from '../../lib/searchParams';
import type { WineListSort } from '../lists/api/myWineListQuery';
import type { MyWineListResult } from '../lists/api/useMyWineList';
import { LIST_SORTS, sortOption } from './listSort';
import type { MyListInfo } from './myLists';
import { useRemovalMessage } from './useRemovalMessage';
import styles from './MyListView.module.css';

interface MyListViewProps {
  info: MyListInfo;
  sort: WineListSort;
  onChangeSort: (sort: WineListSort) => void;
  result: MyWineListResult;
}

/** «Viser 3 av 7 viner» while more can be loaded, otherwise «7 viner». */
function countText(shown: number, total: number) {
  return shown < total
    ? `Viser ${formatCount(shown)} av ${pluralize(total, 'vin', 'viner')}`
    : pluralize(total, 'vin', 'viner');
}

/**
 * The text in the live region, which screen readers read when it changes. A removed wine is said
 * first. After the user chose another order, it says how many and in what order once the list
 * has loaded. Not after the first load or «Last inn flere», where the page and focus say enough.
 */
function describeStatus(
  { wines, totalCount, loading, loadingMore }: MyWineListResult,
  sort: WineListSort,
  removal: string,
  orderChosen: boolean,
) {
  if (loading) return 'Laster viner …';
  if (loadingMore) return 'Laster flere viner …';
  if (removal || !orderChosen || !totalCount) return removal;
  return `${countText(wines.length, totalCount)}, ${sortOption(sort).spoken}`;
}

/** Presentation of one whole list of the user's, in the chosen order, with «Last inn flere». */
export function MyListView({ info, sort, onChangeSort, result }: MyListViewProps) {
  const { wines, totalCount, loading, loadingMore, hasNextPage, error, loadMoreError } = result;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const message = useRemovalMessage(totalCount, headingRef);
  const sortId = useId();
  // Whether the last thing the user did was to choose an order, for the live region.
  const [orderChosen, setOrderChosen] = useState(false);

  function changeSort(next: WineListSort) {
    setOrderChosen(true);
    onChangeSort(next);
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
    setOrderChosen(false);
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
        {describeStatus(result, sort, message, orderChosen)}
      </p>

      {/* Also while a new order loads, so the select keeps focus. Not for an empty list. */}
      {totalCount !== 0 && (
        <p className={styles.sort}>
          <label htmlFor={sortId}>Sorter etter</label>
          <select
            id={sortId}
            value={sort}
            onChange={(event) => changeSort(event.target.value as WineListSort)}
          >
            {LIST_SORTS.map((option) => (
              <option key={option.sort} value={option.sort}>
                {option.label}
              </option>
            ))}
          </select>
        </p>
      )}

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
          <p className={styles.count}>{countText(wines.length, totalCount)}</p>
          <WineList
            renderActions={wineCardActions}
            ref={listRef}
            wines={wines}
            headingLevel="h2"
            label={info.label}
          />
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
