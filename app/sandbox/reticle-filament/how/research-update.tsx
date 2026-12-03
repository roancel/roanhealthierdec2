"use client";

import panel from "./records-working.module.css";
import brief from "./visit-brief.module.css";

/*
 * "Update you and your care team": Healthier keeps watching new research. The panel checks this
 * week's publications; papers relevant to your case arrive one by one (doc icon, title, where it
 * was published, "Relevant"), then a guidance-card footer: shared with you and Dr. Lee. Full size
 * from the start (rows wait as "checking"). Placeholder UI; titles are illustrative.
 */
const PAPERS = [
  { title: "KRAS G12C combo results", source: "ASCO 2026 abstract" },
  { title: "New phase 2 trial opens in Dallas", source: "ClinicalTrials.gov" },
  { title: "Updated colorectal guideline", source: "NCCN · v3.2026" },
];
const START = 700;
const STEP = 1300;
const FOUND = 700; // within each step: checking → found
const DONE = START + PAPERS.length * STEP;

export const researchUpdateTimeline = { duration: DONE + 2600, idle: 0, final: DONE + 600 };

function DocIcon() {
  return (
    <svg className={panel.icon} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 1.5h5l3 3V14.5H4z M9 1.5v3h3 M6 8h4 M6 10.5h4" />
    </svg>
  );
}

export function ResearchUpdate({ time: t }: { time: number }) {
  const done = t >= DONE;
  return (
    <div className={panel.stage} aria-hidden="true">
      <div className={panel.panel}>
        <div className={`${panel.header} ${brief.header}`}>
          <span className={panel.mark} />
          <span className={brief.titles}>
            <span className={done ? undefined : brief.working}>{done ? "3 new papers on your case" : "Checking this week's research…"}</span>
            <span className={brief.sub}>412 new publications scanned</span>
          </span>
        </div>
        <ul className={panel.rows}>
          {PAPERS.map((paper, index) => {
            const start = START + index * STEP;
            const state = t < start ? "next" : t < start + FOUND ? "active" : "done";
            return (
              <li key={paper.title} className={`${panel.row} ${brief.row}`} data-state={state}>
                <span className={panel.indicator} data-state={state} />
                <span className={panel.item}>
                  <DocIcon />
                  <span className={panel.label}>{state === "done" ? paper.title : state === "active" ? "Reading…" : ""}</span>
                  <span className={panel.status}>{state === "done" ? paper.source : state === "active" ? "Matching" : "Checking"}</span>
                </span>
              </li>
            );
          })}
        </ul>
        <div className={brief.footer} data-ready={done}>
          <span className={brief.action}>Shared with you and Dr. Lee</span>
          <span className={brief.meta}>Relevant to KRAS G12C</span>
        </div>
      </div>
    </div>
  );
}
