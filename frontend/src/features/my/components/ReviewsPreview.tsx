import { Link } from 'react-router';
import { pluralize } from '../../../lib/format';
import { buildSearchUrl } from '../../../lib/searchParams';
import type { MyReview } from '../api/myReviewsQuery';
import { ReviewItem } from './ReviewItem';
import styles from './ReviewsPreview.module.css';

interface ReviewsPreviewProps {
  reviews: MyReview[];
  totalCount: number;
  /** Can be set in tests for stable relative times. */
  now?: Date;
}

/** «Mine dommer» on «Min side»: the newest reviews, and a link to all of them. */
export function ReviewsPreview({ reviews, totalCount, now }: ReviewsPreviewProps) {
  return (
    <section aria-labelledby="reviews-title" className={styles.section}>
      {/* Layout only: the heading and the count on one line. */}
      <div className={styles.head}>
        <h2 id="reviews-title">Mine dommer</h2>
        <p className={styles.muted}>{pluralize(totalCount, 'dom', 'dommer')}</p>
      </div>

      {totalCount === 0 ? (
        <p className={styles.muted}>
          Du har ikke gitt noen dommer ennå. Finn en vin du har smakt, og gi den stjerner.{' '}
          <Link to={buildSearchUrl()}>Utforsk viner</Link>
        </p>
      ) : (
        <>
          <p className={styles.muted}>De siste dommene du har gitt.</p>
          <ol role="list" className={styles.list} aria-labelledby="reviews-title">
            {reviews.map((review) => (
              <li key={review.id}>
                <ReviewItem review={review} headingLevel="h3" now={now} />
              </li>
            ))}
          </ol>
          <p className={styles.seeAll}>
            <Link to="/mine/dommer">
              {totalCount === 1 ? 'Se dommen' : `Se alle ${pluralize(totalCount, 'dom', 'dommer')}`}
            </Link>
          </p>
        </>
      )}
    </section>
  );
}
