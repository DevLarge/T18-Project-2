import type { ReactNode } from 'react';
import { Link } from 'react-router';
import styles from './Section.module.css';

interface SectionProps {
  id: string;
  title: string;
  description?: string;
  /** Valgfri «Se alle»-lenke til høyre for overskriften. */
  more?: { to: string; label: string };
  children: ReactNode;
}

/** Felles seksjonsramme på forsiden: h2 + valgfri ingress og «se alle»-lenke. */
export function Section({ id, title, description, more, children }: SectionProps) {
  const titleId = `${id}-title`;
  return (
    <section className={`container ${styles.section}`} aria-labelledby={titleId}>
      <div className={styles.head}>
        <div>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          {description && <p className={styles.description}>{description}</p>}
        </div>
        {more && (
          <Link to={more.to} className={styles.more}>
            {more.label}
            <span aria-hidden="true"> →</span>
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
