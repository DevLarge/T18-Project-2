import { useState } from 'react';
import { Stars } from '../../../components/ui/Stars';
import { ErrorNotice } from '../../../components/ui/ErrorNotice';
import { Skeleton } from '../../../components/ui/Skeleton';
import { formatRatingSummary, formatRelativeTime } from '../../../lib/format';
import { useWineReviews, type ReviewDraft } from '../api/useWineReviews';
import { RatingDistribution } from './RatingDistribution';
import { ReviewForm } from './ReviewForm';
import styles from './StudentReviews.module.css';

interface StudentReviewsProps {
  wineId: string;
  /** Can be set in tests for stable relative times. */
  now?: Date;
}

/** All ratings of one wine, the students' average, the user's own review and the newest reviews. */
export function StudentReviews({ wineId, now }: StudentReviewsProps) {
  const {
    students,
    reviews,
    distribution,
    myReview,
    loading,
    error,
    refetch,
    save,
    remove,
    saving,
  } = useWineReviews(wineId);
  const [message, setMessage] = useState('');

  async function handleSave(draft: ReviewDraft) {
    setMessage('');
    const saved = await save(draft);
    setMessage(saved ? 'Dommen er lagret.' : 'Vi fikk ikke lagret dommen. Prøv igjen.');
  }

  async function handleDelete() {
    setMessage('');
    const deleted = await remove();
    setMessage(deleted ? 'Dommen er slettet.' : 'Vi fikk ikke slettet dommen. Prøv igjen.');
  }

  return (
    <section className={styles.section} aria-labelledby="students-title">
      <h2 id="students-title">Vurderinger</h2>

      {loading && <Skeleton rows={1} tall={false} />}

      {error && <ErrorNotice message="Vi fikk ikke hentet dommene akkurat nå." onRetry={refetch} />}

      {!loading && !error && (
        <>
          <RatingDistribution distribution={distribution} />
          <h3 className={styles.subtitle}>Studentenes dommer</h3>

          <p className={styles.summary}>
            {formatRatingSummary(students ?? { average: null, count: 0 }, {
              singular: 'dom',
              plural: 'dommer',
            })}
          </p>

          {/* A new key resets the form when the review is first saved or deleted. */}
          <ReviewForm
            key={myReview?.id ?? 'new'}
            myReview={myReview}
            saving={saving}
            onSave={handleSave}
            onDelete={handleDelete}
          />

          {/* Always in the DOM, so screen readers announce the message when it changes. */}
          <p role="status" className={styles.message}>
            {message}
          </p>

          {reviews.length > 0 ? (
            <ol className={styles.list} aria-label="Studentenes dommer">
              {reviews.map((review) => (
                <li key={review.id} className={styles.review}>
                  <Stars value={review.rating} size={18} />{' '}
                  <div className={styles.body}>
                    <p className={styles.meta}>
                      {review.author} ·{' '}
                      <time dateTime={review.updatedAt}>
                        {formatRelativeTime(review.updatedAt, now)}
                      </time>
                    </p>
                    {review.comment && <p className={styles.comment}>{review.comment}</p>}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className={styles.empty}>
              Ingen studenter har dømt denne vinen ennå. Bli den første!
            </p>
          )}
        </>
      )}
    </section>
  );
}
