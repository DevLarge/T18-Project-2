import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Stars } from '../../../components/ui/Stars';
import { ErrorNotice } from '../../../components/ui/ErrorNotice';
import { Skeleton } from '../../../components/ui/Skeleton';
import { classifyError, ERROR_DETAILS } from '../../../lib/errors';
import { focusIfLost } from '../../../lib/focus';
import { formatAuthor, formatRatingSummary, formatRelativeTime } from '../../../lib/format';
import { useAuth } from '../../auth/useAuth';
import { useWineReviews, type ReviewChange, type ReviewDraft } from '../api/useWineReviews';
import { RatingDistribution } from './RatingDistribution';
import { ReviewForm } from './ReviewForm';
import styles from './StudentReviews.module.css';

interface StudentReviewsProps {
  wineId: string;
  /** Can be set in tests for stable relative times. */
  now?: Date;
}

/** The text for the live region after a save or delete, with the reason when it failed. */
function describeChange(change: ReviewChange, done: string, failed: string): string {
  return change.ok ? done : `${failed} ${ERROR_DETAILS[classifyError(change.error)]}`;
}

/** All ratings of one wine, the students' average, the user's own review and the newest reviews. */
export function StudentReviews({ wineId, now }: StudentReviewsProps) {
  const {
    students,
    reviews,
    distribution,
    myReview,
    hasData,
    loading,
    error,
    refetch,
    save,
    remove,
    saving,
  } = useWineReviews(wineId);
  const { user, loading: checkingLogin } = useAuth();
  const location = useLocation();
  const [message, setMessage] = useState('');
  const formArea = useRef<HTMLDivElement>(null);
  const changed = useRef(false);

  // The buttons are disabled while saving, and the form is built again after the first
  // save and after a delete. Both drop the focus, so it goes back to the submit button
  // once the result is in the live region.
  useEffect(() => {
    if (saving || !message || !changed.current) return;
    changed.current = false;
    focusIfLost(formArea.current?.querySelector<HTMLElement>('button[type="submit"]'));
  }, [saving, message]);

  async function handleSave(draft: ReviewDraft) {
    changed.current = true;
    setMessage('');
    setMessage(
      describeChange(await save(draft), 'Dommen er lagret.', 'Vi fikk ikke lagret dommen.'),
    );
  }

  async function handleDelete() {
    changed.current = true;
    setMessage('');
    setMessage(
      describeChange(await remove(), 'Dommen er slettet.', 'Vi fikk ikke slettet dommen.'),
    );
  }

  return (
    <section className={styles.section} aria-labelledby="students-title">
      <h2 id="students-title">Vurderinger</h2>

      {/*
       * Outside every condition, so this element is never replaced. A live region that
       * is removed and built again is not announced by screen readers.
       */}
      <p role="status" className={styles.message}>
        {message}
      </p>

      {/* Only on the first load. A later fetch keeps the content, so focus stays where it is. */}
      {loading && !hasData && <Skeleton rows={1} tall={false} />}

      {/* A failed fetch after the first one keeps the content; the live region reports the failure. */}
      {error && !hasData && (
        <ErrorNotice
          message="Vi fikk ikke hentet dommene akkurat nå."
          error={error}
          onRetry={refetch}
        />
      )}

      {hasData && (
        <>
          <RatingDistribution distribution={distribution} />
          <h3 id="student-reviews-title" className={styles.subtitle}>
            Studentenes dommer
          </h3>

          <p className={styles.summary}>
            {formatRatingSummary(students ?? { average: null, count: 0 }, {
              singular: 'dom',
              plural: 'dommer',
            })}
          </p>

          {/* Nothing until we know who is logged in, so the login prompt does not flash. */}
          {!checkingLogin &&
            (user ? (
              // A new key resets the form when the review is first saved or deleted.
              // The wrapper lets focus go back to the submit button after a save or delete.
              <div ref={formArea}>
                <ReviewForm
                  key={myReview?.id ?? 'new'}
                  myReview={myReview}
                  saving={saving}
                  onSave={handleSave}
                  onDelete={handleDelete}
                />
              </div>
            ) : (
              <p className={styles.login}>
                {/* The account page sends the user back here after logging in. */}
                <Link to="/konto" state={{ from: location.pathname + location.search }}>
                  Logg inn for å gi din dom
                </Link>
              </p>
            ))}

          {reviews.length > 0 ? (
            <ol role="list" className={styles.list} aria-labelledby="student-reviews-title">
              {reviews.map((review) => (
                <li key={review.id} className={styles.review}>
                  <Stars value={review.rating} size={18} />{' '}
                  <div className={styles.body}>
                    <p className={styles.meta}>
                      {formatAuthor(review.author)} ·{' '}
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
