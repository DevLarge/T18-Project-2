import { Suspense, useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router';
import { ConnectionBanner } from './ConnectionBanner';
import { Footer } from './Footer';
import { Header } from './Header';
import { focusHeadingWhenReady } from '../../lib/focus';
import { RouteErrorBoundary } from './RouteErrorBoundary';
import { useLegacyWishlistImport } from '../../features/lists/useLegacyWishlistImport';
import styles from './AppLayout.module.css';

/**
 * Felles ramme for alle sider: hopp-til-innhold, header, main og footer.
 * Ved navigasjon i SPA-en flyttes fokus til sidens h1, slik at
 * skjermleserbrukere får beskjed om at siden har byttet (WCAG 2.4.3).
 */
export function AppLayout() {
  const { pathname } = useLocation();
  // A «Vil prøve» list from before login moves to the user once, whichever page they log in on.
  useLegacyWishlistImport();
  // Compared with the previous path instead of counting renders. StrictMode runs effects
  // twice in development, and a counter would then move focus on the very first load.
  const previousPathname = useRef(pathname);

  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    const main = mainRef.current;
    if (!main) return;
    return focusHeadingWhenReady(main);
  }, [pathname]);

  return (
    <>
      <a href="#main" className={styles.skipLink}>
        Hopp til hovedinnhold
      </a>
      <Header showSearch={pathname !== '/' && pathname !== '/sok'} />
      <ConnectionBanner />
      <main id="main" ref={mainRef} tabIndex={-1} className={styles.main}>
        <RouteErrorBoundary resetKey={pathname}>
          <Suspense
            fallback={
              <p className={`container ${styles.loading}`} role="status">
                Laster …
              </p>
            }
          >
            <Outlet />
          </Suspense>
        </RouteErrorBoundary>
      </main>
      <Footer />
    </>
  );
}
