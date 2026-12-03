"use client";

import { useMemo, useState } from "react";
import { PortalConnect, portalTimeline } from "./portal-connect";
import { RecordsWorking, recordsTimeline } from "./records-working";
import { ResearchUpdate, researchUpdateTimeline } from "./research-update";
import { Squircle } from "./squircle";
import { useStepSequence } from "./use-step-sequence";
import styles from "./how.module.css";

/**
 * How Healthier works: three up, a UI card each with its label below, starting from the step cards
 * in Diego's D3 prototype (portal connect, records working, research update). The cards take turns
 * playing, each with a progress line under it; hovering one plays it.
 */
const STEPS = [
  { label: "Connect your records.", note: "Sign in to the patient portals you already use, like MyChart, Cerner and Athena.", timeline: portalTimeline, render: (t: number) => <PortalConnect time={t} /> },
  { label: "We read your entire history.", note: "Every report, scan, note and result, brought together and read.", timeline: recordsTimeline, render: (t: number) => <RecordsWorking time={t} /> },
  { label: "We research your case.", note: "New papers, trials and approvals that bear on your case, as they come out.", timeline: researchUpdateTimeline, render: (t: number) => <ResearchUpdate time={t} /> },
];

export default function HowItWorks() {
  const durations = useMemo(() => STEPS.map((step) => step.timeline.duration), []);
  const [hovered, setHovered] = useState<number | null>(null);
  const [ref, sequence] = useStepSequence(durations, hovered);
  return (
    <div ref={ref} className={styles.row}>
      {STEPS.map((step, index) => {
        const active = !sequence.still && index === sequence.active;
        const time = sequence.still ? step.timeline.final : active ? sequence.time : step.timeline.idle;
        return (
          <article
            key={step.label}
            className={styles.step}
            data-active={active || undefined}
            onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(index)}
            onPointerLeave={() => setHovered((current) => (current === index ? null : current))}
          >
            <Squircle className={styles.card} cornerRadius={28}>
              <div className={styles.media}>{step.render(time)}</div>
            </Squircle>
            <span className={styles.progress} aria-hidden="true">
              <span style={{ transform: `scaleX(${active ? Math.min(1, sequence.time / step.timeline.duration) : 0})` }} />
            </span>
            <h3 className={styles.label}>{step.label}</h3>
            <p className={styles.note}>{step.note}</p>
          </article>
        );
      })}
    </div>
  );
}
