import type { ReactNode } from "react";
import { GENES, LABS, LITERATURE, RECORDS, TREATMENT, TRIALS, type Row } from "./case-data";
import { BASELINE, NOTES, OUTCOMES, SEQUENCE } from "./field-data";
import { Adverse, DoseResponse, Forest, Nodule, Oncoprint, Survival, Swimmers, Volcano, Waterfall } from "./field-charts";
import styles from "./research-field.module.css";

function Block({ title, note, x, y, wide = false, children }: { title: string; note: string; x: number; y: number; wide?: boolean; children: ReactNode }) {
  // Six columns, and nothing in the middle of the middle two.
  return (
    <section className={styles.block} style={{ left: 22 + x * 284, top: y, width: wide ? 540 : 256 }}>
      <header className={styles.header}><h2>{title}</h2><p>{note}</p></header>
      {children}
    </section>
  );
}

function Rows({ rows, width }: { rows: Row[]; width: number }) {
  return (
    <dl className={styles.rows}>
      {rows.map(({ label, value, marked, notes }) => (
        <div key={label} className={styles.row} data-marked={marked} style={{ gridTemplateColumns: `${width}px 1fr` }}>
          <dt>{label}</dt>
          <dd>{value}</dd>
          {notes?.map((note) => <dd key={note} className={styles.aside}>{note}</dd>)}
        </div>
      ))}
    </dl>
  );
}

function Claims({ from }: { from: { claim: string; source: string; marked?: boolean }[] }) {
  return from.map(({ claim, source, marked }) => (
    <article key={claim} className={styles.claim} data-marked={marked}><p>{claim}</p><cite>{source}</cite></article>
  ));
}

function Table({ head, rows }: { head: string[]; rows: readonly (readonly string[])[] }) {
  return (
    <table className={styles.table}>
      <thead><tr>{head.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
      <tbody>{rows.map(([name, ...cells]) => <tr key={name}><th scope="row">{name}</th>{cells.map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}</tbody>
    </table>
  );
}

export default function ResearchSheet() {
  return (
    <>
      <Block title="Records" note="2,481 pages · 4 clinics" x={0} y={70}><Rows rows={RECORDS} width={84} /></Block>
      <Block title="Fig. 2" note="Left lung nodule, mm" x={0} y={410}><Nodule /></Block>
      <Block title="Labs" note="Last 12 months" x={0} y={592}><Rows rows={LABS} width={84} /></Block>
      <Block title="Fig. 7" note="Adverse events, n = 274" x={0} y={790}><Adverse /></Block>
      <Block title="Treatment" note="Since Feb 2024" x={0} y={1034}><Rows rows={TREATMENT} width={84} /></Block>

      <Block title="Fig. 1" note="Progression-free, %" x={1} y={24}><Survival /></Block>
      <Block title="Genes & tissue" note="Core biopsy" x={1} y={340}><Rows rows={GENES} width={92} /></Block>
      <Block title="Literature" note="312 studies read" x={1} y={638}><Claims from={NOTES} /></Block>
      <Block title="Fig. 5" note="Time on treatment" x={1} y={942}><Swimmers /></Block>

      <Block title="Fig. 3" note="Best change in target lesions, % · 36 people" x={2} y={40} wide><Waterfall /></Block>
      <Block title="Table 2" note="Outcomes across 6 studies" x={2} y={276} wide>
        <Table head={["Study", "Phase", "n", "ORR", "PFS, mo", "HR"]} rows={OUTCOMES} />
      </Block>
      <Block title="Fig. 10" note="Overall survival, %" x={2} y={474}><Survival /></Block>
      <Block title="Fig. 11" note="Blood, log2 change" x={3} y={474}><Volcano /></Block>
      <Block title="Fig. 4" note="Hazard ratio for progression, 95% CI" x={2} y={760} wide><Forest /></Block>
      <Block title="Table 1" note="Baseline, by arm" x={2} y={1038} wide>
        <Table head={["Characteristic", "Combined", "Control", "p"]} rows={BASELINE} />
      </Block>

      <Block title="Literature" note="Resistance" x={4} y={28}><Claims from={LITERATURE.slice(0, 2)} /></Block>
      <Block title="Fig. 6" note="Expression, log2 change" x={4} y={366}><Volcano /></Block>
      <Block title="Exons" note="EGFR · MET" x={4} y={646}><Rows rows={SEQUENCE.map(([label, value]) => ({ label, value }))} width={44} /></Block>
      <Block title="Fig. 8" note="Viability by dose, nM" x={4} y={894}><DoseResponse /></Block>
      <Block title="Notes" note="Testing" x={4} y={1120}><Claims from={LITERATURE.slice(3)} /></Block>

      <Block title="Trials" note="5,721 recruiting" x={5} y={62}><Rows rows={TRIALS} width={72} /></Block>
      <Block title="Fig. 9" note="32 specimens" x={5} y={470}><Oncoprint /></Block>
      <Block title="Guideline" note="Second line" x={5} y={712}><Claims from={LITERATURE.slice(2, 3)} /></Block>
      <Block title="Table 3" note="Panel, variant share" x={5} y={900}>
        <Table head={["Gene", "Change", "VAF"]} rows={[["EGFR", "E746_A750del", "38.2%"], ["TP53", "R273H", "31.0%"], ["MET", "CN 9.2", "–"], ["CDKN2A", "Loss", "–"], ["PIK3CA", "E545K", "2.1%"], ["CTNNB1", "S37F", "0.8%"], ["ARID1A", "Q1334del", "4.4%"], ["KEAP1", "G333C", "1.7%"]]} />
      </Block>
    </>
  );
}
