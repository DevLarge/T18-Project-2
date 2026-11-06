import { useSearchParams } from 'react-router';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { parseSearchParams } from '../../lib/searchParams';
import { useWineSearch } from './api/useWineSearch';
import { SearchView } from './SearchView';
import { useSearchText } from './useSearchText';

/** Route component for `/sok`. Connects the URL and the data to the presentation. */
export default function SearchPage() {
  const [params] = useSearchParams();
  const state = parseSearchParams(params);
  const { text, setText, submit } = useSearchText();
  const result = useWineSearch(state);
  useDocumentTitle(state.q ? `Søk: ${state.q}` : 'Utforsk viner');

  return (
    <SearchView {...result} query={state.q} text={text} onTextChange={setText} onSubmit={submit} />
  );
}
