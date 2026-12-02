import type { CSSProperties, ReactNode } from "react";
import { GENES, LABS, LITERATURE, NODULE, RECORDS, TREATMENT, TRIALS, type Row } from "./case-data";
import styles from "./case-type.module.css";

function Section({ title, note, area, children }: { title: string; note: string; area: string; children: ReactNode }) {
  return (
    <section className={styles.section} style={{ gridArea: area }} aria-labelledby={`${area}-title`}>
      <header className={styles.header}>
        <h2 id={`${area}-title`}>{title}</h2>
        <p title={note}>{note}</p>
      </header>
      {children}
    </section>
  );
}

/** Keeps hyphenated names whole, and a middle dot with what follows it. */
function whole(text: string) {
  return text.replace(/ · /g, " ·\u00a0").split(/(\S*[A-Za-z0-9]-[A-Za-z0-9]\S*|·\u00a0.+)/).map((part, i) => (i % 2 ? <span key={i} className={styles.whole}>{part}</span> : part));
}

function Rows({ rows }: { rows: Row[] }) {
  return (
    <dl className={styles.rows}>
      {rows.map(({ label, value, marked, notes }) => (
        <div key={label} className={styles.row} data-marked={marked}>
          <dt>{label}</dt>
          <dd>{whole(value)}</dd>
          {notes?.map((note) => (
            <dd key={note} className={styles.aside}>{whole(note)}</dd>
          ))}
        </div>
      ))}
    </dl>
  );
}

const CHART = { width: 310, height: 92, top: 18, bottom: 6, left: 4, right: 22 };

function NoduleChart() {
  const [least, most] = [10, 22];
  const points = NODULE.map((value, i) => ({
    value,
    x: CHART.left + (i / (NODULE.length - 1)) * (CHART.width - CHART.left - CHART.right),
    y: CHART.top + ((most - value) / (most - least)) * (CHART.height - CHART.top - CHART.bottom),
  }));
  const last = points[points.length - 1];
  return (
    <svg className={styles.chart} viewBox={`0 0 ${CHART.width} ${CHART.height}`} role="img" aria-label={`Left lung nodule: ${NODULE.join(", ")} millimetres`}>
      <polyline points={points.map(({ x, y }) => `${x},${y}`).join(" ")} />
      {points.map((point) => (
        <circle key={point.x} cx={point.x} cy={point.y} r="3" data-last={point === last} />
      ))}
      <text x={points[0].x + 9} y={points[0].y + 1}>22</text>
      <text x={points[1].x} y={points[1].y - 10} textAnchor="middle">12</text>
      <text x={points[4].x} y={points[4].y - 10} textAnchor="middle">14</text>
      <text x={last.x + 7} y={last.y + 4} data-last="true">19</text>
    </svg>
  );
}

/** Pinned, the four columns hold whatever the size of the window. */
const PINNED: CSSProperties = {
  display: "grid",
  gridTemplateAreas: `"records genes literature trials" "figure labs literature treatment"`,
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  gridTemplateRows: "auto 1fr",
};

export default function CaseComp({ pinned = false }: { pinned?: boolean }) {
  return (
    <div className={styles.comp}>
        <div className={styles.columns} style={pinned ? PINNED : undefined}>
          <Section area="records" title="Records" note="2,481 pages · 4 clinics"><Rows rows={RECORDS} /></Section>
          <Section area="figure" title="Fig. 2" note="Left lung nodule, mm"><NoduleChart /></Section>
          <Section area="genes" title="Genes & tissue" note="Specimen A2 · core biopsy"><Rows rows={GENES} /></Section>
          <Section area="labs" title="Labs" note="Last 12 months"><Rows rows={LABS} /></Section>
          <Section area="literature" title="Literature" note="312 studies read for this case">
            {LITERATURE.map(({ claim, source, marked }) => (
              <article key={claim} className={styles.claim} data-marked={marked}>
                <p>{claim}</p>
                <cite>{source}</cite>
              </article>
            ))}
          </Section>
          <Section area="trials" title="Trials" note="5,721 recruiting at US sites"><Rows rows={TRIALS} /></Section>
          <Section area="treatment" title="Treatment" note="Approved since Feb 2024"><Rows rows={TREATMENT} /></Section>
        </div>
      </div>
  );
}
