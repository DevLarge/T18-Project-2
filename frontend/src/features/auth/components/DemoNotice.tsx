import { isDemoUser } from '../demo';
import styles from './DemoNotice.module.css';

/**
 * Tells the user that the demo account is shared, on «Min side» and /konto. Renders nothing for
 * other users. A plain paragraph, not a live region: it is there when the page opens.
 */
export function DemoNotice({ username }: { username: string | undefined }) {
  if (!isDemoUser(username)) return null;
  return (
    <p className={styles.notice}>
      <strong>Du er logget inn som demobruker.</strong> Kontoen deles med alle som tester siden, og
      listene er offentlige. Endringer du gjør kan andre se, og de kan bli tilbakestilt.
    </p>
  );
}
