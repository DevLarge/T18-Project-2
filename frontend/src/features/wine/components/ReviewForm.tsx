import { useId, useState, type FormEvent } from 'react';
import { StarIcon } from '../../../components/ui/Stars';
import type { ReviewDraft } from '../api/useWineReviews';
import styles from './ReviewForm.module.css';

export const MAX_COMMENT_LENGTH = 500;
const STARS = [1, 2, 3, 4, 5];

interface ReviewFormProps {
  /** The user's saved review, or null if they have not reviewed the wine. */
  myReview: { rating: number; comment: string | null } | null;
  saving: boolean;
  onSave: (draft: ReviewDraft) => void;
  onDelete: () => void;
}

/** Stars and an optional comment. The stars are radio buttons, so they work with keyboard and screen readers. */
export function ReviewForm({ myReview, saving, onSave, onDelete }: ReviewFormProps) {
  const [rating, setRating] = useState<number | null>(myReview?.rating ?? null);
  const [comment, setComment] = useState(myReview?.comment ?? '');
  const commentId = useId();
  const countId = useId();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rating !== null) onSave({ rating, comment });
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <fieldset className={styles.stars}>
        <legend className={styles.legend}>{myReview ? 'Din dom' : 'Gi din dom'}</legend>
        <div className={styles.options}>
          {STARS.map((value) => (
            <label key={value} className={styles.option}>
              <input
                type="radio"
                name="rating"
                value={value}
                checked={rating === value}
                onChange={() => setRating(value)}
                className={styles.radio}
                required
              />
              {/* All stars up to the chosen one are filled, as users expect from a star rating. */}
              <StarIcon filled={rating !== null && value <= rating} size={32} />
              <span className="sr-only">{value} av 5 stjerner</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={styles.field}>
        <label htmlFor={commentId}>Kommentar (valgfritt)</label>
        <textarea
          id={commentId}
          className={styles.comment}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          maxLength={MAX_COMMENT_LENGTH}
          rows={3}
          aria-describedby={countId}
        />
        <p id={countId} className={styles.count}>
          {comment.length} av {MAX_COMMENT_LENGTH} tegn
        </p>
      </div>

      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={saving}>
          {myReview ? 'Oppdater dommen' : 'Lagre dommen'}
        </button>
        {myReview && (
          <button type="button" className={styles.secondary} disabled={saving} onClick={onDelete}>
            Slett dommen
          </button>
        )}
      </div>
    </form>
  );
}
