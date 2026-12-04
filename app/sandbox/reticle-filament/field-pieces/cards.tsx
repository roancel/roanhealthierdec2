import { HEAD, Lines, Piece, Rule, styles } from "./frame";
import { KEYNOTE_177_PAPER, TRIAL_SCAN, TREATMENT_GUIDANCE } from "./data";

/*
 * Research cards from D3 as text on the sheet: the medical literature card (literature-card.tsx),
 * the registry scan (clinical-trial-card.tsx) and Healthier's guidance (guidance-card.tsx). No
 * card, squircle or tint: the header rule, hairlines and type carry them. Lines are broken by
 * hand, measured against the Diatype fonts, so every height is exact.
 */

/* ---- Literature: KEYNOTE-177 in the NEJM. ---- */
const PAPER = {
  title: ["Pembrolizumab in Microsatellite-", "Instability–High Advanced", "Colorectal Cancer"],
  summary: ["A randomized phase 3 comparison of", "first-line pembrolizumab and", "chemotherapy in 307 participants."],
};
const LIT = (() => {
  const journal = HEAD;
  const title = journal + 13 + 10;
  const authors = title + PAPER.title.length * 20 + 12;
  const summary = authors + 13 + 14;
  const rule = summary + PAPER.summary.length * 15 + 14;
  const citation = rule + 1 + 9;
  return { journal, title, authors, summary, rule, citation, height: citation + 2 * 15 };
})();

export const literatureSize = { width: 256, height: LIT.height };
export function Literature() {
  const p = KEYNOTE_177_PAPER;
  return (
    <Piece w={literatureSize.width} h={literatureSize.height} title="Research paper" note={String(p.year)}>
      <Lines x={0} y={LIT.journal} leading={13} lines={[p.journal]} className={styles.soft} />
      <Lines x={0} y={LIT.title} leading={20} lines={PAPER.title} className={styles.display} />
      <Lines x={0} y={LIT.authors} leading={13} lines={[p.authors]} className={styles.soft} />
      <Lines x={0} y={LIT.summary} leading={15} lines={PAPER.summary} />
      <Rule y={LIT.rule} w={256} strength={18} />
      <Lines x={0} y={LIT.citation} leading={15} lines={[p.citation, `DOI ${p.doi}`]} className={styles.soft} />
    </Piece>
  );
}

/* ---- Trial scan: identifier, biomarker, protocol; six records, all in view. ---- */
const SCAN_W = 540;
/** D3's columns: 1.15fr 1fr 1.15fr with 12 between. */
const FR = (SCAN_W - 24) / 3.3;
const SCAN_COLUMNS = [0, 1.15 * FR + 12, 2.15 * FR + 24].map((x) => Math.round(x * 10) / 10);
const SCAN_ROW = 24;
const SCAN_FIRST_RULE = HEAD + 13 + 8;

export const trialScanSize = { width: SCAN_W, height: SCAN_FIRST_RULE + 1 + TRIAL_SCAN.length * SCAN_ROW };
export function TrialScan() {
  const columns = [TRIAL_SCAN.map((t) => t.id), TRIAL_SCAN.map((t) => t.biomarker), TRIAL_SCAN.map((t) => t.protocol)];
  return (
    <Piece w={trialScanSize.width} h={trialScanSize.height} title="Trial scan" note="Illustrative registry records">
      {["Identifier", "Biomarker", "Protocol"].map((name, i) => (
        <Lines key={name} x={SCAN_COLUMNS[i]} y={HEAD} leading={13} lines={[name]} className={`${styles.soft} ${styles.strong}`} />
      ))}
      {TRIAL_SCAN.map((_, i) => <Rule key={i} y={SCAN_FIRST_RULE + i * SCAN_ROW} w={SCAN_W} strength={18} />)}
      {columns.map((cells, i) => <Lines key={i} x={SCAN_COLUMNS[i]} y={SCAN_FIRST_RULE + 1} leading={SCAN_ROW} lines={cells} />)}
    </Piece>
  );
}

/* ---- Guidance: TreatmentMatch's default card, title, body, ask and sources. ---- */
const GUIDE = {
  body: ["Drugs that target KRAS G12C, given", "with an anti-EGFR antibody, are", "approved for some colorectal cancers", "after prior chemotherapy."],
  ask: ["Ask your oncologist whether", "you qualify."],
};
const G = (() => {
  const title = HEAD;
  const body = title + 20 + 8;
  const ask = body + GUIDE.body.length * 18 + 6;
  const rule = ask + GUIDE.ask.length * 18 + 12;
  const meta = rule + 1 + 8;
  return { title, body, ask, rule, meta, height: meta + 13 };
})();

export const guidanceSize = { width: 256, height: G.height };
export function Guidance() {
  const g = TREATMENT_GUIDANCE;
  return (
    <Piece w={guidanceSize.width} h={guidanceSize.height} title="Possible match" note="Healthier">
      <Lines x={0} y={G.title} leading={20} lines={[g.title]} className={styles.display} />
      <Lines x={0} y={G.body} leading={18} lines={GUIDE.body} className={styles.body} />
      <Lines x={0} y={G.ask} leading={18} lines={GUIDE.ask} className={`${styles.body} ${styles.strong}`} />
      <Rule y={G.rule} w={256} strength={12} />
      <Lines x={0} y={G.meta} leading={13} lines={[g.meta]} className={styles.soft} />
    </Piece>
  );
}
