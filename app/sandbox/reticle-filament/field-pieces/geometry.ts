/** Shared maths for the D3 field pieces: rounding, the sources' seeded hashes, path and clipping helpers. */

export type Point = [number, number];
export type Rect = { x0: number; y0: number; x1: number; y1: number };

/** Two decimals, so server and browser trig print identical markup. */
export const round = (n: number) => Math.round(n * 100) / 100;

/** signal-chart / profile-match hash. */
export const hash2 = (a: number, b: number) => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

/** treatment-match hash. */
export const hash1 = (i: number) => {
  const n = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return n - Math.floor(n);
};

/** Ink, or the accent, at a share of its strength: the only way greys are made here. */
export const ink = (percent: number) => `color-mix(in srgb, var(--ink) ${Math.round(percent)}%, transparent)`;
export const accent = (percent: number) => `color-mix(in srgb, var(--accent) ${Math.round(percent)}%, transparent)`;

/** CSS ease-in-out (cubic-bezier(.42, 0, .58, 1)), for settling a keyframe at a given moment. */
export function easeInOut(t: number) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const bez = (u: number, a: number, b: number) => 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (bez(mid, 0.42, 0.58) < t) lo = mid;
    else hi = mid;
  }
  return bez((lo + hi) / 2, 0, 1);
}

/** A value along CSS keyframes ([offset 0–1, value]), each step eased in-out, as the browser would. */
export function keyframes(frames: readonly (readonly [number, number])[], progress: number) {
  const p = ((progress % 1) + 1) % 1;
  for (let i = 1; i < frames.length; i++) {
    const [o1, v1] = frames[i];
    const [o0, v0] = frames[i - 1];
    if (p <= o1) return o1 === o0 ? v1 : v0 + (v1 - v0) * easeInOut((p - o0) / (o1 - o0));
  }
  return frames[frames.length - 1][1];
}

/**
 * Rewrites an absolute SVG path (M L H V C S Q T A Z) as scale-then-translate, so a source drawn
 * under a transform can be printed with plain coordinates.
 */
export function transformPath(d: string, scale: number, tx: number, ty: number) {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? [];
  const out: string[] = [];
  let command = "";
  let i = 0;
  const x = (n: string) => round(Number(n) * scale + tx);
  const y = (n: string) => round(Number(n) * scale + ty);
  const s = (n: string) => round(Number(n) * scale);
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) {
      command = tokens[i++];
      out.push(command);
      if (command === "Z" || command === "z") continue;
    }
    switch (command) {
      case "H":
        out.push(`${x(tokens[i++])}`);
        break;
      case "V":
        out.push(`${y(tokens[i++])}`);
        break;
      case "A":
        out.push(`${s(tokens[i])} ${s(tokens[i + 1])} ${tokens[i + 2]} ${tokens[i + 3]} ${tokens[i + 4]} ${x(tokens[i + 5])} ${y(tokens[i + 6])}`);
        i += 7;
        break;
      default: {
        // M L T take one pair, Q S two, C three.
        const pairs = command === "C" ? 3 : command === "Q" || command === "S" ? 2 : 1;
        const list: string[] = [];
        for (let k = 0; k < pairs; k++) {
          list.push(`${x(tokens[i])} ${y(tokens[i + 1])}`);
          i += 2;
        }
        out.push(list.join(" "));
      }
    }
  }
  return out.join(" ").replace(/ ?([A-Za-z]) ?/g, "$1");
}

/** Points along a quadratic Bézier. */
export function sampleQuad(a: Point, c: Point, b: Point, steps = 40): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
  });
}

/** Points along a circular arc, angles in degrees (SVG: 0 = 3 o'clock, clockwise). */
export function sampleArc(cx: number, cy: number, r: number, from: number, to: number, steps = 24): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
}

/** The part of a segment (as t in 0–1) inside a rectangle: Liang–Barsky. */
function inside(a: Point, b: Point, r: Rect): [number, number] | null {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  let t0 = 0;
  let t1 = 1;
  for (const [p, q] of [[-dx, a[0] - r.x0], [dx, r.x1 - a[0]], [-dy, a[1] - r.y0], [dy, r.y1 - a[1]]]) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 > t1) return null;
  }
  return [t0, t1];
}

/**
 * Crops a polyline to a frame and cuts it away wherever it would run under a text block, since a
 * printed sheet has no clip paths. Returns the visible runs as path data.
 */
export function cropPolyline(points: Point[], frame: Rect, holes: Rect[] = []): string {
  const runs: Point[][] = [];
  let run: Point[] = [];
  const at = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const span = inside(a, b, frame);
    let pieces: [number, number][] = span ? [span] : [];
    for (const hole of holes) {
      const cut = inside(a, b, hole);
      if (!cut) continue;
      pieces = pieces.flatMap(([t0, t1]) => {
        const kept: [number, number][] = [];
        if (cut[0] > t0) kept.push([t0, Math.min(t1, cut[0])]);
        if (cut[1] < t1) kept.push([Math.max(t0, cut[1]), t1]);
        return kept.filter(([s, e]) => e - s > 1e-6);
      });
    }
    for (const [t0, t1] of pieces) {
      if (!(run.length && t0 === 0)) {
        if (run.length > 1) runs.push(run);
        run = [at(a, b, t0)];
      }
      run.push(at(a, b, t1));
      if (t1 < 1) {
        runs.push(run);
        run = [];
      }
    }
    if (!pieces.length || pieces[pieces.length - 1][1] < 1) {
      if (run.length > 1) runs.push(run);
      run = [];
    }
  }
  if (run.length > 1) runs.push(run);
  return runs.map((r) => r.map(([x, y], i) => `${i ? "L" : "M"}${round(x)} ${round(y)}`).join("")).join("");
}

/** Path data for an ellipse, from two arcs (print-safe: no <ellipse>). */
export function ellipse(cx: number, cy: number, rx: number, ry: number) {
  const [l, r] = [round(cx - rx), round(cx + rx)];
  return `M${l} ${round(cy)}A${round(rx)} ${round(ry)} 0 1 0 ${r} ${round(cy)}A${round(rx)} ${round(ry)} 0 1 0 ${l} ${round(cy)}Z`;
}
