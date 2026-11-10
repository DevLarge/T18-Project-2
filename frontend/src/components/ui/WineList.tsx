import type { Ref } from 'react';
import type { WineSummary } from '../../lib/types';
import { WineCard } from './WineCard';
import styles from './WineList.module.css';

interface WineListProps {
  wines: WineSummary[];
  headingLevel?: 'h2' | 'h3' | 'h4';
  label?: string;
  ref?: Ref<HTMLUListElement>;
}

/** Wine cards in a grid: one, two or three columns depending on the available width. */
export function WineList({ wines, headingLevel, label, ref }: WineListProps) {
  return (
    <ul ref={ref} className={styles.grid} aria-label={label}>
      {wines.map((wine) => (
        <li key={wine.id}>
          <WineCard wine={wine} headingLevel={headingLevel} />
        </li>
      ))}
    </ul>
  );
}
