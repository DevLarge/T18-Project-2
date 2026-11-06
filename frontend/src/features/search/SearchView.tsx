import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { ErrorNotice } from '../../components/ui/ErrorNotice';
import { SearchForm } from '../../components/ui/SearchForm';
import { Skeleton } from '../../components/ui/Skeleton';
import { WineList } from '../../components/ui/WineList';
import { formatCount, pluralize } from '../../lib/format';
import { buildSearchUrl } from '../../lib/searchParams';
import type { WineSearchResult } from './api/useWineSearch';
import styles from './SearchView.module.css';

type SearchViewProps = WineSearchResult & {
  query: string | undefined;
  text: string;
  onTextChange: (text: string) => void;
  onSubmit: () => void;
};

/** The text in the live region, which screen readers read when it changes (WCAG 4.1.3). */
function describeStatus({
  wines,
  totalCount,
  loading,
  loadingMore,
  error,
  query,
}: SearchViewProps) {
  if (error) return '';
  if (loading) return 'Søker …';
  if (loadingMore) return 'Laster flere viner …';
  if (totalCount === undefined) return '';
  if (totalCount === 0) return 'Ingen treff';
  const hits = pluralize(totalCount, 'vin', 'viner');
  return `Viser ${formatCount(wines.length)} av ${hits}${query ? ` for «${query}»` : ''}`;
}

/** Presentation of the search page. Gets everything as props and fetches nothing itself. */
export function SearchView(props: SearchViewProps) {
  const { wines, totalCount, loading, error, loadMoreError, hasNextPage, loadMore, refetch } =
    props;
  const { query, text, onTextChange, onSubmit } = props;

  const listRef = useRef<HTMLUListElement>(null);
  const firstNewWine = useRef<number | null>(null);

  // The button can disappear after the last page, so keyboard and screen
  // reader users continue from the first new wine instead of losing their place.
  useEffect(() => {
    const index = firstNewWine.current;
    if (index === null || wines.length <= index) return;
    firstNewWine.current = null;
    listRef.current?.children[index]?.querySelector('a')?.focus();
  }, [wines.length]);

  function handleLoadMore() {
    firstNewWine.current = wines.length;
    void loadMore();
  }

  const noHits = !loading && !error && totalCount === 0;

  return (
    <div className={`container ${styles.page}`}>
      <h1 className={styles.title}>Utforsk viner</h1>

      <SearchForm
        label="Søk etter vin"
        size="lg"
        value={text}
        onValueChange={onTextChange}
        onSubmit={onSubmit}
      />

      {/* Always in the DOM, so changes are announced. */}
      <p role="status" className={styles.status}>
        {describeStatus(props)}
      </p>

      {error && <ErrorNotice message="Vi fikk ikke søkt akkurat nå." onRetry={refetch} />}

      {!error && loading && wines.length === 0 && <Skeleton rows={6} />}

      {!error && wines.length > 0 && (
        <div className={loading ? styles.stale : undefined}>
          <WineList ref={listRef} wines={wines} headingLevel="h2" label="Søkeresultater" />
        </div>
      )}

      {noHits && (
        <div className={styles.empty}>
          <p>
            {query ? `Ingen viner passer til «${query}».` : 'Ingen viner passer til valgene dine.'}
          </p>
          <Link to={buildSearchUrl()}>Se alle viner</Link>
        </div>
      )}

      {loadMoreError && (
        <ErrorNotice message="Vi fikk ikke hentet flere viner." onRetry={handleLoadMore} />
      )}

      {hasNextPage && !loadMoreError && (
        <div className={styles.more}>
          <button type="button" className={styles.moreButton} onClick={handleLoadMore}>
            Last inn flere
          </button>
        </div>
      )}
    </div>
  );
}
