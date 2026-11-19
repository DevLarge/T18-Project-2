import { useState } from 'react';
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
  const query = params.toString();

  // React Router changes the URL in a transition, and until it commits, React puts a controlled
  // checkbox or select back the way it was. A click looked like it did nothing, and a screen
  // reader announced «ikke avkrysset». The controls read `shownState`, which changes at once,
  // while the queries follow the URL. Whenever the URL changes, it is the truth again.
  const [shownState, setShownState] = useState(state);
  const [shownFor, setShownFor] = useState(query);
  if (shownFor !== query) {
    setShownFor(query);
    setShownState(state);
  }

  const { text, setText, submit } = useSearchText();
  const result = useWineSearch(state);
  const filters = useFilterOptions(state, shownState);
  useDocumentTitle(state.q ? `Søk: ${state.q}` : 'Utforsk viner');

  // A new history entry for each choice, so the back button undoes the last filter.
  const changeSearch = (changes: Partial<SearchState>) => {
    const next = { ...shownState, ...changes };
    setShownState(next);
    setParams(toSearchParams(next));
  };

  return (
    <SearchView
      {...result}
      query={state.q}
      text={text}
      onTextChange={setText}
      onSubmit={submit}
      state={shownState}
      filterGroups={filters.groups}
      filtersError={filters.error}
      onRetryFilters={filters.refetch}
      onChangeSearch={changeSearch}
    />
  );
}
