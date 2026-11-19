import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Bottle } from '../../../components/ui/Bottle';
import type { WineSummary } from '../../../lib/types';
import { WINE_TYPES, wineTypeToken } from '../../../lib/wineTypes';
import { TopFavouritesEditor } from './TopFavouritesEditor';
import styles from './TopFavourites.module.css';

const PLACES = [1, 2, 3, 4] as const;

interface TopFavouritesProps {
  /** In the order the user chose, at most four. */
  wines: WineSummary[];
  hasFavourites: boolean;
}

/**
 * The top 4 as a showcase in its own frame, like a shelf of the four wines the user has picked
 * out: always four numbered places, so a place that is free shows that there is room for more.
 * «Endre topp 4» opens the editor in the same frame.
 */
export function TopFavourites({ wines, hasFavourites }: TopFavouritesProps) {
  const { pathname } = useLocation();
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState('');
  const editButton = useRef<HTMLButtonElement>(null);
  const backToButton = useRef(false);

  // After saving or cancelling, the editor is gone, so focus goes back to «Endre topp 4».
  useEffect(() => {
    if (editing || !backToButton.current) return;
    backToButton.current = false;
    editButton.current?.focus();
  }, [editing]);

  function stopEditing(result: string) {
    setMessage(result);
    backToButton.current = true;
    setEditing(false);
  }

  return (
    <section aria-labelledby="top-title" className={styles.frame}>
      {/* Layout only: the heading and the explanation on one line where there is room. */}
      <div className={styles.head}>
        <h2 id="top-title">Topp 4</h2>
        <p className={styles.intro}>Favorittene du har valgt ut.</p>
      </div>

      <p role="status" className="sr-only">
        {message}
      </p>

      {editing ? (
        <TopFavouritesEditor
          current={wines}
          onSaved={() => stopEditing('Topp 4 er lagret.')}
          onCancel={() => stopEditing('')}
        />
      ) : (
        <>
          <ol role="list" className={styles.places} aria-label="Topp 4 favoritter">
            {PLACES.map((place, index) => {
              const wine = wines[index];
              return (
                <li key={place} className={wine ? styles.place : `${styles.place} ${styles.free}`}>
                  {/* The number is text, so screen readers in Safari, which drop the numbers of a
                      list with role="list", still say which place it is. */}
                  <span className={styles.number}>{place}.</span>
                  {wine ? (
                    <>
                      <div
                        className={styles.visual}
                        style={{
                          ['--tile-bg' as string]: `var(--type-${wineTypeToken(wine.type)}-bg)`,
                        }}
                      >
                        <Bottle type={wine.type} size={110} />
                      </div>
                      <h3 className={styles.name}>
                        <Link
                          to={`/vin/${wine.id}`}
                          state={{ from: pathname }}
                          className={styles.link}
                        >
                          {wine.name}
                        </Link>
                      </h3>
                      <p className={styles.meta}>
                        {WINE_TYPES[wine.type].label} · {wine.winery}
                      </p>
                    </>
                  ) : (
                    <p className={styles.freeText}>Ledig plass</p>
                  )}
                </li>
              );
            })}
          </ol>

          {wines.length === 0 && (
            <p className={styles.explain}>
              {hasFavourites
                ? 'Du har ikke valgt topp 4 ennå. Velg dem med «Endre topp 4».'
                : 'Topp 4 velger du blant favorittene dine, og du har ingen ennå. Trykk på hjertet på en vin for å legge den til.'}
            </p>
          )}

          {hasFavourites && (
            <p>
              <button
                ref={editButton}
                type="button"
                className={styles.edit}
                onClick={() => {
                  setMessage('');
                  setEditing(true);
                }}
              >
                Endre topp 4
              </button>
            </p>
          )}
        </>
      )}
    </section>
  );
}
