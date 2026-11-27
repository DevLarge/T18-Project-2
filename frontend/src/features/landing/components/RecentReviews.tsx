import { Link } from 'react-router';
import { Stars } from '../../../components/ui/Stars';
import { formatAuthor, formatRelativeTime } from '../../../lib/format';
import type { ReviewPreview } from '../../../lib/types';
import { WINE_TYPES } from '../../../lib/wineTypes';
import styles from './RecentReviews.module.css';

interface RecentReviewsProps {
  reviews: ReviewPreview[];
  /** Can be set in tests for stable relative times. */
  now?: Date;
}

/** The newest student reviews. Shows that user data is stored and shown. */
export function RecentReviews({ reviews, now }: RecentReviewsProps) {
  if (reviews.length === 0) {
    return <p className={styles.empty}>Ingen har gitt en dom ennå. Bli den første!</p>;
  }

  return (
    <ol role="list" className={styles.list}>
      {reviews.map((review) => (
        <li key={review.id} className={styles.item}>
          <article className={styles.review} aria-labelledby={`review-${review.id}`}>
            <Stars value={review.rating} size={20} />
            <div className={styles.body}>
              <h3 id={`review-${review.id}`} className={styles.wine}>
                <Link to={`/vin/${review.wine.id}`}>{review.wine.name}</Link>
                <span className={styles.type}> · {WINE_TYPES[review.wine.type].label}</span>
              </h3>
              {review.comment && <p className={styles.comment}>{review.comment}</p>}
              <p className={styles.meta}>
                {formatAuthor(review.author)} ·{' '}
                <time dateTime={review.createdAt}>{formatRelativeTime(review.createdAt, now)}</time>
              </p>
            </div>
          </article>
        </li>
      ))}
    </ol>
  );
}
