import type { ReactNode, Ref } from 'react';
import type { WineSummary } from '../../lib/types';
import { WineCard } from './WineCard';
import styles from './WineList.module.css';

interface WineListProps {
  wines: WineSummary[];
  headingLevel?: 'h2' | 'h3' | 'h4';
  label?: string;
  /** A numbered list (an ol element), for lists where the order means something, such as a top 4. */
  ordered?: boolean;
  /**
   * `grid` (default): as many columns as there is room for, for long lists.
   * `row`: four, two or one columns, for a short list of four wines, so it never ends with one
   * wine alone on a line.
   */
  layout?: 'grid' | 'row';
  ref?: Ref<HTMLUListElement>;
  /** The buttons on each card. The pages use `wineCardActions` from features/lists. */
  renderActions?: (wine: WineSummary) => ReactNode;
}

/**
 * Wine cards in a grid: one, two or three columns depending on the available width.
 *
 * role="list" is not redundant: Safari and VoiceOver stop treating a list without bullets
 * (list-style: none) as a list, so «list, 24 items» is never read. The same goes for the
 * other lists without bullets in the app. Lists inside <nav> keep their role.
 */
export function WineList({
  wines,
  headingLevel,
  label,
  ordered = false,
  layout = 'grid',
  ref,
  renderActions,
}: WineListProps) {
  const className = layout === 'row' ? `${styles.grid} ${styles.row}` : styles.grid;
  const items = wines.map((wine) => (
    <li key={wine.id}>
      <WineCard wine={wine} headingLevel={headingLevel} actions={renderActions?.(wine)} />
    </li>
  ));

  return ordered ? (
    <ol role="list" className={className} aria-label={label}>
      {items}
    </ol>
  ) : (
    <ul role="list" ref={ref} className={className} aria-label={label}>
      {items}
    </ul>
  );
}
