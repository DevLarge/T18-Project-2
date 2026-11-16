import { Suspense, useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router';
import { ConnectionBanner } from './ConnectionBanner';
import { Footer } from './Footer';
import { Header } from './Header';
import { focusHeadingWhenReady } from '../../lib/focus';
import { RouteErrorBoundary } from './RouteErrorBoundary';
import styles from './AppLayout.module.css';

/**
 * Felles ramme for alle sider: hopp-til-innhold, header, main og footer.
 * Ved navigasjon i SPA-en flyttes fokus til sidens h1, slik at
 * skjermleserbrukere får beskjed om at siden har byttet (WCAG 2.4.3).
 */
export function AppLayout() {
  const { pathname } = useLocation();
  const isFirstRender = useRef(true);

  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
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
