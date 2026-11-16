import type { ReactNode } from 'react';
import styles from './EmptyState.module.css';

type EmptyIcon = 'search' | 'bottle' | 'signpost';

interface EmptyStateProps {
  icon: EmptyIcon;
  title: string;
  /** h1 when the empty state is the whole page, so focus after navigation has a heading. */
  titleAs?: 'h1' | 'h2' | 'p';
  /** Why it is empty and what the user can try. */
  children?: ReactNode;
  /** Links that get the user further. */
  actions?: ReactNode;
}

/** Decorative: the title says the same thing. */
function Icon({ icon }: { icon: EmptyIcon }) {
  const common = {
    viewBox: '0 0 24 24',
    'aria-hidden': true,
    focusable: false,
    className: styles.icon,
  } as const;

  switch (icon) {
    case 'search':
      return (
        <svg {...common}>
          <circle cx="10.5" cy="10.5" r="6" />
          <path d="M15 15l5 5M8 10.5h5" />
        </svg>
      );
    case 'bottle':
      return (
        <svg {...common}>
          <path d="M10 3h4v4.5c1.8 1 3 2.7 3 4.8V20a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-7.7c0-2.1 1.2-3.8 3-4.8z" />
          <path d="M10 14.5l4 3M14 14.5l-4 3" />
        </svg>
      );
    case 'signpost':
      return (
        <svg {...common}>
          <path d="M12 3v18M12 5h6l2 2.5-2 2.5h-6M12 12H6l-2 2.5L6 17h6" />
        </svg>
      );
  }
}

/**
 * A state with nothing to show, such as no search results or a page that does not exist.
 * Unlike an error, nothing went wrong, so it is not announced as an alert. It says why
 * the page is empty and gives the user somewhere to go.
 */
export function EmptyState({
  icon,
  title,
  titleAs: Title = 'p',
  children,
  actions,
}: EmptyStateProps) {
  return (
    <div className={styles.empty}>
      <Icon icon={icon} />
      {/* A page heading keeps the global h1 style, so every page title looks the same. */}
      <Title className={Title === 'h1' ? undefined : styles.title}>{title}</Title>
      {children && <div className={styles.text}>{children}</div>}
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  );
}
