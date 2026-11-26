import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';

/** How long a search field waits after the last key press before it searches. Exported for the tests. */
export const SEARCH_DEBOUNCE_MS = 300;

/** Search text as it is put in the URL: no spaces at the ends, and one space between words. */
export const normalizeSearchText = (text: string) => text.trim().replace(/\s+/g, ' ');

/** Where a page keeps its search text in the URL. */
export interface UrlText {
  /** The search text in the URL, already normalized. */
  read: (params: URLSearchParams) => string;
  /** The URL's params with a new search text, keeping the other params of the page. */
  write: (params: URLSearchParams, text: string) => URLSearchParams;
}

/**
 * The text in a search field whose search lives in the URL. The URL is the source of truth for
 * the search, so the field has its own state only for what the user is typing right now. The
 * URL is updated when the user pauses, which keeps the number of requests down. `replace` means
 * the back button leaves the page instead of stepping through every word.
 *
 * `url` must be the same object on every render (define it outside the component), or each
 * render would start the pause again.
 */
export function useDebouncedUrlText(url: UrlText) {
  const [params, setParams] = useSearchParams();
  const urlText = url.read(params);
  const [text, setText] = useState(urlText);
  const [lastUrlText, setLastUrlText] = useState(urlText);
  // The text this hook last put in the URL. React Router changes the URL in a transition, a
  // moment later, and on a busy machine the user may have typed on meanwhile.
  const [written, setWritten] = useState<string | null>(null);

  // The URL changed. If it changed from outside, for example with the back button, the field
  // follows it. If it is the text this hook wrote, arriving late, the field keeps what the user
  // has typed since: resetting it would lose those key presses («pinot» became «pnot»). The
  // check on the text keeps a trailing space while the user is on the way to the next word.
  if (urlText !== lastUrlText) {
    setLastUrlText(urlText);
    if (urlText !== written && normalizeSearchText(text) !== urlText) setText(urlText);
  }

  function search(value: string) {
    setWritten(normalizeSearchText(value));
    setParams(url.write(params, value), { replace: true });
  }

  useEffect(() => {
    if (normalizeSearchText(text) === urlText) return;
    const timer = setTimeout(() => {
      setWritten(normalizeSearchText(text));
      setParams(url.write(params, text), { replace: true });
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, urlText, params, setParams, url]);

  /** `search` is the search in the URL, which the page shows results for. */
  return { text, setText, submit: () => search(text), search: urlText };
}
