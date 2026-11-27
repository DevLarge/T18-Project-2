import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { SearchForm } from '../ui/SearchForm';
import { LogoMark } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import styles from './Header.module.css';

interface HeaderProps {
  /** The landing and search pages have their own large search field, so it is hidden there. */
  showSearch?: boolean;
  /** The logged-in user, or null. From the login feature, through AppLayout. */
  user: { username: string } | null;
  /** True until we know who is logged in. */
  userLoading: boolean;
}

export function Header({ showSearch = true, user, userLoading }: HeaderProps) {
  const { key } = useLocation();
  const menuButton = useRef<HTMLButtonElement>(null);
  // The menu is open only on the page where it was opened, so every navigation closes it.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === key;

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpenedOn(null);
      menuButton.current?.focus();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  return (
    <header className={styles.header}>
      <div className={`container ${styles.inner}`}>
        <Link to="/" className={styles.brand}>
          <LogoMark />
          {/* Hidden (but still read) on medium screens, so the search field has room. */}
          <span className={showSearch ? styles.brandNameShort : undefined}>Kork &amp; Krone</span>
        </Link>

        {/* Only shown on narrow screens. On wide screens the search and the links are always visible. */}
        <button
          ref={menuButton}
          type="button"
          className={styles.menuButton}
          aria-expanded={open}
          aria-controls="header-menu"
          onClick={() => setOpenedOn(open ? null : key)}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
            <path
              d={open ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'}
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          Meny
        </button>

        <div id="header-menu" className={styles.menu} data-open={open}>
          {showSearch && (
            <div className={styles.search}>
              <SearchForm
                label="Søk etter vin"
                hideLabel
                size="sm"
                landmarkLabel="Søk i toppmenyen"
              />
            </div>
          )}

          <nav aria-label="Hovedmeny" className={styles.nav}>
            <ul>
              <li>
                <NavLink to="/sok" className={styles.navLink}>
                  Utforsk
                </NavLink>
              </li>
              <li>
                <NavLink to="/mine" className={styles.cta}>
                  <span className={styles.ctaPill}>Min side</span>
                </NavLink>
              </li>
              {/* Nothing until we know who is logged in, so the menu does not flicker. */}
              {!userLoading && (
                <li>
                  <NavLink to="/konto" className={styles.navLink}>
                    {user ? user.username : 'Logg inn'}
                  </NavLink>
                </li>
              )}
            </ul>
          </nav>

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
