"use client";

import styles from "./records-working.module.css";

/*
 * After Diego's D3 "Healthier gathers your records": a working window where record pulls tick
 * through, one done (fading out the top), one in progress, one up next. Record names are
 * illustrative placeholders. (D3 animated the rows with motion; here each row slides in with CSS.)
 */
type Icon = "doc" | "scan" | "note" | "dna" | "lab" | "pill";
const RECORDS: { id: string; icon: Icon; label: string; status: string }[] = [
  { id: "pathology", icon: "doc", label: "Pathology report", status: "Reading…" },
  { id: "ct", icon: "scan", label: "CT scan · chest & abdomen", status: "Comparing…" },
  { id: "notes", icon: "note", label: "Oncology visit notes", status: "Summarizing…" },
  { id: "genomic", icon: "dna", label: "Genomic panel results", status: "Matching…" },
  { id: "labs", icon: "lab", label: "Lab results · CEA trend", status: "Charting…" },
  { id: "meds", icon: "pill", label: "Treatment history", status: "Checking…" },
];
const STEP = 1700;

/** Timeline for the step sequence: four records tick through per turn. */
export const recordsTimeline = { duration: STEP * 4, idle: 0, final: STEP + 400 };

function RecordIcon({ icon }: { icon: Icon }) {
  const paths: Record<Icon, string> = {
    doc: "M4 1.5h5l3 3V14.5H4z M9 1.5v3h3 M6 8h4 M6 10.5h4",
    scan: "M2 5V2h3 M11 2h3v3 M14 11v3h-3 M5 14H2v-3 M5 8a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
    note: "M3 2.5h10v11H3z M5.5 5.5h5 M5.5 8h5 M5.5 10.5h3",
    dna: "M5 1.5c0 4 6 4 6 6.5s-6 2.5-6 6.5 M11 1.5c0 4-6 4-6 6.5s6 2.5 6 6.5 M6 4h4 M6 12h4",
    lab: "M6 1.5h4 M7 1.5v4l-4 7.5a1 1 0 0 0 1 1.5h8a1 1 0 0 0 1-1.5l-4-7.5v-4 M4.5 10.5h7",
    pill: "M3.2 9.8l6.6-6.6a2.6 2.6 0 0 1 3.7 3.7l-6.6 6.6a2.6 2.6 0 0 1-3.7-3.7z M6.5 6.5l3 3",
  };
  return (
    <svg className={styles.icon} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[icon]} />
    </svg>
  );
}

export function RecordsWorking({ time: t }: { time: number }) {
  const step = Math.floor(t / STEP);
  const n = RECORDS.length;
  const rows = [
    { record: RECORDS[(step - 1 + n) % n], state: "done" as const },
    { record: RECORDS[step % n], state: "active" as const },
    { record: RECORDS[(step + 1) % n], state: "next" as const },
  ];

  return (
    <div className={styles.stage} aria-hidden="true">
      <div className={styles.panel}>
        <div className={styles.header}>
          <span className={styles.mark} />
          <span>Healthier working…</span>
        </div>
        {/* Keyed by step, so each tick the rows come in afresh from below. */}
        <ul className={styles.rows} key={step}>
          {rows.map(({ record, state }) => (
            <li key={record.id} className={`${styles.row} ${styles.enter}`} data-state={state}>
              <span className={styles.indicator} data-state={state} />
              <span className={styles.item}>
                <RecordIcon icon={record.icon} />
                <span className={styles.label}>{record.label}</span>
                <span className={styles.status}>{state === "done" ? "Added" : state === "active" ? record.status : "Up next"}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
