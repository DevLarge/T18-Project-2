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
  const order: ReviewOrder = params.get(ORDER_PARAM) === OLDEST ? 'OLDEST' : 'NEWEST';

  function changeOrder(next: ReviewOrder) {
    // Replace, not push: the back button leaves the page instead of stepping through the orders.
    setParams(next === 'OLDEST' ? { [ORDER_PARAM]: OLDEST } : {}, { replace: true });
  }

  return <MyReviewsView order={order} onChangeOrder={changeOrder} result={useMyReviews(order)} />;
}
