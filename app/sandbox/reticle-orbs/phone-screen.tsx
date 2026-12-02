import type { Ref } from "react";
import styles from "./reticle-orbs.module.css";

const STEPS = [
  { label: "Getting your records ready", done: true },
  { label: "Reading studies, guidelines and trial registries", note: "123 sources read", done: true },
  { label: "Checking what we found against your records", active: true },
  { label: "Writing your report" },
];

const line = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Floating glass tabs, as iOS draws them now: the page runs on underneath. */
const TABS = [
  { label: "Brief", selected: true, icon: <><path d="M7 3.5h7l4 4v13H7z" {...line} /><path d="M14 3.5v4h4M10 12h5M10 15.5h5" {...line} /></> },
  { label: "Research", icon: <><path d="M3.5 5.5c3-1 5.8-.6 8.5 1.2v13c-2.7-1.8-5.5-2.2-8.5-1.2z" {...line} /><path d="M20.5 5.5c-3-1-5.8-.6-8.5 1.2v13c2.7-1.8 5.5-2.2 8.5-1.2z" {...line} /></> },
  { label: "Records", icon: <><path d="M3.5 7.5v11.5h17V9.5h-8.5l-2-2.5h-6.5z" {...line} /></> },
  { label: "Pulse", icon: <><path d="M3 12h4l2-5 3 10 2.5-7 1.5 2h5" {...line} /></> },
];

/** What the phone shows: drawn at the size of the phone in the sketch, 402 by 874, and scaled to fit. Names and figures are placeholders. */
export default function PhoneScreen({ ref }: { ref: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className={`${styles.device} ${styles.screen}`} aria-label="The Healthier app" role="img">
      <div className={styles.app}>
        <div className={styles.status}>
          <span>5:19</span>
          <i className={styles.island} />
          <span className={styles.signal}>
            <svg viewBox="0 0 18 12" width="18" height="12"><path d="M1 9h3v3H1zM6 6.5h3V12H6zM11 4h3v8h-3zM16 1h2v11h-2z" /></svg>
            <svg viewBox="0 0 16 12" width="16" height="12"><path d="M8 2.2c2.3 0 4.4.9 6 2.4l1.2-1.3A10.4 10.4 0 0 0 8 .4 10.4 10.4 0 0 0 .8 3.3L2 4.6a8.7 8.7 0 0 1 6-2.4Zm0 3.6c1.4 0 2.6.5 3.6 1.4l1.2-1.3A7 7 0 0 0 8 4a7 7 0 0 0-4.8 1.9l1.2 1.3c1-.9 2.2-1.4 3.6-1.4Zm0 3.6c.5 0 1 .2 1.3.5L8 11.4 6.7 9.9c.3-.3.8-.5 1.3-.5Z" /></svg>
            <i className={styles.battery} />
          </span>
        </div>
        <div className={styles.appTop}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logos/healthier-mark-blue.svg" width="54.54" height="31.5" alt="" />
          <span className={styles.avatar}>LM</span>
        </div>
        <div className={styles.brief}>
          <p className={styles.date}>Tuesday, Nov 10</p>
          <h2 className={styles.ready}><span>Lauren, </span>your research brief is ready.</h2>
          <p className={styles.prepared}>Prepared from <b>2,481 pages</b> of your records, checked against research through <b>Nov 7.</b></p>
        </div>
        <div className={styles.cardLine}>
          <span className={styles.count}>3</span>
          <p>Questions ready for Dr. Okafor<small>Your appointment is Thursday at 10:30.</small></p>
        </div>
        <div className={styles.cardFill}>
          <p className={styles.question}>“Which CAR-T option suits my high-risk myeloma best?”</p>
          <ul className={styles.steps}>
            {STEPS.map(({ label, note, done, active }) => (
              <li key={label} data-done={done || undefined} data-active={active || undefined}>
                <i />
                <span>{label}{note && <small>{note}</small>}</span>
              </li>
            ))}
          </ul>
          <i className={styles.stepsFade} />
          <div className={styles.buttons}>
            <span className={styles.primary}>Read your research brief</span>
            <span className={styles.secondary}>See how it was read</span>
          </div>
        </div>
        <nav className={styles.tabs}>
          <div className={styles.tabBar}>
            {TABS.map(({ label, icon, selected }) => (
              <span key={label} className={styles.tab} data-selected={selected || undefined}>
                <svg viewBox="0 0 24 24" width="26" height="26">{icon}</svg>
                {label}
              </span>
            ))}
          </div>
          <span className={styles.ask} aria-label="Ask Healthier">
            <svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 3.5c.6 4.4 2.6 6.9 7.5 8.5-4.9 1.6-6.9 4.1-7.5 8.5-.6-4.4-2.6-6.9-7.5-8.5 4.9-1.6 6.9-4.1 7.5-8.5Z" {...line} /></svg>
          </span>
        </nav>
        <i className={styles.home} />
      </div>
    </div>
  );
}
