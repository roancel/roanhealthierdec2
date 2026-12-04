import { HEAD, Lines, Piece, Rule, Svg, styles } from "./frame";
import { RESEARCH_CALLOUTS, RESEARCH_DOTS, RESEARCH_DOTS_VIEW, type ResearchDotKind } from "./data";
import { ellipse, ink, keyframes, round, accent } from "./geometry";

/*
 * Dots from D3: Diane's research card (research-dots-card.tsx) and the DotGrid patterns
 * (dot-grid.tsx: merge, ripple, diagonal, search). The animated grids are settled at one moment
 * of their loop, computed from their CSS keyframes, so each shows its pattern mid-flight.
 */

/* ---- Research dots: papers read → trials evaluated → relevant trials, all stages shown. ---- */
const SPREAD = 1.12;
const DOT_R = 6;
const RD = (() => {
  const [cx, cy] = [RESEARCH_DOTS_VIEW.width / 2, RESEARCH_DOTS_VIEW.height / 2];
  const xs = RESEARCH_DOTS.map(([x]) => cx + (x - cx) * SPREAD);
  const ys = RESEARCH_DOTS.map(([, y]) => cy + (y - cy) * SPREAD);
  const [x0, y0] = [Math.min(...xs) - DOT_R, Math.min(...ys) - DOT_R];
  const k = 256 / (Math.max(...xs) + DOT_R - x0);
  return {
    dots: RESEARCH_DOTS.map(([, , kind], i) => ({ cx: round((xs[i] - x0) * k), cy: round((ys[i] - y0) * k), kind })),
    r: round(DOT_R * k),
    height: Math.ceil((Math.max(...ys) + DOT_R - y0) * k),
  };
})();
const DOT_FILL: Record<ResearchDotKind, string> = { read: ink(26), evaluated: ink(62), relevant: "var(--accent)" };
const ROW = 24;
const CALLOUTS_TOP = HEAD + RD.height + 16;
const FOOTER_TOP = CALLOUTS_TOP + RESEARCH_CALLOUTS.length * ROW + 12;

export const researchDotsSize = { width: 256, height: FOOTER_TOP + 13 };
export function ResearchDots() {
  return (
    <Piece w={researchDotsSize.width} h={researchDotsSize.height} title="Papers & trials" note="Case search">
      <Svg w={256} h={RD.height}>
        {RD.dots.map((dot, i) => <circle key={i} cx={dot.cx} cy={dot.cy} r={RD.r} style={{ fill: DOT_FILL[dot.kind] }} />)}
      </Svg>
      {/* The callouts, one a row between rules, each with its dots' colour. */}
      {[0, 1, 2, 3].map((i) => <Rule key={i} y={CALLOUTS_TOP + i * ROW} w={256} strength={i % 3 ? 9 : 14} />)}
      <Svg w={8} h={RESEARCH_CALLOUTS.length * ROW} style={{ position: "absolute", left: 0, top: CALLOUTS_TOP }}>
        {RESEARCH_CALLOUTS.map(({ kind }, i) => <circle key={kind} cx={4} cy={i * ROW + 12.5} r={4} style={{ fill: DOT_FILL[kind] }} />)}
      </Svg>
      <Lines
        x={16}
        y={CALLOUTS_TOP}
        leading={ROW}
        lines={RESEARCH_CALLOUTS.map(({ count, label }) => <><span className={styles.strong}>{count}</span> <span className={styles.soft}>{label}</span></>)}
      />
      <div className={styles.split} style={{ left: 0, top: FOOTER_TOP, width: 256, lineHeight: "13px" }}>
        <span className={styles.strong}>See the 9 trials</span>
        <span className={styles.soft}>Updated today</span>
      </div>
    </Piece>
  );
}

/* ---- DotGrid geometry: whole rows and columns, no card padding. ---- */
/** `inset`: room on every side for anything drawn past a dot (the search halo). */
function grid(columns: number, rows: number, size: number, width: number, inset = 0) {
  const gap = (width - inset * 2 - columns * size) / (columns - 1);
  return {
    gap,
    height: Math.ceil(inset * 2 + rows * size + (rows - 1) * gap),
    at: (x: number, y: number) => [round(inset + size / 2 + x * (size + gap)), round(inset + size / 2 + y * (size + gap))] as const,
  };
}
const cells = (columns: number, rows: number) => Array.from({ length: columns * rows }, (_, i) => [i % columns, Math.floor(i / columns)] as const);

/* ---- Merge: neighbours in pairs of rows meet halfway, joining into capsules, then part. ---- */
const MERGE = { columns: 14, rows: 7, size: 7, width: 540 };
const mergeGrid = grid(MERGE.columns, MERGE.rows, MERGE.size, MERGE.width);
/** Halfway through the loop: some pairs joined, some parting, some apart. */
const MERGE_AT = 0.5;
export const dotMergeSize = { width: MERGE.width, height: mergeGrid.height };
export function DotMerge() {
  const r = MERGE.size / 2;
  const reach = (mergeGrid.gap + MERGE.size * 0.3) / 2;
  return (
    <Piece w={dotMergeSize.width} h={dotMergeSize.height}>
      <Svg w={MERGE.width} h={mergeGrid.height}>
        {cells(MERGE.columns, MERGE.rows).map(([x, y]) => {
          const phase = ((x * 17 + Math.floor(y / 2) * 13) % 29) / 29;
          const direction = y === MERGE.rows - 1 && MERGE.rows % 2 === 1 ? 0 : y % 2 === 0 ? 1 : -1;
          // keyframes merge: rest until 12%, together 38–58%, apart again by 88%.
          const amount = keyframes([[0, 0], [0.12, 0], [0.38, 1], [0.58, 1], [0.88, 0], [1, 0]], MERGE_AT - phase);
          const [cx, cy] = mergeGrid.at(x, y);
          return <path key={`${x}-${y}`} d={ellipse(cx, cy + direction * reach * amount, r, r * (1 + 0.15 * amount))} style={{ fill: "var(--ink)" }} />;
        })}
      </Svg>
    </Piece>
  );
}

/* ---- Ripple and diagonal: a pulse (16% → 100% → 16%) passing across the grid. ---- */
const PULSE = { columns: 10, rows: 10, size: 5, width: 256 };
const pulseGrid = grid(PULSE.columns, PULSE.rows, PULSE.size, PULSE.width);
/** The moment the brightest wave sits about halfway across. */
const PULSE_AT = 0.22 + 0.65 * 0.55;
function Pulse({ phase }: { phase: (x: number, y: number) => number }) {
  return (
    <Piece w={PULSE.width} h={pulseGrid.height}>
      <Svg w={PULSE.width} h={pulseGrid.height}>
        {cells(PULSE.columns, PULSE.rows).map(([x, y]) => {
          const opacity = keyframes([[0, 0.16], [0.22, 1], [0.55, 0.16], [1, 0.16]], PULSE_AT - phase(x, y) * 0.65);
          const [cx, cy] = pulseGrid.at(x, y);
          return <circle key={`${x}-${y}`} cx={cx} cy={cy} r={PULSE.size / 2} style={{ fill: ink(opacity * 100) }} />;
        })}
      </Svg>
    </Piece>
  );
}
export const dotRippleSize = { width: PULSE.width, height: pulseGrid.height };
export function DotRipple() {
  const [mx, my] = [(PULSE.columns - 1) / 2, (PULSE.rows - 1) / 2];
  return <Pulse phase={(x, y) => Math.hypot(x - mx, y - my) / Math.hypot(mx, my)} />;
}
export const dotDiagonalSize = dotRippleSize;
export function DotDiagonal() {
  return <Pulse phase={(x, y) => (x + y) / (PULSE.columns + PULSE.rows - 2)} />;
}

/* ---- Search: a column sweep; matches light up and stay. Caught near the end of a pass. ---- */
const SEARCH = { columns: 28, rows: 16, size: 5, width: 540, matches: 7, column: 25 };
const searchGrid = grid(SEARCH.columns, SEARCH.rows, SEARCH.size, SEARCH.width, 3);
const HITS = (() => {
  const count = SEARCH.columns * SEARCH.rows;
  return new Set(Array.from({ length: SEARCH.matches }, (_, i) => Math.floor(((i + 0.5) * count) / SEARCH.matches) % count));
})();
export const dotSearchSize = { width: SEARCH.width, height: searchGrid.height };
export function DotSearch() {
  const r = SEARCH.size / 2;
  return (
    <Piece w={dotSearchSize.width} h={dotSearchSize.height}>
      <Svg w={SEARCH.width} h={searchGrid.height}>
        {cells(SEARCH.columns, SEARCH.rows).map(([x, y], i) => {
          const [cx, cy] = searchGrid.at(x, y);
          if (HITS.has(i) && x <= SEARCH.column) {
            // A match: full size, with its 3px halo at 15%.
            return (
              <g key={i}>
                <circle cx={cx} cy={cy} r={r + 1.5} style={{ fill: "none", stroke: accent(15), strokeWidth: 3 }} />
                <circle cx={cx} cy={cy} r={r} style={{ fill: "var(--accent)" }} />
              </g>
            );
          }
          return <circle key={i} cx={cx} cy={cy} r={r / 2} style={{ fill: ink(x === SEARCH.column ? 75 : 15) }} />;
        })}
      </Svg>
    </Piece>
  );
}
