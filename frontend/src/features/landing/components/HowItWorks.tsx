import type { ReactNode } from 'react';
import { CompareArt, RateArt, SearchArt } from './HowItWorksArt';
import styles from './HowItWorks.module.css';

const STEPS: { title: string; text: string; art: ReactNode }[] = [
  {
    title: 'Søk',
    text: 'Finn vin etter navn, drue, region, type eller hva du skal spise.',
    art: <SearchArt />,
  },
  {
    title: 'Sammenlign',
    text: 'Se fellesskapets vurderinger side om side med hva medstudenter mener.',
    art: <CompareArt />,
  },
  {
    title: 'Gi din dom',
    text: 'Gi vinen fra en halv til 5 stjerner, skriv en kort kommentar og hjelp neste student.',
    art: <RateArt />,
  },
];

/** A dashed arrow between two steps. It points down when the steps are stacked. */
function Arrow() {
  return (
    <svg
      className={styles.arrow}
      width="64"
      height="30"
      viewBox="0 0 64 30"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 20c14-14 36-16 52-4"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="2 7"
      />
      <path
        d="M47 9l10 8-12 3"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Explains the concept in three steps, so new users understand what the site is. */
export function HowItWorks() {
  return (
    <section className={`container ${styles.section}`} aria-labelledby="how-title">
      <h2 id="how-title" className={styles.title}>
        Slik fungerer Kork &amp; Krone
      </h2>
      <ol role="list" className={styles.steps}>
        {STEPS.map((step, i) => (
          <li key={step.title} className={styles.step}>
            {i > 0 && <Arrow />}
            <div className={styles.art}>{step.art}</div>
            <h3 className={styles.stepTitle}>
              <span className={styles.number}>{i + 1}</span> {step.title}
            </h3>
            <p className={styles.stepText}>{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
