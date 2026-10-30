import type { ReactNode } from 'react';
import { Link } from 'react-router';
import styles from './Chip.module.css';

interface ChipLinkProps {
  to: string;
  children: ReactNode;
  /** `onBrand` brukes på vinrød bakgrunn. */
  tone?: 'default' | 'onBrand';
}

/**
 * Chip som navigerer (forslag, kategorier, aktive filtre som lenker).
 * Det er en lenke – ikke en knapp – fordi den endrer side/URL.
 */
export function ChipLink({ to, children, tone = 'default' }: ChipLinkProps) {
  return (
    <Link to={to} className={`${styles.chip} ${styles[tone]}`}>
      {children}
    </Link>
  );
}
