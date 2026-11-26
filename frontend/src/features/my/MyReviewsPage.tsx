import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  normalizeSearchText,
  useDebouncedUrlText,
  type UrlText,
} from '../../hooks/useDebouncedUrlText';
import type { ReviewOrder } from './api/myReviewsQuery';
import { useMyReviews } from './api/useMyReviews';
import { MyReviewsView } from './MyReviewsView';

/** The order in the URL: `?sortering=eldste`, or nothing for the newest first. */
const ORDER_PARAM = 'sortering';
const OLDEST = 'eldste';
/** The search in the URL: `?q=lam`, the same name as on the search page. */
const SEARCH_PARAM = 'q';

/** The params with one value set, or taken out when it is empty. The others stay. */
function withParam(params: URLSearchParams, name: string, value: string) {
  const next = new URLSearchParams(params);
  if (value) next.set(name, value);
  else next.delete(name);
  return next;
}

const REVIEW_SEARCH: UrlText = {
  read: (params) => normalizeSearchText(params.get(SEARCH_PARAM) ?? ''),
  write: (params, text) => withParam(params, SEARCH_PARAM, normalizeSearchText(text)),
};

/**
 * Route component for `/mine/dommer`, behind RequireAuth. The order and the search live in the
 * URL, so both survive a reload and the back link from a wine.
 */
export default function MyReviewsPage() {
  useDocumentTitle('Mine dommer');
  const [params, setParams] = useSearchParams();
  // In state as well as in the URL, so quick arrow key presses are not lost. See KnownList in
  // MyListPage.tsx for why.
  const [order, setOrder] = useState<ReviewOrder>(() =>
    params.get(ORDER_PARAM) === OLDEST ? 'OLDEST' : 'NEWEST',
  );
  const search = useDebouncedUrlText(REVIEW_SEARCH);

  function changeOrder(next: ReviewOrder) {
    setOrder(next);
    // Replace, not push: the back button leaves the page instead of stepping through the orders.
    // From the current URL, so a search typed meanwhile is kept.
    setParams((current) => withParam(current, ORDER_PARAM, next === 'OLDEST' ? OLDEST : ''), {
      replace: true,
    });
  }

  return (
    <MyReviewsView
      order={order}
      onChangeOrder={changeOrder}
      searchText={search.text}
      onSearchTextChange={search.setText}
      onSearch={search.submit}
      search={search.search}
      result={useMyReviews(order, search.search)}
    />
  );
}
