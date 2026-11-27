import { useEffect, useRef, useId, type MouseEvent } from 'react';
import { useLocation } from 'react-router';
import { ErrorNotice } from '../../components/ui/ErrorNotice';
import { SearchForm } from '../../components/ui/SearchForm';
import { Skeleton } from '../../components/ui/Skeleton';
import { WineList } from '../../components/ui/WineList';
import { wineCardActions } from '../lists/components/wineCardActions';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { focusIfLost } from '../../lib/focus';
import { formatCount, pluralize } from '../../lib/format';
import { activeFilterCount, type SearchState, type SortOption } from '../../lib/searchParams';
import type { FilterGroup } from './api/toFilterGroups';
import type { WineSearchResult } from './api/useWineSearch';
import { ActiveFilters } from './components/ActiveFilters';
import { FilterDialog } from './components/FilterDialog';
import { FilterPanel } from './components/FilterPanel';
import { NoResults } from './components/NoResults';
import styles from './SearchView.module.css';

type SearchViewProps = WineSearchResult & {
  query: string | undefined;
  text: string;
  onTextChange: (text: string) => void;
  onSubmit: () => void;
  state: SearchState;
  filterGroups: FilterGroup[];
  filtersError: Error | undefined;
  onRetryFilters: () => void;
  onChangeSearch: (changes: Partial<SearchState>) => void;
};

const SORT_LABELS: Record<SortOption, string> = {
  rating: 'Best vurdert',
  reviews: 'Flest vurderinger',
  name: 'Navn A–Å',
  alcohol: 'Høyest alkohol',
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
  const { text, onTextChange, onSubmit } = props;
  const { state, filterGroups, filtersError, onRetryFilters, onChangeSearch } = props;
  const sortId = useId();
  const showSidebar = useMediaQuery('(min-width: 60rem)');

  const listRef = useRef<HTMLUListElement>(null);
  const firstNewWine = useRef<number | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const { search } = useLocation();
  const previousSearch = useRef(search);

  // Links on this page change the URL and are often gone afterwards: a removed filter,
  // «Nullstill filtre», a suggestion when nothing matched. The route stays the same, so
  // the layout does not move focus. The h1 takes it, and the live region reads the result.
  useEffect(() => {
    if (previousSearch.current === search) return;
    previousSearch.current = search;
    focusIfLost(headingRef.current);
  }, [search]);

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

  // Past the search field and the filters, to the number of hits just above the results.
  function skipToResults(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    statusRef.current?.focus();
  }

  const noHits = !loading && !error && totalCount === 0;
  const filterPanel = (
    <FilterPanel
      state={state}
      groups={filterGroups}
      error={filtersError}
      onRetry={onRetryFilters}
      onChange={onChangeSearch}
    />
  );

  return (
    <div className={`container ${styles.page}`}>
      <h1 ref={headingRef} className={styles.title}>
        Utforsk viner
      </h1>

      <a href="#results" className={styles.skipLink} onClick={skipToResults}>
        Hopp til resultatene
      </a>

      <SearchForm
        label="Søk etter vin"
        size="lg"
        value={text}
        onValueChange={onTextChange}
        onSubmit={onSubmit}
      />

      <div className={styles.layout}>
        {showSidebar && (
          <aside aria-labelledby="filters-title" className={styles.sidebar}>
            <h2 id="filters-title" className={styles.filtersTitle}>
              Filtre
            </h2>
            {filterPanel}
          </aside>
        )}

        <div className={styles.results}>
          <div className={styles.toolbar}>
            {/* Always in the DOM, so changes are announced. */}
            <p id="results" ref={statusRef} tabIndex={-1} role="status" className={styles.status}>
              {describeStatus(props)}
            </p>
            <div className={styles.controls}>
              {!showSidebar && (
                <FilterDialog
                  activeCount={activeFilterCount(state)}
                  closeLabel={
                    totalCount === undefined
                      ? 'Vis viner'
                      : `Vis ${pluralize(totalCount, 'vin', 'viner')}`
                  }
                >
                  {filterPanel}
                </FilterDialog>
              )}
              <div className={styles.sort}>
                <label htmlFor={sortId}>Sorter etter</label>
                <select
                  id={sortId}
                  value={state.sort ?? 'rating'}
                  onChange={(event) => onChangeSearch({ sort: event.target.value as SortOption })}
                >
                  {(Object.keys(SORT_LABELS) as SortOption[]).map((sort) => (
                    <option key={sort} value={sort}>
                      {SORT_LABELS[sort]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <ActiveFilters state={state} groups={filterGroups} />

          {error && (
            <ErrorNotice message="Vi fikk ikke søkt akkurat nå." error={error} onRetry={refetch} />
          )}

          {!error && loading && wines.length === 0 && <Skeleton rows={6} />}

          {!error && wines.length > 0 && (
            <div className={loading ? styles.stale : undefined}>
              <WineList
                renderActions={wineCardActions}
                ref={listRef}
                wines={wines}
                headingLevel="h2"
                label="Søkeresultater"
              />
            </div>
          )}

          {noHits && <NoResults state={state} />}

          {loadMoreError && (
            <ErrorNotice
              message="Vi fikk ikke hentet flere viner."
              error={loadMoreError}
              onRetry={handleLoadMore}
            />
          )}

          {hasNextPage && !loadMoreError && (
            <div className={styles.more}>
              <button type="button" className={styles.moreButton} onClick={handleLoadMore}>
                Last inn flere
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
