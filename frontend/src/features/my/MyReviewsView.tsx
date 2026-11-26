import { useEffect, useId, useRef } from 'react';
import { Link } from 'react-router';
import { ErrorNotice } from '../../components/ui/ErrorNotice';
import { SearchForm } from '../../components/ui/SearchForm';
import { Skeleton } from '../../components/ui/Skeleton';
import { formatCount, pluralize } from '../../lib/format';
import { buildSearchUrl } from '../../lib/searchParams';
import type { ReviewOrder } from './api/myReviewsQuery';
import type { MyReviewsResult } from './api/useMyReviews';
import { ReviewItem } from './components/ReviewItem';
import styles from './MyReviewsView.module.css';

const ORDER_LABELS: Record<ReviewOrder, string> = {
  NEWEST: 'Nyeste først',
  OLDEST: 'Eldste først',
};

interface MyReviewsViewProps {
  order: ReviewOrder;
  onChangeOrder: (order: ReviewOrder) => void;
  /** What is in the search field right now. */
  searchText: string;
  onSearchTextChange: (text: string) => void;
  /** Search at once, on Enter or «Søk». */
  onSearch: () => void;
  /** The search the reviews are shown for: the one in the URL. Empty for every review. */
  search: string;
  result: MyReviewsResult;
  /** Can be set in tests for stable relative times. */
  now?: Date;
}

/**
 * The text in the live region, which screen readers read when it changes: also the number of
 * hits after a search, like on the search page.
 */
function describeStatus(
  { reviews, totalCount, loading, loadingMore }: MyReviewsResult,
  order: ReviewOrder,
  search: string,
) {
  if (loading) return 'Laster dommene …';
  if (loadingMore) return 'Laster flere dommer …';
  if (totalCount === 0 && search) return `Ingen dommer for «${search}»`;
  if (!totalCount) return '';
  const forSearch = search ? ` for «${search}»` : '';
  return `Viser ${formatCount(reviews.length)} av ${pluralize(totalCount, 'dom', 'dommer')}${forSearch}, ${ORDER_LABELS[order].toLowerCase()}`;
}

/**
 * All the user's reviews, by when they were given, newest or oldest first, with a search in the
 * wine names and the comments.
 */
export function MyReviewsView({
  order,
  onChangeOrder,
  searchText,
  onSearchTextChange,
  onSearch,
  search,
  result,
  now,
}: MyReviewsViewProps) {
  const { reviews, totalCount, loading, loadingMore, hasNextPage, error, loadMoreError } = result;
  const orderId = useId();
  // The search field and the order are for a user with reviews, also when a search finds none.
  // They stay while a new search or order loads, so focus is not lost.
  const canSearch = totalCount !== 0 || search !== '';

  // «Last inn flere» can disappear after the last page, so focus moves to the first new review.
  const listRef = useRef<HTMLOListElement>(null);
  const firstNew = useRef<number | null>(null);
  useEffect(() => {
    if (loadingMore || firstNew.current === null) return;
    const index = firstNew.current;
    firstNew.current = null;
    listRef.current?.children[index]?.querySelector('a')?.focus();
  }, [loadingMore, reviews.length]);

  function loadMore() {
    firstNew.current = reviews.length;
    void result.loadMore();
  }

  return (
    <div className={`container ${styles.page}`}>
      <Link to="/mine" className={styles.back}>
        Tilbake til Min side
      </Link>

      <h1 id="reviews-title">Mine dommer</h1>
      <p className={styles.muted}>
        Sortert etter når du ga dommen. En endret dom beholder plassen sin.
      </p>

      {canSearch && (
        <>
          <SearchForm
            label="Søk i dommene dine"
            landmarkLabel="Søk i dommene dine"
            placeholder="Vinens navn eller et ord i kommentaren"
            value={searchText}
            onValueChange={onSearchTextChange}
            onSubmit={onSearch}
          />
          <p className={styles.order}>
            <label htmlFor={orderId}>Rekkefølge</label>
            <select
              id={orderId}
              value={order}
              onChange={(event) => onChangeOrder(event.target.value as ReviewOrder)}
            >
              {(Object.keys(ORDER_LABELS) as ReviewOrder[]).map((value) => (
                <option key={value} value={value}>
                  {ORDER_LABELS[value]}
                </option>
              ))}
            </select>
          </p>
        </>
      )}

      <p role="status" className={styles.muted}>
        {describeStatus(result, order, search)}
      </p>

      {loading && <Skeleton rows={2} tall={false} />}

      {error && !loading && reviews.length === 0 && (
        <ErrorNotice
          message="Vi fikk ikke hentet dommene dine akkurat nå."
          error={error}
          onRetry={result.refetch}
        />
      )}

      {totalCount === 0 && !search && (
        <p className={styles.muted}>
          Du har ikke gitt noen dommer ennå. Finn en vin du har smakt, og gi den stjerner.{' '}
          <Link to={buildSearchUrl()}>Utforsk viner</Link>
        </p>
      )}

      {reviews.length > 0 && (
        <ol role="list" ref={listRef} className={styles.list} aria-labelledby="reviews-title">
          {reviews.map((review) => (
            <li key={review.id}>
              <ReviewItem review={review} headingLevel="h2" now={now} />
            </li>
          ))}
        </ol>
      )}

      {loadMoreError && (
        <ErrorNotice
          message="Vi fikk ikke hentet flere dommer."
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
