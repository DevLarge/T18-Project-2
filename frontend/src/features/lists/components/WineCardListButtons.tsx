import { useWineList } from '../useWineList';
import { LIST_BUTTONS } from './listButtons';
import styles from './WineCardListButtons.module.css';

const ON_CARD = ['FAVOURITE', 'WANT_TO_TRY'] as const;

interface WineCardListButtonsProps {
  wineId: string;
  /** In the accessible name, so «Favoritt Origem Merlot» says which of the cards it belongs to. */
  wineName: string;
}

/**
 * The heart and the bookmark in the corner of a wine card. Icons only, to keep the cards calm, so
 * each button has an aria-label with the wine's name. «Har prøvd» is on the wine page, where
 * the user has read about the wine.
 */
export function WineCardListButtons({ wineId, wineName }: WineCardListButtonsProps) {
  const favourite = useWineList(wineId, 'FAVOURITE');
  const wantToTry = useWineList(wineId, 'WANT_TO_TRY');
  const states = { FAVOURITE: favourite, WANT_TO_TRY: wantToTry };
  const error = favourite.error ?? wantToTry.error;

  return (
    <>
      <div className={styles.actions}>
        {ON_CARD.map((list) => {
          const { label, Icon } = LIST_BUTTONS[list];
          const { isSaved, toggle } = states[list];
          return (
            <button
              key={list}
              type="button"
              className={styles.button}
              aria-pressed={isSaved}
              aria-label={`${label} ${wineName}`}
              onClick={toggle}
            >
              <Icon />
            </button>
          );
        })}
      </div>
      {/* Only in the DOM after a failure: an element with role="alert" is read when it appears. */}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </>
  );
}
