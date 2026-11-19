import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { parseSearchParams, toSearchParams } from '../../lib/searchParams';

/** How long the field waits after the last key press before it searches. Exported for the tests. */
export const SEARCH_DEBOUNCE_MS = 300;

const normalize = (text: string) => text.trim().replace(/\s+/g, ' ');

/**
 * The text in the search field. The URL is the source of truth for the search, so the
 * field has its own state only for what the user is typing right now. The URL is updated
 * when the user pauses, which keeps the number of requests down. `replace` means the
 * back button leaves the search page instead of stepping through every word.
 */
export function useSearchText() {
  const [params, setParams] = useSearchParams();
  const urlText = parseSearchParams(params).q ?? '';
  const [text, setText] = useState(urlText);
  const [lastUrlText, setLastUrlText] = useState(urlText);

  // The URL changed, for example with the back button. The check keeps a
  // trailing space while the user is on the way to the next word.
  if (urlText !== lastUrlText) {
    setLastUrlText(urlText);
    if (normalize(text) !== urlText) setText(urlText);
  }

  function search(value: string) {
    setParams(toSearchParams({ ...parseSearchParams(params), q: value }), { replace: true });
  }

  useEffect(() => {
    if (normalize(text) === urlText) return;
    const timer = setTimeout(() => {
      setParams(toSearchParams({ ...parseSearchParams(params), q: text }), { replace: true });
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, urlText, params, setParams]);

  return { text, setText, submit: () => search(text) };
}
