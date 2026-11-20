import { Link, useLocation } from 'react-router';
import { Stars } from '../../../components/ui/Stars';
import { formatRelativeTime } from '../../../lib/format';
import type { MyReview } from '../api/myReviewsQuery';
import styles from './ReviewItem.module.css';

/** A review counts as changed when it was saved again more than a minute after it was given. */
const CHANGED_AFTER_MS = 60_000;

function wasChanged(review: Pick<MyReview, 'createdAt' | 'updatedAt'>): boolean {
  return Date.parse(review.updatedAt) - Date.parse(review.createdAt) > CHANGED_AFTER_MS;
}

interface ReviewItemProps {
  review: MyReview;
  /** The level that fits the page: h2 on the reviews page, h3 under «Mine dommer» on «Min side». */
  headingLevel: 'h2' | 'h3';
  /** Can be set in tests for stable relative times. */
  now?: Date;
}

/**
 * One of the user's reviews: the wine, the stars, when it was given (and changed), and the
 * comment. The list is sorted by when the review was given, so that is the time shown first.
 */
export function ReviewItem({ review, headingLevel: Heading, now }: ReviewItemProps) {
  const { pathname, search } = useLocation();

  return (
    <article className={styles.review}>
      <Heading className={styles.wine}>
        {/* The wine page has the form, so the review is changed or deleted there. */}
        <Link to={`/vin/${review.wine.id}`} state={{ from: pathname + search }}>
          {review.wine.name}
        </Link>
      </Heading>
      <p className={styles.meta}>
        <Stars value={review.rating} size={18} /> · Gitt{' '}
        <time dateTime={review.createdAt}>{formatRelativeTime(review.createdAt, now)}</time>
        {wasChanged(review) && (
          <>
            {' '}
            · endret{' '}
            <time dateTime={review.updatedAt}>{formatRelativeTime(review.updatedAt, now)}</time>
          </>
        )}
      </p>
      {review.comment && <p className={styles.comment}>{review.comment}</p>}
    </article>
  );
}
