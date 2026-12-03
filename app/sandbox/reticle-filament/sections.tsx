"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import RoanSection from "./roan-section";
import HowItWorks from "./how/how-it-works";
import { useStepSequence } from "./how/use-step-sequence";
import UnderstandDial, { BEAT_SECONDS } from "./understand-dial";
import styles from "./sections.module.css";

/**
 * The page below the hero, on the hero's content column (70vw, never under 1000px, centred):
 * what Healthier does for you (centred, the orb on its dial showing each point in turn), Alice's
 * case, and how it works.
 */
const POINTS = [
  "Healthier decodes every test and report across every system.",
  "Healthier does the most advanced research, surfacing new trials, treatments, and tests.",
  "Healthier gives you guidance to work with your care team.",
];

/** What Healthier does: the headline and the points centred, the orb on its dial showing each point in turn. As the hero, it clears the nav above it. */
export function Understand({ hero = false }: { hero?: boolean }) {
  const durations = useMemo(() => POINTS.map(() => BEAT_SECONDS * 1000), []);
  const [hovered, setHovered] = useState<number | null>(null);
  const [pointsRef, sequence] = useStepSequence(durations, hovered);
  const active = sequence.still ? 0 : sequence.active;
  const section = (
      <section className={`${styles.section} ${styles.understand}`} data-hero={hero || undefined} aria-labelledby="understand">
        {hero ? (
          // As the hero: the hero's own copy, centred: the word of trust, the headline, the line about Healthier and the two buttons.
          <div className={styles.heroCopy}>
            <p className={styles.trust}>
              <svg viewBox="0 0 12 28" width="10" height="23" aria-hidden="true">
                <path d="M6 3.2V26.6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M6.4 24.2C2.6 23.2 2.6 20.4 6 19.5C9.4 18.6 9.4 15.8 6 14.9C2.6 14 2.6 11.2 6 10.3C8.4 9.6 9.3 8 8.6 6.6" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                <ellipse cx="8.2" cy="5.5" rx="1.45" ry="1.05" transform="rotate(-28 8.2 5.5)" fill="currentColor" />
              </svg>
              <span>HIPAA-grade encryption</span>
            </p>
            <h1 id="understand" className={`${styles.headline} ${styles.centred}`}>
              <span>The entire world of clinical research,</span>
              <span>Put to work on your case.</span>
            </h1>
            <p className={styles.heroNote}>
              Healthier <span>finds the latest answers about your case, relevant clinical trials, and surfaces questions for your upcoming appointments.</span>
            </p>
            <div className={styles.heroActions}>
              <a href="/landing#case">
                <span>Get started</span>
              </a>
              <a href="/landing">
                <span>Learn more</span>
              </a>
            </div>
          </div>
        ) : (
          <h2 id="understand" className={`${styles.headline} ${styles.centred}`}>
            <span>Healthier helps you finally</span>
            <span>understand your case.</span>
          </h2>
        )}
        {hero ? (
          // As the hero, no points: the dial takes its turns through the three beats on its own.
          <div ref={pointsRef} className={styles.pointsWrap}>
            <UnderstandDial active={active} hero />
          </div>
        ) : (
          <UnderstandDial active={active} />
        )}
        {!hero && (
        <div ref={pointsRef} className={styles.pointsWrap}>
        <ol className={styles.points}>
          {POINTS.map((point, index) => (
            <li key={point} data-active={index === active || undefined}>
              <button
                type="button"
                onClick={() => setHovered(index)}
                onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(index)}
                onPointerLeave={() => setHovered((current) => (current === index ? null : current))}
              >
                <span className={styles.pointNumber}>{String(index + 1).padStart(2, "0")}</span>
                <span className={styles.pointText}>{point}</span>
                <span className={styles.pointProgress} aria-hidden="true">
                  <span style={{ transform: `scaleX(${index === active && !sequence.still ? Math.min(1, sequence.time / durations[index]) : index === active ? 1 : 0})` }} />
                </span>
              </button>
            </li>
          ))}
        </ol>
        </div>
        )}
      </section>
  );
  return hero ? <div className={styles.page}>{section}</div> : section;
}

export default function Sections({ orbHero = false }: { orbHero?: boolean }) {
  return (
    <div className={styles.page}>
      {/* Under the orb hero, Roan's first section (its pages, without the cascading lines); else what Healthier does. */}
      {orbHero ? <RoanSection lines={false} /> : <Understand />}

      {/* A case: Alice, in one card; her portrait on the left, her story on the right. */}
      <section className={styles.section} aria-labelledby="alice">
        <article className={styles.caseCard}>
          <figure className={styles.portrait}>
            <Image src="/sections/alice.png" alt="Alice, sitting on a red stool, smiling" width={797} height={641} sizes="(max-width: 900px) 100vw, 35vw" />
          </figure>
          <div className={styles.caseText}>
            <p className={styles.eyebrow}>Case study · Alice</p>
            <h2 id="alice" className={`${styles.headline} ${styles.caseHeadline}`}>
              Healthier surfaced a new test that qualified Alice for a clinical trial.
            </h2>
            <div className={styles.story}>
              <p>Alice was only a few days from her first chemotherapy infusion.</p>
              <p>Then she used Healthier, which surfaced a new trial with an urgent message to explore the option.</p>
              <p>
                Alice got screened and accepted into the trial. <span className={styles.ink}>Had Healthier not notified her, the coming chemotherapy infusion would have disqualified her.</span>
              </p>
            </div>
          </div>
        </article>
      </section>

      {/* How it works: three cards up. */}
      <section className={`${styles.section} ${styles.how}`} aria-labelledby="how">
        <h2 id="how" className={`${styles.headline} ${styles.centred}`}>
          <span>How Healthier works</span>
        </h2>
        <HowItWorks />
      </section>

      {/* Privacy: the headline, what it is held to, then three plain promises. */}
      <section className={`${styles.section} ${styles.privacy}`} aria-labelledby="privacy">
        <h2 id="privacy" className={styles.headline}>
          <span>Your health records</span>
          <span>always stay yours.</span>
        </h2>
        <ul className={styles.badges} aria-label="Security">
          <li>HIPAA grade encryption</li>
          <li>SOC2 certified</li>
        </ul>
        <ul className={styles.promises}>
          <li>
            <span>Your records and passwords</span>
            <span>are always encrypted.</span>
          </li>
          <li>
            <span>Your information is never</span>
            <span>shared with humans or AI.</span>
          </li>
          <li>
            <span>We cannot modify or delete records.</span>
          </li>
        </ul>
      </section>
    </div>
  );
}
