import styles from './Footer.module.css';

export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <p className={styles.moderation}>
          <strong>Drikk med måte.</strong> Kork &amp; Krone handler om smak og deling av erfaringer
          – ikke om å drikke mer. Du må være over 18 år for å bruke tjenesten.
        </p>
        <p className={styles.source}>
          Vin- og fellesskapsdata fra{' '}
          <a href="https://github.com/rogerioxavier/X-Wines" rel="noopener noreferrer">
            X-Wines
          </a>{' '}
          (de Azambuja mfl., 2023, CC0). Studentdommer er gitt av brukerne av denne siden.
        </p>
        <p className={styles.small}>Et studentprosjekt i IT2810 Webutvikling ved NTNU.</p>
      </div>
    </footer>
  );
}
