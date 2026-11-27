import { Suspense, useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router';
import { ConnectionBanner } from '../components/layout/ConnectionBanner';
import { Footer } from '../components/layout/Footer';
import { Header } from '../components/layout/Header';
import { RouteErrorBoundary } from '../components/layout/RouteErrorBoundary';
import { useAuth } from '../features/auth/useAuth';
import { useLegacyWishlistImport } from '../features/lists/useLegacyWishlistImport';
import { focusHeadingWhenReady } from '../lib/focus';
import styles from './AppLayout.module.css';

/**
 * The frame shared by every page: skip link, header, main and footer.
 * On navigation, focus moves to the page's h1, so screen reader users
 * hear that the page has changed (WCAG 2.4.3).
 *
 * It is in app/ and not in components/, because it connects the features (login and lists)
 * to the shared header. Shared components get what they need from features through props.
 */
export function AppLayout() {
  const { pathname } = useLocation();
  const { user, loading } = useAuth();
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
      <Header
        showSearch={pathname !== '/' && pathname !== '/sok'}
        user={user}
        userLoading={loading}
      />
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
