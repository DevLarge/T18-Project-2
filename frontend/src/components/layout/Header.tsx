import { Link, NavLink } from 'react-router';
import { useAuth } from '../../features/auth/AuthProvider';
import { SearchForm } from '../ui/SearchForm';
import { LogoMark } from './Logo';
import styles from './Header.module.css';

interface HeaderProps {
  /** Forsiden og søkesiden har egne store søkefelt, så headersøket skjules der. */
  showSearch?: boolean;
}

export function Header({ showSearch = true }: HeaderProps) {
  const { user, loading } = useAuth();

  return (
    <header className={styles.header}>
      <div className={`container ${styles.inner}`}>
        <Link to="/" className={styles.brand}>
          <LogoMark />
          <span>Kork &amp; Krone</span>
        </Link>

        {showSearch && (
          <div className={styles.search}>
            <SearchForm label="Søk etter vin" hideLabel landmarkLabel="Søk i toppmenyen" />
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
                Mine anmeldelser
              </NavLink>
            </li>
            {/* Nothing until we know who is logged in, so the menu does not flicker. */}
            {!loading && (
              <li>
                <NavLink to="/konto" className={styles.navLink}>
                  {user ? user.username : 'Logg inn'}
                </NavLink>
              </li>
            )}
          </ul>
        </nav>
      </div>
    </header>
  );
}