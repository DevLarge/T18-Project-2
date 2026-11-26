import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import type { ReviewOrder } from './api/myReviewsQuery';
import { useMyReviews } from './api/useMyReviews';
import { MyReviewsView } from './MyReviewsView';

/** The order in the URL: `?sortering=eldste`, or nothing for the newest first. */
const ORDER_PARAM = 'sortering';
const OLDEST = 'eldste';

/** Route component for `/mine/dommer`, behind RequireAuth. The order lives in the URL. */
export default function MyReviewsPage() {
  useDocumentTitle('Mine dommer');
  const [params, setParams] = useSearchParams();
  /*
   * The order is kept in state, not only in the URL. React Router changes the URL in a
   * transition, a moment later. Until then React puts a select back to the value it was given,
   * so a second arrow key press would start from the old order and be lost. The URL is read when
   * the page opens (after a reload, or from a link) and written on every change. Nothing else
   * changes `?sortering=` while the page is open, so the two cannot differ for long. The same as
   * on the list pages.
   */
  const [order, setOrder] = useState<ReviewOrder>(() =>
    params.get(ORDER_PARAM) === OLDEST ? 'OLDEST' : 'NEWEST',
  );

  function changeOrder(next: ReviewOrder) {
    setOrder(next);
    // Replace, not push: the back button leaves the page instead of stepping through the orders.
    setParams(next === 'OLDEST' ? { [ORDER_PARAM]: OLDEST } : {}, { replace: true });
  }

  return <MyReviewsView order={order} onChangeOrder={changeOrder} result={useMyReviews(order)} />;
}
