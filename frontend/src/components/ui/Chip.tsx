import type { ReactNode } from 'react';
import { Link } from 'react-router';
import styles from './Chip.module.css';

interface ChipLinkProps {
  to: string;
  children: ReactNode;
  /** `onBrand` is used on a wine-red background. */
  tone?: 'default' | 'onBrand';
  /** Replaces the visible text for screen readers when it says too little on its own. */
  label?: string;
  onClick?: () => void;
}

/**
 * A chip that navigates (suggestions, categories, active filters as links).
 * It is a link, not a button, because it changes the page or the URL.
 */
export function ChipLink({ to, children, tone = 'default', label, onClick }: ChipLinkProps) {
  return (
    <Link to={to} aria-label={label} onClick={onClick} className={`${styles.chip} ${styles[tone]}`}>
      {children}
    </Link>
  );
}
