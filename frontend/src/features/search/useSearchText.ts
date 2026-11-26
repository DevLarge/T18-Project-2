import { useDebouncedUrlText, type UrlText } from '../../hooks/useDebouncedUrlText';
import { parseSearchParams, toSearchParams } from '../../lib/searchParams';

export { SEARCH_DEBOUNCE_MS } from '../../hooks/useDebouncedUrlText';

/** The search page's text is `?q=`, kept with the filters and the sorting. */
const SEARCH_TEXT: UrlText = {
  read: (params) => parseSearchParams(params).q ?? '',
  write: (params, q) => toSearchParams({ ...parseSearchParams(params), q }),
};

/** The text in the search field on the search page. See useDebouncedUrlText. */
export function useSearchText() {
  const { text, setText, submit } = useDebouncedUrlText(SEARCH_TEXT);
  return { text, setText, submit };
}
