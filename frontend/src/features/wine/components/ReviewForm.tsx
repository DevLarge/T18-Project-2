import { useId, useState, type FormEvent } from 'react';
import { StarIcon } from '../../../components/ui/Stars';
import { formatStars, starFill } from '../../../lib/stars';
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

/**
 * Half stars and an optional comment. Each star has two invisible radio buttons:
 * the left half gives half a star, the right half a whole star. The arrow keys move
 * through all ten values, and screen readers read «3,5 av 5 stjerner».
 */
export function ReviewForm({ myReview, saving, onSave, onDelete }: ReviewFormProps) {
  const [rating, setRating] = useState<number | null>(myReview?.rating ?? null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [comment, setComment] = useState(myReview?.comment ?? '');
  const [triedWithoutRating, setTriedWithoutRating] = useState(false);
  const commentId = useId();
  const countId = useId();

  // While the mouse is over the stars, they show what a click would give.
  const shown = hovered ?? rating;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rating !== null) onSave({ rating, comment });
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <fieldset className={styles.stars}>
        <legend className={styles.legend}>{myReview ? 'Din dom' : 'Gi din dom'}</legend>
        <div className={styles.options} onMouseLeave={() => setHovered(null)}>
          {STARS.map((star) => (
            <span key={star} className={styles.slot}>
              <StarIcon fill={starFill(star, shown)} size={32} />
              {[star - 0.5, star].map((value) => (
                <label
                  key={value}
                  className={value === star ? styles.right : styles.left}
                  onMouseEnter={() => setHovered(value)}
                >
                  <input
                    type="radio"
                    name="rating"
                    value={value}
                    checked={rating === value}
                    onChange={() => setRating(value)}
                    className={styles.radio}
                    required
                    onInvalid={() => setTriedWithoutRating(true)}
                    aria-invalid={triedWithoutRating && rating === null}
                  />
                  <span className="sr-only">{formatStars(value)} av 5 stjerner</span>
                </label>
              ))}
            </span>
          ))}
        </div>
        <p className={styles.chosen} aria-hidden="true">
          {shown === null ? 'Velg antall stjerner' : `${formatStars(shown)} av 5`}
        </p>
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
