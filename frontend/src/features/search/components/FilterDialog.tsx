import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import styles from './FilterDialog.module.css';

interface FilterDialogProps {
  activeCount: number;
  /** The text on the closing button, for example «Vis 12 viner». */
  closeLabel: string;
  children: ReactNode;
}

/**
 * The filters on small screens. A native modal dialog traps focus, closes with
 * Escape and gives focus back to the button, so that does not have to be built by hand.
 */
export function FilterDialog({ activeCount, closeLabel, children }: FilterDialogProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (open) dialogRef.current?.showModal();
  }, [open]);

  const close = () => dialogRef.current?.close();

  return (
    <>
      <button
        type="button"
        className={styles.open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        Filtrer{activeCount > 0 && ` (${activeCount} valgt)`}
      </button>

      {open && (
        <dialog
          ref={dialogRef}
          className={styles.dialog}
          aria-labelledby={titleId}
          onClose={() => setOpen(false)}
        >
          <div className={styles.header}>
            <h2 id={titleId}>Filtrer</h2>
            <button type="button" className={styles.dismiss} onClick={close}>
              Lukk
            </button>
          </div>
          <div className={styles.body}>{children}</div>
          <div className={styles.footer}>
            <button type="button" className={styles.apply} onClick={close}>
              {closeLabel}
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}
