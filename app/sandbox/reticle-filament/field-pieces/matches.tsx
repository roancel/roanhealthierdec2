import { HEAD, Piece, Svg } from "./frame";
import { JAMES_GUIDANCE } from "./data";
import { GuidanceText } from "./guidance";
import { cropPolyline, hash1, ink, round, sampleArc, sampleQuad, type Point, type Rect } from "./geometry";

/*
 * The matching rings from D3's illustrations: the treatment circle (treatment-match.tsx), Alice's
 * cropped "your mutation" card (detached-match.tsx), the trial ring with dashes or nodes
 * (trial-match.tsx) and James's cropped trial card (trial-card.tsx). All at the landed frame: the
 * match drawn, the others at rest. Where D3 crops the drawing in a container, the lines are cut
 * at the container's edge (and where Healthier's card lay over them) instead of clipped.
 */

/* ================= Treatment circle ================= */
const TM_VIEW_R = 186;
const MATCH_LENGTH = 96;

/** treatment-match.tsx tickLength: random 14–52 by default, or a smooth wave across `range`. */
function tickLength(i: number, ticks: number, range?: readonly [number, number]) {
  if (range) {
    const a = (i / ticks) * Math.PI * 2;
    const wave = 0.6 * Math.sin(2 * a + 1.3) + 0.3 * Math.sin(5 * a + 0.4) + 0.1 * (hash1(i) * 2 - 1);
    const u = (wave + 1) / 2;
    return Math.round((range[0] + Math.min(1, Math.max(0, u)) * (range[1] - range[0])) * 10) / 10;
  }
  return Math.round((14 + hash1(i) * 32 + (i % 7 === 0 ? 6 : 0)) * 10) / 10;
}
/** Unit direction of tick i (clockwise from 12 o'clock). */
const tickDir = (i: number, ticks: number): Point => {
  const a = ((i / ticks) * 360 - 90) * (Math.PI / 180);
  return [Math.cos(a), Math.sin(a)];
};

/* ---- The full circle (TreatmentMatch defaults: 60 ticks, cascade down the left, landed). ---- */
const RING = 256;
const ringK = RING / (TM_VIEW_R * 2);
const TREATMENT = (() => {
  const ticks = 60;
  // cascade("left"): 11 steps counter-clockwise from tick 54; the last is the match.
  const match = (ticks - Math.round(ticks / 10) - (Math.max(3, Math.round((ticks * 11) / 60)) - 1) + ticks) % ticks;
  const start = 74 + 8;
  const at = (r: number, [dx, dy]: Point) => [round(RING / 2 + dx * r * ringK), round(RING / 2 + dy * r * ringK)];
  return {
    match,
    ticks: Array.from({ length: ticks }, (_, i) => {
      const length = i === match ? MATCH_LENGTH : tickLength(i, ticks);
      const [a, b] = [at(start, tickDir(i, ticks)), at(start + length, tickDir(i, ticks))];
      return { i, d: `M${a[0]} ${a[1]}L${b[0]} ${b[1]}` };
    }),
  };
})();

export const treatmentRingSize = { width: RING, height: RING };
export function TreatmentRing() {
  return (
    <Piece w={RING} h={RING}>
      <Svg w={RING} h={RING}>
        <circle cx={RING / 2} cy={RING / 2} r={round(74 * ringK)} style={{ fill: "none", stroke: "var(--ink)", strokeWidth: round(1.5 * ringK) }} />
        {/* Once matched, the other candidates recede to 30%. */}
        {TREATMENT.ticks.map(({ i, d }) =>
          i === TREATMENT.match ? null : <path key={i} d={d} style={{ fill: "none", stroke: ink(30), strokeWidth: round(3.4 * ringK), strokeLinecap: "round" }} />,
        )}
        <path d={TREATMENT.ticks[TREATMENT.match].d} style={{ fill: "none", stroke: "var(--accent)", strokeWidth: round(4.5 * ringK), strokeLinecap: "round" }} />
        <text x={RING / 2} y={RING / 2 - 4} textAnchor="middle">your mutation</text>
        <text x={RING / 2} y={RING / 2 + 10} textAnchor="middle" style={{ fill: "var(--ink)", fontWeight: 500, fontSize: 11 }}>KRAS G12C</text>
      </Svg>
    </Piece>
  );
}

/* ---- Alice's card (DetachedMatch with D's defaults): the circle scaled 3.4×, cropped. ---- */
const FRAME = { w: 512, h: 376 };
const FRAME_RECT: Rect = { x0: 0, y0: 0, x1: FRAME.w, y1: FRAME.h };
/** The drawing's box inside D3's 40px-padded container, and its scale to pixels. */
const ART = Math.min(FRAME.w, FRAME.h) - 80;
const ART_LEFT = (FRAME.w - ART) / 2;
const ART_TOP = (FRAME.h - ART) / 2;

const D = { scale: 3.4, x: 77, y: -53, cardX: -8, cardY: 66, cardWidth: 304 };
const D_VARIANT = { ticks: 184, lengthRange: [8, 76] as const, innerScale: 0.7 };

/** Where Healthier's card sat over the drawing; lines stop at it, as they went under the card. */
const cardHole = (cardX: number, cardY: number, cardWidth: number, textWidth: number): Rect => ({
  x0: -1e4,
  y0: (cardY / 100) * FRAME.h,
  x1: Math.max((cardX / 100) * FRAME.w + cardWidth, textWidth + 10),
  y1: 1e4,
});
/** The card's text, at its top padding (18), pulled in from past the frame's left edge. */
const cardText = (cardY: number) => round((cardY / 100) * FRAME.h + 18);

/** Your mutation: Alice's ring exactly as drawn in D3 (its scale, its lines and their lengths, longer on the left, its stroke, the match pointing where the card was), only not cropped: carried on round the whole circle. KRAS G12C in the middle. */
const LEFT_REACH = 0.3;
const YOURS_RING = (() => {
  const VIEW = TM_VIEW_R * 2;
  const v = D_VARIANT;
  const unit = D.scale * (ART / VIEW);
  // The match, as in D3: the line pointing at the card's centre, from where the ring's middle sat in the frame.
  const cx0 = ART_LEFT + (VIEW / 2 + (D.x / 100) * VIEW) * (ART / VIEW);
  const cy0 = ART_TOP + (VIEW / 2 + (D.y / 100) * VIEW) * (ART / VIEW);
  const tx = (D.cardX / 100) * FRAME.w + D.cardWidth / 2;
  const ty = (D.cardY / 100) * FRAME.h + 70;
  const angle = (Math.atan2(tx - cx0, -(ty - cy0)) * 180) / Math.PI;
  const match = Math.round(((((angle % 360) + 360) % 360) / 360) * v.ticks) % v.ticks;
  const innerR = round(74 * v.innerScale);
  const start = innerR + 8;
  const lengths = Array.from({ length: v.ticks }, (_, i) => {
    const reach = 1 + LEFT_REACH * Math.max(0, -Math.sin((i / v.ticks) * Math.PI * 2));
    return i === match ? MATCH_LENGTH : round(tickLength(i, v.ticks, v.lengthRange) * reach);
  });
  const stroke = round(0.6 * unit);
  // The box: the whole ring, its longest line just inside.
  const size = Math.ceil((start + Math.max(...lengths)) * unit + stroke + 2) * 2;
  const c = size / 2;
  const ticks = lengths.map((length, i) => {
    const [dx, dy] = tickDir(i, v.ticks);
    return { i, d: `M${round(c + dx * start * unit)} ${round(c + dy * start * unit)}L${round(c + dx * (start + length) * unit)} ${round(c + dy * (start + length) * unit)}` };
  });
  const inner = sampleArc(c, c, innerR * unit, 0, 360, 240).map(([x, y]) => `${round(x)} ${round(y)}`);
  return { size, ticks, match, inner: `M${inner.join("L")}Z`, stroke };
})();

export const detachedMatchSize = { width: YOURS_RING.size, height: YOURS_RING.size };
export function DetachedMatch() {
  const { size, ticks, match, inner, stroke } = YOURS_RING;
  return (
    <Piece w={size} h={size}>
      <Svg w={size} h={size}>
        <path d={inner} style={{ fill: "none", stroke: ink(26), strokeWidth: stroke }} />
        {ticks.map(({ i, d }) => (i === match ? null : <path key={i} d={d} style={{ fill: "none", stroke: ink(26), strokeWidth: stroke }} />))}
        <path d={ticks[match].d} style={{ fill: "none", stroke: "var(--accent)", strokeWidth: stroke }} />
        <text x={size / 2} y={size / 2 + 7} textAnchor="middle" style={{ fill: "var(--ink)", fontWeight: 500, fontSize: 20 }}>KRAS G12C</text>
      </Svg>
    </Piece>
  );
}

/* ================= Trial ring ================= */
const TR_C = 150;
const TR_R = 118;
const DASHES = 22;
const DASH_GAP = 0.34;
const SLOT = 360 / DASHES;
const BEND = 0.14;
type Curve = { a: Point; c: Point | null; b: Point };

function point(angle: number, r = TR_R): Point {
  const a = (angle * Math.PI) / 180;
  return [round(TR_C + Math.cos(a) * r), round(TR_C + Math.sin(a) * r)];
}
const dashIndex = (angle: number) => Math.round(((((angle + 90) % 360) + 360) % 360) / SLOT - 0.5 + DASHES) % DASHES;
const dashCenter = (index: number) => index * SLOT + SLOT / 2 - 90;
const snap = (angle: number) => dashCenter(dashIndex(angle));
const OPPOSITE = (i: number) => (i + DASHES / 2) % DASHES;

/** A chord bowed to the left of travel by 14% of its length. */
function chord(from: number, to: number): Curve {
  const [a, b] = [point(snap(from)), point(snap(to))];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(dx, dy) || 1;
  return { a, b, c: [round((a[0] + b[0]) / 2 + (dy / len) * len * BEND), round((a[1] + b[1]) / 2 - (dx / len) * len * BEND)] };
}
/** From a source: straight to the opposite dash, every other line bowing to its side of that spine. */
function spineCurve(from: number, to: number): Curve {
  const [a, b] = [point(dashCenter(from)), point(dashCenter(to))];
  if (to === OPPOSITE(from)) return { a, b, c: null };
  const o = point(dashCenter(OPPOSITE(from)));
  const [ax, ay] = [o[0] - a[0], o[1] - a[1]];
  const alen = Math.hypot(ax, ay) || 1;
  const [vx, vy] = [b[0] - a[0], b[1] - a[1]];
  const along = (vx * ax + vy * ay) / (alen * alen);
  const [sx, sy] = [vx - along * ax, vy - along * ay];
  const len = Math.hypot(vx, vy) || 1;
  let [nx, ny] = [vy / len, -vx / len];
  if (nx * sx + ny * sy > 0) [nx, ny] = [-nx, -ny];
  return { a, b, c: [round((a[0] + b[0]) / 2 + nx * len * BEND), round((a[1] + b[1]) / 2 + ny * len * BEND)] };
}

const MATCH_ANGLES = { from: 122, to: -28 };
const PATIENT_DASH = dashIndex(MATCH_ANGLES.from);
const MATCH_DASH = dashIndex(MATCH_ANGLES.to);
const NETWORK = [[1, 9], [4, 15], [19, 8], [11, 0], [6, 17]] as const;
const SEARCH_TARGETS = [16, 20, 2, 7, 21, 5];
const NODE_SOURCES = [
  { from: 5, to: [OPPOSITE(5), 10, 13, 20, 0] },
  { from: 19, to: [OPPOSITE(19), 2, 11, 14, 6] },
  { from: PATIENT_DASH, to: [OPPOSITE(PATIENT_DASH), 16, 18, 21, 6, 9] },
];
function sparseSourcePaths(patient: number): Curve[] {
  const sources = [(patient + 7) % DASHES, (patient + DASHES - 7) % DASHES, patient];
  return sources.flatMap((from) => {
    const o = OPPOSITE(from);
    return [o, (o + 3) % DASHES, (o + DASHES - 3) % DASHES].map((to) => spineCurve(from, to));
  });
}
const dashArc = (i: number) => {
  const start = i * SLOT + (SLOT * DASH_GAP) / 2 - 90;
  return [start, start + SLOT * (1 - DASH_GAP)] as const;
};

/** Ring pieces: D3's 300 view set at 256, the ring's outer edge kept just inside. */
const TR_SIZE = 256;
const trK = 116 / TR_R;
const toRing = ([x, y]: Point): Point => [round(TR_SIZE / 2 + (x - TR_C) * trK), round(TR_SIZE / 2 + (y - TR_C) * trK)];
const curveD = ({ a, c, b }: Curve) => {
  const [p, q, r] = [toRing(a), c && toRing(c), toRing(b)];
  return q ? `M${p[0]} ${p[1]}Q${q[0]} ${q[1]} ${r[0]} ${r[1]}` : `M${p[0]} ${p[1]}L${r[0]} ${r[1]}`;
};
const fromPatient = (c: Curve) => {
  const p = point(dashCenter(PATIENT_DASH));
  return c.a[0] === p[0] && c.a[1] === p[1];
};

/* ---- Dashes (TrialMatch defaults: the network layout) ---- */
const NETWORK_PATHS = [
  ...NETWORK.map(([from, to]) => chord(dashCenter(from), dashCenter(to))),
  ...SEARCH_TARGETS.map((target) => chord(dashCenter(PATIENT_DASH), dashCenter(target))),
];
export const trialRingSize = { width: TR_SIZE, height: TR_SIZE };
export function TrialRing() {
  const r = round(TR_R * trK);
  return (
    <Piece w={TR_SIZE} h={TR_SIZE}>
      <Svg w={TR_SIZE} h={TR_SIZE}>
        {NETWORK_PATHS.map((c, i) => <path key={i} d={curveD(c)} style={{ fill: "none", stroke: ink(fromPatient(c) ? 34 : 24), strokeWidth: 1.3 }} />)}
        <path d={curveD(chord(MATCH_ANGLES.from, MATCH_ANGLES.to))} style={{ fill: "none", stroke: "var(--accent)", strokeWidth: 2.6 }} />
        {Array.from({ length: DASHES }, (_, i) => {
          const [from, to] = dashArc(i).map((angle) => toRing(point(angle)));
          const lit = i === PATIENT_DASH || i === MATCH_DASH;
          return <path key={i} d={`M${from[0]} ${from[1]}A${r} ${r} 0 0 1 ${to[0]} ${to[1]}`} style={{ fill: "none", stroke: lit ? "var(--accent)" : ink(40), strokeWidth: 7 }} />;
        })}
      </Svg>
    </Piece>
  );
}

/* ---- Nodes (ring="nodes": three sources, straight spines) ---- */
const NODE_PATHS = NODE_SOURCES.flatMap((source) => source.to.map((to) => spineCurve(source.from, to)));
export const trialNodesSize = { width: TR_SIZE, height: TR_SIZE };
export function TrialNodes() {
  return (
    <Piece w={TR_SIZE} h={TR_SIZE}>
      <Svg w={TR_SIZE} h={TR_SIZE}>
        {NODE_PATHS.map((c, i) => <path key={i} d={curveD(c)} style={{ fill: "none", stroke: ink(fromPatient(c) ? 34 : 24), strokeWidth: 1.3 }} />)}
        <path d={curveD(spineCurve(PATIENT_DASH, MATCH_DASH))} style={{ fill: "none", stroke: "var(--accent)", strokeWidth: 2.6 }} />
        {Array.from({ length: DASHES }, (_, i) => {
          const [x, y] = toRing(point(dashCenter(i)));
          const lit = i === PATIENT_DASH || i === MATCH_DASH;
          return <circle key={i} cx={x} cy={y} r={round(6 * trK)} style={{ fill: lit ? "var(--accent)" : "var(--soft)" }} />;
        })}
      </Svg>
    </Piece>
  );
}

/* ---- James's card (TrialCard with its dial defaults): sparse sources, cropped at 1.7×. ---- */
const J = { scale: 1.7, x: 40, y: -11, width: FRAME.w, height: FRAME.h, cardX: -12, cardY: 60, cardWidth: 304 };
const JAMES_BODY = ["A clinical trial near Dallas is enrolling", "patients with your mutation. It's testing", "a drug designed to target it directly."];

/** trial-card.tsx highlightPair: the two visible dashes farthest apart; the lower is James's. */
function highlightPair() {
  const k = ART / 300;
  const inset = 14;
  const card = { x0: (J.cardX / 100) * J.width, x1: (J.cardX / 100) * J.width + J.cardWidth, y0: (J.cardY / 100) * J.height };
  const visible: { i: number; y: number }[] = [];
  for (let i = 0; i < DASHES; i++) {
    const a = (dashCenter(i) * Math.PI) / 180;
    const x = ART_LEFT + (150 + (J.x / 100) * 300 + J.scale * TR_R * Math.cos(a)) * k;
    const y = ART_TOP + (150 + (J.y / 100) * 300 + J.scale * TR_R * Math.sin(a)) * k;
    const inside = x > inset && x < J.width - inset && y > inset && y < J.height - inset;
    const underLabel = x < 300 && y < 90;
    const underCard = x > card.x0 - inset && x < card.x1 + inset && y > card.y0 - inset;
    if (inside && !underLabel && !underCard) visible.push({ i, y });
  }
  let best: [number, number] = [PATIENT_DASH, MATCH_DASH];
  let bestGap = -1;
  for (const p of visible) {
    for (const m of visible) {
      const gap = Math.min(Math.abs(p.i - m.i), DASHES - Math.abs(p.i - m.i));
      if (p.y > m.y && gap > bestGap) {
        bestGap = gap;
        best = [p.i, m.i];
      }
    }
  }
  return best;
}

const JAMES = (() => {
  const [patient, matched] = highlightPair();
  const k = ART / 300;
  const toCard = ([x, y]: Point): Point => [
    ART_LEFT + (TR_C + (J.x / 100) * 300 + J.scale * (x - TR_C)) * k,
    ART_TOP + (TR_C + (J.y / 100) * 300 + J.scale * (y - TR_C)) * k,
  ];
  const hole = cardHole(J.cardX, J.cardY, J.cardWidth, 245);
  const crop = (c: Curve) => cropPolyline(c.c ? sampleQuad(toCard(c.a), toCard(c.c), toCard(c.b), 48) : [toCard(c.a), toCard(c.b)], FRAME_RECT, [hole]);
  const source = point(dashCenter(patient));
  const center = toCard([TR_C, TR_C]);
  const r = TR_R * J.scale * k;
  return {
    paths: sparseSourcePaths(patient).map((c) => ({ d: crop(c), patient: c.a[0] === source[0] && c.a[1] === source[1] })),
    match: crop(spineCurve(patient, matched)),
    dashes: Array.from({ length: DASHES }, (_, i) => {
      const [from, to] = dashArc(i);
      return { d: cropPolyline(sampleArc(center[0], center[1], r, from, to, 16), FRAME_RECT, [hole]), lit: i === patient || i === matched };
    }),
    // Every line at Alice's on-screen weight (aliceLinePx of D's defaults).
    stroke: round((0.6 * ART * D.scale) / (TM_VIEW_R * 2)),
  };
})();

export const trialCardSize = { width: FRAME.w, height: HEAD + FRAME.h };
export function TrialCard() {
  const s = JAMES.stroke;
  return (
    <Piece w={trialCardSize.width} h={trialCardSize.height} title="Trial match" note="Clinical trial eligibility">
      <Svg w={FRAME.w} h={FRAME.h}>
        {JAMES.paths.map(({ d, patient }, i) => d && <path key={i} d={d} style={{ fill: "none", stroke: ink(patient ? 45 : 18), strokeWidth: s }} />)}
        {JAMES.match && <path d={JAMES.match} style={{ fill: "none", stroke: "var(--accent)", strokeWidth: s }} />}
        {JAMES.dashes.map(({ d, lit }, i) => d && <path key={i} d={d} style={{ fill: "none", stroke: lit ? "var(--accent)" : ink(22), strokeWidth: s }} />)}
      </Svg>
      <GuidanceText x={0} y={HEAD + cardText(J.cardY)} guidance={JAMES_GUIDANCE} body={JAMES_BODY} />
    </Piece>
  );
}
