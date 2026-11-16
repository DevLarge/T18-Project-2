import type { ReactNode } from 'react';
import { Link } from 'react-router';
import styles from './Chip.module.css';

interface ChipLinkProps {
  to: string;
  children: ReactNode;
  /** `onBrand` brukes på vinrød bakgrunn. */
  tone?: 'default' | 'onBrand';
  /** Replaces the visible text for screen readers when it says too little on its own. */
  label?: string;
  onClick?: () => void;
}

/**
 * Chip som navigerer (forslag, kategorier, aktive filtre som lenker).
 * Det er en lenke – ikke en knapp – fordi den endrer side/URL.
 */
export function ChipLink({ to, children, tone = 'default', label, onClick }: ChipLinkProps) {
  return (
    <Link
      to={to}
      aria-label={label}
      onClick={onClick}
      className={`${styles.chip} ${styles[tone]}`}
    >
      {children}
    </Link>
  );
}
