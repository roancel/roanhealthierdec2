import { Piece, Svg } from "./frame";
import { CELL_NODES, CELL_ROUTES, CHROMOSOMES, RECHECK_RING } from "./data";
import { ink, round, transformPath } from "./geometry";

/*
 * Diagrams from D3: the case timeline's genome ring (illustrations/case-timeline.tsx, Figma
 * 656:1442) and the cell interface motif (cell-interface-card.tsx). Both static in D3 already.
 */

/* ---- Case timeline: chromosome ring, chr 12 and 17 marked, a re-check and a mutation. ---- */
const FRAME_W = 810.54;
const FRAME_H = 700;
const S = 540 / FRAME_W;
const TL = { w: 540, h: Math.ceil(FRAME_H * S) };
/** Frame percentages to pixels here. */
const px = (percent: number, of: number) => round((percent / 100) * of * S);
const CAP = 0.7;
const CHR = round(32 * S);
const LABEL = round(24 * S);

function Badge({ x, top, text, lit }: { x: number; top: number; text: string; lit?: boolean }) {
  const h = round(29 * S);
  const w = 23;
  const color = lit ? "var(--accent)" : "var(--soft)";
  return (
    <>
      <rect x={x} y={top} width={w} height={h} style={{ fill: "none", stroke: color, strokeWidth: 1 }} />
      <text x={round(x + w / 2)} y={round(top + (h + CHR * CAP) / 2)} textAnchor="middle" style={{ fill: lit ? "var(--accent)" : "var(--ink)", fontFamily: "'ABC Diatype', Helvetica, Arial, sans-serif", fontSize: CHR, letterSpacing: "-0.03em" }}>{text}</text>
    </>
  );
}

export const caseTimelineSize = { width: TL.w, height: TL.h };
export function CaseTimeline() {
  const sans = { fontFamily: "'ABC Diatype', Helvetica, Arial, sans-serif", letterSpacing: "-0.03em" };
  return (
    <Piece w={TL.w} h={TL.h}>
      <Svg w={TL.w} h={TL.h}>
        <circle cx={round((0.13637 * FRAME_W + 350) * S)} cy={round(350 * S)} r={round(349.5 * S)} style={{ fill: "none", stroke: ink(30), strokeWidth: 1 }} />
        {CHROMOSOMES.map(([fill, d], i) => (
          <path key={i} d={transformPath(d, S, px(14.88, FRAME_W), px(1.49, FRAME_H))} style={{ fill: fill === "black" ? ink(34) : ink(12) }} />
        ))}
        <path d={transformPath(RECHECK_RING, S, px(22.885, FRAME_W), px(41.3, FRAME_H))} style={{ fill: "var(--soft)" }} />
        <circle cx={round(px(30.741, FRAME_W) + 50 * S)} cy={round(px(63.541, FRAME_H) + 50 * S)} r={round(50 * S)} style={{ fill: "var(--accent)" }} />

        <text x={0} y={round(px(39.72, FRAME_H) + CHR * CAP)} style={{ ...sans, fill: "var(--ink)", fontSize: CHR }}>chr</text>
        <Badge x={px(6.169, FRAME_W)} top={px(39.292, FRAME_H)} text="12" />
        <text x={px(10.27, FRAME_W)} y={round(px(83.383, FRAME_H) + CHR * CAP)} style={{ ...sans, fill: "var(--ink)", fontSize: CHR }}>chr</text>
        <Badge x={px(16.439, FRAME_W)} top={px(82.955, FRAME_H)} text="17" lit />

        {/* Copied verbatim from the Figma frame, run-together label included. */}
        <text x={px(30.249, FRAME_W)} y={round(px(44.034, FRAME_H) + LABEL * CAP)} style={{ ...sans, fill: "var(--ink)", fontSize: LABEL }}>KRAS G12DERBB2</text>
        <text x={px(30.249, FRAME_W)} y={round(px(47.687, FRAME_H) + 11 * CAP + 2)}>re-check</text>
        <text x={px(45.017, FRAME_W)} y={round(px(68.382, FRAME_H) + LABEL * CAP)} style={{ ...sans, fill: "var(--ink)", fontSize: LABEL }}>KRAS G12D</text>
        <text x={px(45.017, FRAME_W)} y={round(px(72.034, FRAME_H) + 11 * CAP + 2)}>re-check</text>
      </Svg>
    </Piece>
  );
}

/* ---- Cell interface: an abstract T-cell recognition motif, 1px lines on a dot lattice. ---- */
const UNIT = 10.5;
const CELL = { w: 256, h: 246 };
/** Lattice units to pixels, the lattice's first point (2, 2) at (2, 2). */
const lat = (n: number) => round(2 + (n - 2) * UNIT);
const LATTICE = Array.from({ length: 25 * 24 }, (_, i) => [lat((i % 25) + 2), lat(Math.floor(i / 25) + 2)] as const);

export const cellInterfaceSize = { width: CELL.w, height: CELL.h };
export function CellInterface() {
  return (
    <Piece w={CELL.w} h={CELL.h}>
      <Svg w={CELL.w} h={CELL.h}>
        {LATTICE.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={0.75} style={{ fill: ink(24) }} />)}
        {CELL_ROUTES.map(({ tone, d }) => (
          <path key={tone} d={transformPath(d, UNIT, 2 - 2 * UNIT, 2 - 2 * UNIT)} style={{ fill: "none", stroke: tone === "accent" ? "var(--accent)" : "var(--ink)", strokeWidth: 1, strokeLinecap: "square" }} />
        ))}
        {CELL_NODES.map(([x, y]) => <circle key={`${x}-${y}`} cx={lat(x)} cy={lat(y)} r={0.9} style={{ fill: "var(--ink)" }} />)}
      </Svg>
    </Piece>
  );
}
