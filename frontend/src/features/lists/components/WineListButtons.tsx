import { useId, useState } from 'react';
import { InfoIcon } from '../../../components/ui/InfoIcon';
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
 *
 * A small «Slik virker listene» button under them shows how «Vil prøve» and «Har prøvd» work
 * together, because that is not obvious from the buttons alone: «Har prøvd» takes the wine off
 * «Vil prøve», but a tried wine can go back on «Vil prøve» (to taste it again), and is then on
 * both lists. The note is hidden until asked for, to keep the page calm. See docs/api.md#rules.
 */
export function WineListButtons({ wineId }: WineListButtonsProps) {
  const { user, loading } = useAuth();
  const noteId = useId();
  const [showNote, setShowNote] = useState(false);

  return (
    <div className={styles.wrapper}>
      {/* role="group" with a name tells screen readers that the three buttons belong together. */}
      <div role="group" aria-label="Lagre vinen i listene dine" className={styles.group}>
        {ORDER.map((list) => (
          <ListButton key={list} wineId={wineId} list={list} />
        ))}
      </div>
      {/* A disclosure button, like «Vis alle» in the filters: aria-expanded says if it is open. */}
      <button
        type="button"
        className={styles.infoToggle}
        aria-expanded={showNote}
        aria-controls={noteId}
        onClick={() => setShowNote((shown) => !shown)}
      >
        <InfoIcon />
        Slik virker listene
      </button>
      <p id={noteId} className={styles.note} hidden={!showNote}>
        «Har prøvd» tar vinen av «Vil prøve». Vil du smake den igjen, kan du legge den på «Vil
        prøve» på nytt. Da står den på begge listene.
      </p>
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
