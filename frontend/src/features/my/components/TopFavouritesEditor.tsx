import { useEffect, useId, useRef, useState } from 'react';
import { useMutation } from '@apollo/client/react';
import { ErrorNotice } from '../../../components/ui/ErrorNotice';
import { classifyError } from '../../../lib/errors';
import { focusIfLost } from '../../../lib/focus';
import type { WineSummary } from '../../../lib/types';
import { useMyWineList } from '../../lists/api/useMyWineList';
import { SET_TOP_FAVOURITES_MUTATION } from '../api/topFavouritesMutation';
import { addWine, MAX_TOP_FAVOURITES, moveWine, removeWine } from '../topFavouritesDraft';
import styles from './TopFavouritesEditor.module.css';

interface TopFavouritesEditorProps {
  /** The top 4 as it is saved now, in order. */
  current: WineSummary[];
  onSaved: () => void;
  onCancel: () => void;
}

/**
 * Choosing the top 4 among the favourites, with buttons only: no drag and drop, so it works the
 * same with a keyboard, a screen reader, a switch or a finger. Nothing is saved before
 * «Lagre topp 4»; «Avbryt» leaves the top 4 as it was.
 *
 * Each change is read out in a live region. Focus stays on the button the user pressed, or, when
 * that button is gone, moves to the nearest one in the same list.
 */
export function TopFavouritesEditor({ current, onSaved, onCancel }: TopFavouritesEditorProps) {
  const [draft, setDraft] = useState(current);
  const [announcement, setAnnouncement] = useState('');
  const [saveError, setSaveError] = useState<unknown>(null);
  const favourites = useMyWineList('FAVOURITE');
  const [saveTop, { loading: saving }] = useMutation(SET_TOP_FAVOURITES_MUTATION);

  const id = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const draftRef = useRef<HTMLOListElement>(null);
  const choicesRef = useRef<HTMLUListElement>(null);
  /** Where focus goes after the next render, if the focused button was removed by it. */
  const focusAfterRender = useRef<(() => Element | null | undefined) | null>(null);

  // The editor replaces the top 4, like a new part of the page, so focus moves to its heading.
  useEffect(() => headingRef.current?.focus(), []);

  useEffect(() => {
    const find = focusAfterRender.current;
    if (!find) return;
    focusAfterRender.current = null;
    const target = find();
    if (target instanceof HTMLElement) focusIfLost(target);
  });

  const chosen = new Set(draft.map((wine) => wine.id));
  const choices = favourites.wines.filter((wine) => !chosen.has(wine.id));
  const full = draft.length >= MAX_TOP_FAVOURITES;

  // «Vis flere favoritter» disappears after the last page, so focus moves to the first new
  // favourite, as on the list pages.
  const firstNewChoice = useRef<number | null>(null);
  useEffect(() => {
    if (favourites.loadingMore || firstNewChoice.current === null) return;
    const index = firstNewChoice.current;
    firstNewChoice.current = null;
    const target = choicesRef.current?.children[index]?.querySelector('button');
    if (target) focusIfLost(target);
  }, [favourites.loadingMore, choices.length]);

  function loadMoreChoices() {
    firstNewChoice.current = choices.length;
    void favourites.loadMore();
  }

  /** The button with `action` in row `index` of a list, or in the row before it. */
  const button = (list: HTMLElement | null, index: number, action: string) =>
    list?.children[index]?.querySelector(`[data-action="${action}"]`) ??
    list?.children[index - 1]?.querySelector(`[data-action="${action}"]`);

  function move(index: number, by: -1 | 1) {
    const next = moveWine(draft, index, by);
    if (next === draft) return;
    setDraft(next);
    setAnnouncement(`${draft[index].name} er flyttet til plass ${index + by + 1}.`);
    // React may move the row in the page, and a moved element can lose focus.
    const action = by < 0 ? 'up' : 'down';
    focusAfterRender.current = () => button(draftRef.current, index + by, action);
  }

  function remove(index: number) {
    const wine = draft[index];
    setDraft(removeWine(draft, index));
    setAnnouncement(`${wine.name} er tatt ut av topp 4.`);
    focusAfterRender.current = () =>
      button(draftRef.current, index, 'remove') ?? headingRef.current;
  }

  function add(wine: WineSummary, index: number) {
    if (full) return;
    setDraft(addWine(draft, wine));
    setAnnouncement(`${wine.name} er lagt til på plass ${draft.length + 1}.`);
    focusAfterRender.current = () =>
      button(choicesRef.current, index, 'add') ?? button(draftRef.current, draft.length, 'remove');
  }

  async function save() {
    if (saving) return;
    setSaveError(null);
    try {
      await saveTop({ variables: { wineIds: draft.map((wine) => wine.id) } });
      onSaved();
    } catch (error) {
      setSaveError(error);
    }
  }

  return (
    <div className={styles.editor}>
      <h3 ref={headingRef} tabIndex={-1}>
        Endre topp 4
      </h3>
      <p className={styles.muted}>
        Velg opptil fire av favorittene dine, og sett dem i den rekkefølgen du vil.
      </p>

      <p role="status" className="sr-only">
        {announcement}
      </p>

      <h4 id={`${id}-draft`}>Din topp 4</h4>
      {draft.length === 0 ? (
        <p className={styles.muted}>Ingen viner valgt ennå.</p>
      ) : (
        <ol role="list" ref={draftRef} className={styles.rows} aria-labelledby={`${id}-draft`}>
          {draft.map((wine, index) => (
            <li key={wine.id} className={styles.row}>
              <span className={styles.place}>{index + 1}.</span>
              <span className={styles.name}>{wine.name}</span>
              {/* Layout only: the buttons of the row. */}
              <span className={styles.actions}>
                <RowButton
                  action="up"
                  label="Flytt opp"
                  wine={wine.name}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                />
                <RowButton
                  action="down"
                  label="Flytt ned"
                  wine={wine.name}
                  disabled={index === draft.length - 1}
                  onClick={() => move(index, 1)}
                />
                <RowButton
                  action="remove"
                  label="Ta ut"
                  wine={wine.name}
                  onClick={() => remove(index)}
                />
              </span>
            </li>
          ))}
        </ol>
      )}

      <h4 id={`${id}-choices`}>Favorittene dine</h4>
      {full && (
        <p id={`${id}-full`} className={styles.muted}>
          Topp 4 er full. Ta ut en vin for å legge til en annen.
        </p>
      )}
      {favourites.loading && <p className={styles.muted}>Laster favorittene …</p>}
      {favourites.error && favourites.wines.length === 0 && (
        <ErrorNotice
          message="Vi fikk ikke hentet favorittene dine."
          error={favourites.error}
          onRetry={favourites.refetch}
        />
      )}
      {!favourites.loading && choices.length === 0 && favourites.wines.length > 0 && (
        <p className={styles.muted}>Alle favorittene dine er med i topp 4.</p>
      )}
      {choices.length > 0 && (
        <ul role="list" ref={choicesRef} className={styles.rows} aria-labelledby={`${id}-choices`}>
          {choices.map((wine, index) => (
            <li key={wine.id} className={styles.row}>
              <span className={styles.name}>{wine.name}</span>
              <span className={styles.actions}>
                <RowButton
                  action="add"
                  label="Legg til"
                  wine={wine.name}
                  disabled={full}
                  describedBy={full ? `${id}-full` : undefined}
                  onClick={() => add(wine, index)}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
      {favourites.hasNextPage && (
        <p>
          <button
            type="button"
            className={styles.secondary}
            aria-disabled={favourites.loadingMore || undefined}
            onClick={loadMoreChoices}
          >
            {favourites.loadingMore ? 'Laster …' : 'Vis flere favoritter'}
          </button>
        </p>
      )}

      {saveError !== null && (
        <ErrorNotice
          message={
            // BAD_USER_INPUT: a wine is no longer a favourite, for example after a change in
            // another tab. Trying again cannot help, so the user is told what to do instead.
            classifyError(saveError) === 'badInput'
              ? 'Vi fikk ikke lagret topp 4: en av vinene er ikke lenger blant favorittene dine.'
              : 'Vi fikk ikke lagret topp 4.'
          }
          error={saveError}
          onRetry={save}
        />
      )}

      {/* Layout only: the two buttons that end the editing. */}
      <div className={styles.buttons}>
        <button
          type="button"
          className={styles.primary}
          aria-disabled={saving || undefined}
          onClick={() => void save()}
        >
          {saving ? 'Lagrer …' : 'Lagre topp 4'}
        </button>
        <button type="button" className={styles.secondary} onClick={onCancel}>
          Avbryt
        </button>
      </div>
    </div>
  );
}

interface RowButtonProps {
  action: 'up' | 'down' | 'remove' | 'add';
  label: string;
  /**
   * In the accessible name after the visible text, so «Flytt opp Origem Merlot» says which wine,
   * and voice control still finds the button by the words on it (WCAG 2.5.3). An aria-label, not
   * hidden text: browsers join hidden text to the visible text in different ways.
   */
  wine: string;
  disabled?: boolean;
  describedBy?: string;
  onClick: () => void;
}

/**
 * aria-disabled instead of disabled: a disabled button cannot have focus, so the focus would be
 * lost when a wine is moved to the top and its «Flytt opp» stops working.
 */
function RowButton({
  action,
  label,
  wine,
  disabled = false,
  describedBy,
  onClick,
}: RowButtonProps) {
  return (
    <button
      type="button"
      data-action={action}
      className={styles.rowButton}
      aria-label={`${label} ${wine}`}
      aria-disabled={disabled || undefined}
      aria-describedby={describedBy}
      onClick={() => {
        if (!disabled) onClick();
      }}
    >
      {label}
    </button>
  );
}
