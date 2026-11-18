import styles from './HowItWorks.module.css';

const STEPS = [
  {
    title: 'Søk',
    text: 'Finn vin etter navn, drue, region, type eller hva du skal spise.',
  },
  {
    title: 'Sammenlign',
    text: 'Se fellesskapets vurderinger side om side med hva medstudenter mener.',
  },
  {
    title: 'Gi din dom',
    text: 'Gi vinen 1 til 5 stjerner, skriv en kort kommentar og hjelp neste student.',
  },
];

/** Forklarer konseptet med én gang, slik at nye brukere skjønner hva siden er. */
export function HowItWorks() {
  return (
    <section className={`container ${styles.section}`} aria-labelledby="how-title">
      <h2 id="how-title" className={styles.title}>
        Slik fungerer Kork &amp; Krone
      </h2>
      <ol role="list" className={styles.steps}>
        {STEPS.map((step, i) => (
          <li key={step.title} className={styles.step}>
            <span className={styles.number} aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <h3 className={styles.stepTitle}>{step.title}</h3>
              <p className={styles.stepText}>{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
