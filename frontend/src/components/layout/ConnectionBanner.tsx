import { useEffect, useState } from 'react';
import { useApolloClient } from '@apollo/client/react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import styles from './ConnectionBanner.module.css';

/** How long «Du er på nett igjen» stays before the banner goes away. */
export const BACK_ONLINE_MS = 4000;

/**
 * Tells the user when the connection is lost, and when it comes back. On the way back,
 * every request that failed on the page is sent again, so the user does not have to find
 * each «Prøv igjen» button. Requests that worked are left alone.
 */
export function ConnectionBanner() {
  const online = useOnlineStatus();
  const client = useApolloClient();
  const [previous, setPrevious] = useState(online);
  const [backOnline, setBackOnline] = useState(false);

  // Updated during render instead of in an effect, so the text changes in the same paint.
  if (online !== previous) {
    setPrevious(online);
    setBackOnline(online);
  }

  useEffect(() => {
    if (!backOnline) return;

    void client
      .refetchQueries({
        include: 'active',
        onQueryUpdated: (query) => Boolean(query.getCurrentResult().error),
      })
      // A request that fails again shows its own error where it belongs.
      .catch(() => undefined);

    const timer = setTimeout(() => setBackOnline(false), BACK_ONLINE_MS);
    return () => clearTimeout(timer);
  }, [backOnline, client]);

  const text = !online
    ? 'Du er frakoblet. Vi henter det som mangler når nettet er tilbake.'
    : backOnline
      ? 'Du er på nett igjen.'
      : '';

  // The live region is always in the DOM, so screen readers announce every change (WCAG 4.1.3).
  return (
    <div
      role="status"
      className={text ? `${styles.banner} ${online ? styles.online : styles.offline}` : undefined}
    >
      {text && <p className="container">{text}</p>}
    </div>
  );
}
