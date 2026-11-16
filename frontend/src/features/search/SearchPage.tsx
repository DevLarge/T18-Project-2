import { useSearchParams } from 'react-router';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { parseSearchParams, toSearchParams, type SearchState } from '../../lib/searchParams';
import { useFilterOptions } from './api/useFilterOptions';
import { useWineSearch } from './api/useWineSearch';
import { SearchView } from './SearchView';
import { useSearchText } from './useSearchText';

/** Route component for `/sok`. Connects the URL and the data to the presentation. */
export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const state = parseSearchParams(params);
  const { text, setText, submit } = useSearchText();
  const result = useWineSearch(state);
  const filters = useFilterOptions(state);
  useDocumentTitle(state.q ? `Søk: ${state.q}` : 'Utforsk viner');

  // A new history entry for each choice, so the back button undoes the last filter.
  const changeSearch = (changes: Partial<SearchState>) => {
    setParams(toSearchParams({ ...state, ...changes }));
  };

  return (
    <SearchView
      {...result}
      query={state.q}
      text={text}
      onTextChange={setText}
      onSubmit={submit}
      state={state}
      filterGroups={filters.groups}
      filtersError={filters.error}
      onRetryFilters={filters.refetch}
      onChangeSearch={changeSearch}
    />
  );
}
