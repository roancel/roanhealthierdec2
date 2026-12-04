"use client";

import type { ReactNode } from "react";
import { GENES, LABS, LITERATURE, RECORDS, TREATMENT, TRIALS, type Row } from "./case-data";
import { BASELINE, NOTES, OUTCOMES, SEQUENCE } from "./field-data";
import { Adverse, DoseResponse, Forest, Nodule, Oncoprint, Survival, Swimmers, Volcano, Waterfall } from "./field-charts";
import { D3_PIECES } from "./field-pieces";
import { FIELD_DEFAULT, REST_DEFAULT, REST_IDS } from "./field-default";
import { setDefaultLayout, useLayout, type Layout, type Placement } from "./field-layout";
import styles from "./reticle-orbs.module.css";

function Block({ title, note, wide = false, children }: { title: string; note: string; wide?: boolean; children: ReactNode }) {
  return (
    <section style={{ width: wide ? 540 : 256 }}>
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

/** A piece the field composer can place: its own size (the sheet's blocks only know their width; they are as tall as they come out), and where it starts. */
export type ComposerPiece = { id: string; name: string; group: string; width: number; height?: number; render: () => ReactNode; start: Placement };

/** The sheet as it was: six columns 284 apart, 22 in. */
const column = (x: number) => 22 + x * 284;
const SHEET_GROUP = "Field (as it was)";
const sheet = (id: string, name: string, x: number, y: number, wide: boolean, render: () => ReactNode): ComposerPiece => ({ id, name, group: SHEET_GROUP, width: wide ? 540 : 256, render, start: { on: true, x: column(x), y, scale: 1 } });

const SHEET_PIECES: ComposerPiece[] = [
  sheet("records", "Records", 0, 70, false, () => <Block title="Records" note="2,481 pages · 4 clinics"><Rows rows={RECORDS} width={84} /></Block>),
  sheet("fig-2", "Fig. 2 · Nodule", 0, 410, false, () => <Block title="Fig. 2" note="Left lung nodule, mm"><Nodule /></Block>),
  sheet("labs", "Labs", 0, 592, false, () => <Block title="Labs" note="Last 12 months"><Rows rows={LABS} width={84} /></Block>),
  sheet("fig-7", "Fig. 7 · Adverse events", 0, 790, false, () => <Block title="Fig. 7" note="Adverse events, n = 274"><Adverse /></Block>),
  sheet("treatment", "Treatment", 0, 1034, false, () => <Block title="Treatment" note="Since Feb 2024"><Rows rows={TREATMENT} width={84} /></Block>),

  sheet("fig-1", "Fig. 1 · Progression-free", 1, 24, false, () => <Block title="Fig. 1" note="Progression-free, %"><Survival /></Block>),
  sheet("genes", "Genes & tissue", 1, 340, false, () => <Block title="Genes & tissue" note="Core biopsy"><Rows rows={GENES} width={92} /></Block>),
  sheet("literature", "Literature", 1, 638, false, () => <Block title="Literature" note="312 studies read"><Claims from={NOTES} /></Block>),
  sheet("fig-5", "Fig. 5 · Time on treatment", 1, 942, false, () => <Block title="Fig. 5" note="Time on treatment"><Swimmers /></Block>),

  sheet("fig-3", "Fig. 3 · Waterfall", 2, 40, true, () => <Block title="Fig. 3" note="Best change in target lesions, % · 36 people" wide><Waterfall /></Block>),
  sheet("table-2", "Table 2 · Outcomes", 2, 276, true, () => (
    <Block title="Table 2" note="Outcomes across 6 studies" wide><Table head={["Study", "Phase", "n", "ORR", "PFS, mo", "HR"]} rows={OUTCOMES} /></Block>
  )),
  sheet("fig-10", "Fig. 10 · Overall survival", 2, 474, false, () => <Block title="Fig. 10" note="Overall survival, %"><Survival /></Block>),
  sheet("fig-11", "Fig. 11 · Blood", 3, 474, false, () => <Block title="Fig. 11" note="Blood, log2 change"><Volcano /></Block>),
  sheet("fig-4", "Fig. 4 · Hazard ratios", 2, 760, true, () => <Block title="Fig. 4" note="Hazard ratio for progression, 95% CI" wide><Forest /></Block>),
  sheet("table-1", "Table 1 · Baseline", 2, 1038, true, () => (
    <Block title="Table 1" note="Baseline, by arm" wide><Table head={["Characteristic", "Combined", "Control", "p"]} rows={BASELINE} /></Block>
  )),

  sheet("resistance", "Literature · Resistance", 4, 28, false, () => <Block title="Literature" note="Resistance"><Claims from={LITERATURE.slice(0, 2)} /></Block>),
  sheet("fig-6", "Fig. 6 · Expression", 4, 366, false, () => <Block title="Fig. 6" note="Expression, log2 change"><Volcano /></Block>),
  sheet("exons", "Exons", 4, 646, false, () => <Block title="Exons" note="EGFR · MET"><Rows rows={SEQUENCE.map(([label, value]) => ({ label, value }))} width={44} /></Block>),
  sheet("fig-8", "Fig. 8 · Dose response", 4, 894, false, () => <Block title="Fig. 8" note="Viability by dose, nM"><DoseResponse /></Block>),
  sheet("notes", "Notes · Testing", 4, 1120, false, () => <Block title="Notes" note="Testing"><Claims from={LITERATURE.slice(3)} /></Block>),

  sheet("trials", "Trials", 5, 62, false, () => <Block title="Trials" note="5,721 recruiting"><Rows rows={TRIALS} width={72} /></Block>),
  sheet("fig-9", "Fig. 9 · Oncoprint", 5, 470, false, () => <Block title="Fig. 9" note="32 specimens"><Oncoprint /></Block>),
  sheet("guideline", "Guideline", 5, 712, false, () => <Block title="Guideline" note="Second line"><Claims from={LITERATURE.slice(2, 3)} /></Block>),
  sheet("table-3", "Table 3 · Panel", 5, 900, false, () => (
    <Block title="Table 3" note="Panel, variant share">
      <Table head={["Gene", "Change", "VAF"]} rows={[["EGFR", "E746_A750del", "38.2%"], ["TP53", "R273H", "31.0%"], ["MET", "CN 9.2", "–"], ["CDKN2A", "Loss", "–"], ["PIK3CA", "E545K", "2.1%"], ["CTNNB1", "S37F", "0.8%"], ["ARID1A", "Q1334del", "4.4%"], ["KEAP1", "G333C", "1.7%"]]} />
    </Block>
  )),
];

/** Diego's D3 pieces: out to begin with, each waiting in a spot of its own to be brought in. */
const D3: ComposerPiece[] = D3_PIECES.map((piece, k) => ({ ...piece, start: { on: false, x: 40 + (k % 5) * 330, y: 40 + Math.floor(k / 5) * 300, scale: 1 } }));

/** Everything the field composer can place, in its list's order; each starting where the field's layout has it (FIELD_DEFAULT), or out of it. */
export const FIELD_PIECES: ComposerPiece[] = [...SHEET_PIECES, ...D3].map((piece) => ({ ...piece, start: FIELD_DEFAULT[piece.id] ?? { ...piece.start, on: false } }));

setDefaultLayout({ ...Object.fromEntries(FIELD_PIECES.map((piece) => [piece.id, piece.start])), ...REST_DEFAULT } as Layout);

/** A piece at its place on the sheet: scaled from its top left (data-scale tells the print how much). */
export function PlacedPiece({ piece, at, className, children }: { piece: ComposerPiece; at: Placement; className?: string; children?: ReactNode }) {
  return (
    <div className={`${styles.placed} ${className ?? ""}`} data-scale={at.scale} data-piece={piece.id} style={{ left: at.x, top: at.y, width: piece.width, height: piece.height, transform: at.scale === 1 ? undefined : `scale(${at.scale})` }}>
      {piece.render()}
      {children}
    </div>
  );
}

/** The research field: whichever pieces are in, where the composer has put them. */
export default function ResearchSheet() {
  const layout = useLayout();
  return (
    <>
      {FIELD_PIECES.map((piece) => {
        const at = layout[piece.id] ?? piece.start;
        return at.on ? <PlacedPiece key={piece.id} piece={piece} at={at} /> : null;
      })}
      {/* The resting points, unseen: the largest orb finds them here, wherever the sheet is on the page. */}
      {REST_IDS.map((id, k) => {
        const at = layout[id] ?? REST_DEFAULT[id];
        return <i key={id} className={styles.restMark} data-rest={k + 1} style={{ left: at.x, top: at.y }} />;
      })}
    </>
  );
}
