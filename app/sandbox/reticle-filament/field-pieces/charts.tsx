import { HEAD, Piece, Svg, styles } from "./frame";
import { accent, hash2, ink, round } from "./geometry";

/*
 * Charts from D3: the signal-study whisker chart and the box grid (signal-chart.tsx), the survival
 * curves (illustrations/survival-chart.tsx) and the molecular profile match
 * (illustrations/profile-match.tsx). Each at its settled frame, in ink.
 */

/* ---- Whisker chart: SignalChart. 11 glyphs, range + estimate box, dashed centre line. ---- */
const WHISKER = { w: 540, h: 236 };
const MID = 122;
const BOX = 24;
/** D3 draws in a 480-wide view; widened to the sheet's 540 column, heights as they were. */
const WIDEN = WHISKER.w / 480;
const GLYPHS = Array.from({ length: 11 }, (_, i) => {
  const estimate = round(MID + (hash2(i, 4) - 0.5) * 44);
  const half = round(30 + hash2(i, 8) * 32);
  return {
    x: round((42 + i * ((438 - 42) / 10)) * WIDEN),
    mid: estimate,
    top: round(Math.max(30, estimate - half)),
    bottom: round(Math.min(212, estimate + half * (0.75 + hash2(i, 13) * 0.5))),
    // D3's grey on black (52–82% light at 72%), as ink strength on paper.
    strength: 34 + hash2(i, 21) * 36,
  };
});
/** The white wave that sweeps the boxes, caught on one of them. */
const WAVE = 6;

export const whiskerSize = { width: WHISKER.w, height: HEAD + WHISKER.h };
export function WhiskerChart() {
  return (
    <Piece w={whiskerSize.width} h={whiskerSize.height} title="Signal study" note="Fig. 01">
      <Svg w={WHISKER.w} h={WHISKER.h}>
        <path className={styles.faint} d={`M${round(24 * WIDEN)} ${MID}H${round(456 * WIDEN)}`} style={{ strokeDasharray: "3 5" }} />
        {GLYPHS.map((g, i) => (
          <g key={i}>
            <path d={`M${g.x - BOX / 2} ${g.top}H${g.x + BOX / 2}M${g.x - BOX / 2} ${g.bottom}H${g.x + BOX / 2}`} style={{ fill: "none", stroke: ink(g.strength), strokeWidth: 1.2 }} />
            <path d={`M${g.x} ${g.top}V${g.bottom}`} style={{ fill: "none", stroke: ink(g.strength), strokeWidth: 1.5 }} />
            <rect x={round(g.x - BOX / 2)} y={round(g.mid - BOX / 2)} width={BOX} height={BOX} style={{ fill: i === WAVE ? "var(--accent)" : "var(--ink)" }} />
          </g>
        ))}
      </Svg>
    </Piece>
  );
}

/* ---- Box grid: BoxGrid / BoxGridCard. Grouped columns of a cohort heatmap, at rest. ---- */
const GROUPS = [
  { columns: 10, density: 0.62, falloff: 0.1 },
  { columns: 5, density: 0.66, falloff: 0.1 },
  { columns: 1, density: 0.95, falloff: 0 },
  { columns: 5, density: 0.55, falloff: 0.12 },
  { columns: 4, density: 0.6, falloff: 0.1 },
];
const BOX_GRID = (() => {
  // D3's 480 square with 18 padding, then cropped to the grid and set at 256.
  const [pad, view, groupGap, fill, sparsity] = [18, 480, 12, 0.58, 0.55];
  const columns = GROUPS.reduce((n, group) => n + group.columns, 0);
  const pitch = (view - pad * 2 - groupGap * (GROUPS.length - 1)) / columns;
  const rows = Math.floor((view - pad * 2) / pitch);
  const k = 256 / (view - pad * 2);
  const inset = (pitch * (1 - fill)) / 2;
  const cells: { x: number; y: number; value: number }[] = [];
  let x = 0;
  let column = 0;
  for (const group of GROUPS) {
    for (let c = 0; c < group.columns; c++) {
      const colDensity = group.density * Math.exp(-group.falloff * c);
      for (let r = 0; r < rows; r++) {
        const rowDensity = 1 - (r / rows) * 0.5;
        if (hash2(column, r) < colDensity * rowDensity * sparsity) {
          const value = Math.min(1, hash2(r, column) * 0.8 + (c < 2 ? 0.25 : 0) + (r % 9 === 4 ? 0.15 : 0));
          cells.push({ x: round((x + inset) * k), y: round((r * pitch + inset) * k), value });
        }
      }
      x += pitch;
      column++;
    }
    x += groupGap;
  }
  return { cells, cell: round(pitch * fill * k), height: Math.ceil(rows * pitch * k) };
})();

export const boxGridSize = { width: 256, height: BOX_GRID.height };
export function BoxGrid() {
  return (
    <Piece w={boxGridSize.width} h={boxGridSize.height}>
      <Svg w={256} h={BOX_GRID.height}>
        {/* D3's shade (16–62% light on near-black) as ink strength. */}
        {BOX_GRID.cells.map((c, i) => <rect key={i} x={c.x} y={c.y} width={BOX_GRID.cell} height={BOX_GRID.cell} style={{ fill: ink(10 + c.value * 70) }} />)}
      </Svg>
    </Piece>
  );
}

/* ---- Survival: SurvivalChart. Two smooth curves from one start, one holding up longer. ---- */
const SURVIVAL = { w: 256, h: 104 };
/** D3's curves span x 36–410, y 92–238 of a 450 × 300 card; cropped to them here. */
const sk = (SURVIVAL.w - 4) / (410 - 36);
const curve = (points: number[]) => {
  const p = points.map((n, i) => round(2 + (n - (i % 2 ? 92 : 36)) * sk));
  return `M${p[0]} ${p[1]}C${p[2]} ${p[3]} ${p[4]} ${p[5]} ${p[6]} ${p[7]}`;
};
const HIGH = curve([36, 92, 150, 98, 236, 186, 410, 204]);
const LOW = curve([36, 92, 108, 128, 196, 226, 410, 238]);

export const survivalSize = { width: SURVIVAL.w, height: HEAD + SURVIVAL.h };
export function SurvivalCurves() {
  return (
    <Piece w={survivalSize.width} h={survivalSize.height} title="Outcomes" note="Cases like Mallory's">
      <Svg w={SURVIVAL.w} h={SURVIVAL.h}>
        <path d={LOW} style={{ fill: "none", stroke: ink(40), strokeWidth: 1.5 }} />
        <path d={HIGH} style={{ fill: "none", stroke: "var(--accent)", strokeWidth: 1.5 }} />
      </Svg>
    </Piece>
  );
}

/* ---- Profile match: ProfileMatch, landed. Your profile, then 7 patients; one matches. ---- */
const ROWS = 14;
const COLS = 7;
const MATCH = 4;
const CELL_H = 13;
const CELL_W = 22;
const GRID_X = 90;
const YOU = Array.from({ length: ROWS }, (_, r) => {
  const v = hash2(r, 7);
  return r >= 4 && r <= 8 ? 0.45 + v * 0.55 : v < 0.45 ? v * 0.3 : 0;
});
const GRID = Array.from({ length: COLS }, (_, c) =>
  Array.from({ length: ROWS }, (_, r) => {
    if (c === MATCH) return Math.max(0, Math.min(1, YOU[r] + (hash2(c, r) - 0.5) * 0.18));
    const v = hash2(c + 3, r + 11);
    return v < 0.52 ? v * 0.9 : 0;
  }),
);
/** No words: only the grids and the line between them. */
const PROFILE = { w: 256, h: ROWS * CELL_H };

export const profileMatchSize = { width: PROFILE.w, height: PROFILE.h };
export function ProfileMatch() {
  return (
    <Piece w={profileMatchSize.width} h={profileMatchSize.height}>
      <Svg w={PROFILE.w} h={PROFILE.h}>
        {YOU.map((v, r) => v > 0 && <rect key={r} x={0} y={r * CELL_H} width={CELL_W} height={CELL_H - 1} style={{ fill: ink(v * 85) }} />)}
        <path d={`M34 ${6.5 * CELL_H}H78`} style={{ fill: "none", stroke: ink(60), strokeWidth: 1.2 }} />
        {GRID.map((column, c) =>
          column.map((v, r) =>
            v > 0 ? (
              <rect key={`${c}-${r}`} x={GRID_X + c * (CELL_W + 2)} y={r * CELL_H} width={CELL_W} height={CELL_H - 1} style={{ fill: c === MATCH ? accent(v * 100) : ink(v * 85) }} />
            ) : null,
          ),
        )}
      </Svg>
    </Piece>
  );
}
