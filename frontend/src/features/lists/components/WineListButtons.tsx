import type { WineListName } from '../../../lib/wineLists';
import { useAuth } from '../../auth/useAuth';
import { useWineList } from '../useWineList';
import { LIST_BUTTONS } from './listButtons';
import styles from './WineListButtons.module.css';

const ORDER: WineListName[] = ['FAVOURITE', 'WANT_TO_TRY', 'TRIED'];

interface WineListButtonsProps {
  wineId: string;
}

/**
 * The three list buttons on the wine page: «Favoritt», «Vil prøve» and «Har prøvd».
 * Each is a toggle button (aria-pressed) with a visible name, so screen readers say
 * «Favoritt, toggle button, pressed» and voice control can use the word on the button.
 */
export function WineListButtons({ wineId }: WineListButtonsProps) {
  const { user, loading } = useAuth();

  return (
    <div className={styles.wrapper}>
      {/* role="group" with a name tells screen readers that the three buttons belong together. */}
      <div role="group" aria-label="Lagre vinen i listene dine" className={styles.group}>
        {ORDER.map((list) => (
          <ListButton key={list} wineId={wineId} list={list} />
        ))}
      </div>
      {!loading && !user && (
        <p className={styles.hint}>Logg inn for å lagre vinen. Du kommer tilbake hit etterpå.</p>
      )}
    </div>
  );
}

function ListButton({ wineId, list }: { wineId: string; list: WineListName }) {
  const { isSaved, toggle, error } = useWineList(wineId, list);
  const { label, Icon } = LIST_BUTTONS[list];

  return (
    <>
      <button type="button" className={styles.button} aria-pressed={isSaved} onClick={toggle}>
        <Icon />
        {label}
      </button>
      {/* Only in the DOM after a failure: an element with role="alert" is read when it appears. */}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </>
  );
}
