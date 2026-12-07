import type { Dials } from "./controls";
import flat from "../reticle-flat/reticle-flat.module.css";
import { createLiquid } from "./liquid";
import { createLens } from "./lens";

/**
 * The globes in the blue frame: the reticles from the glass-globe hero, three of them, with no phone to keep to.
 * Each is a flat white glass that magnifies the research under it, ringed by ticks, with what it is doing written beside it.
 * The research steps on by itself, each step sending one of them somewhere new.
 */

const LINES: [string, string][] = [
  ["Reading records...", "2,481 pages read."],
  ["Finding markers...", "2 markers found."],
  ["Searching trials...", "312 trials found."],
  ["Reading studies...", "Read 46 studies."],
  ["Reading guidelines...", "3 guidelines read."],
  ["Checking labs...", "Labs checked."],
  ["Weighing risks...", "Risks weighed."],
  ["Writing answer...", "23 sources cited."],
];

/** As drawn, on a frame 395 across: the disc in it. */
const FRAME = 395;
const DISC_R = 176.5;
const LONGEST = 34;
/** Where its newest line of words starts, from the middle of the dial. Each older line a step back toward the dial and up. */
const WORDS = { x: 199.05, y: -119.7, stepX: 28.79, stepY: 21.21, size: 15.154 };
const CLEAR = 28;
const ACCENT = 60;

type Box = { left: number; right: number; top: number; bottom: number };

interface Line {
  step: number;
  done: boolean;
}

interface Globe {
  over: HTMLDivElement;
  canvas: HTMLCanvasElement;
  words: HTMLDivElement;
  x: number;
  y: number;
  size: number;
  sizeFrom: number;
  sizeTo: number;
  from: [number, number];
  to: [number, number];
  t: number;
  seconds: number;
  wait: number;
  moving: boolean;
  flip: boolean;
  nextFlip: boolean;
  needle: number;
  needleFrom: number;
  needleBy: number;
  reach: number;
  lines: Line[];
  pending: number | null;
  drawn: string;
  /** Which band of sizes it takes: 0 big, 1 middle, 2 small. */
  band: number;
  /** Where it is drawn, and how: where it wanders, or where the spiral holds it, or between. */
  px: number;
  py: number;
  ps: number;
  pn: number;
  /** Run so far off the band that its words have no room: it goes without them. */
  quiet: boolean;
  /** Hovered, at the peek only: how far in (0 to 1, eased), and the one flourish of its accent, from 0 as the pointer comes over to 1 done. */
  hover: number;
  over_: boolean;
  flourish: number;
  /** The accent's swell over its usual reach, through the flourish. */
  swell: number;
}

interface Parts {
  stage: HTMLElement;
  over: HTMLElement;
  /** The research each globe shows, bent; hidden itself. */
  sharp: HTMLElement;
  /** The research faint behind, cut away wherever a globe is. */
  faint: HTMLElement;
  planes: HTMLElement[];
  /** What the globes and their words keep clear of. */
  keepOff: () => HTMLElement[];
  glass: HTMLCanvasElement;
  /** How much of the stage, from its top, they wander in: the rest is out of view until the band takes the screen. */
  field?: () => number;
}

function bezier([x1, y1, x2, y2]: [number, number, number, number], x: number) {
  const at = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (at(x1, x2, mid) < x) lo = mid;
    else hi = mid;
  }
  return at(y1, y2, (lo + hi) / 2);
}

function rgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function fromBox(x: number, y: number, box: Box) {
  return Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom));
}

function overlaps(a: Box, b: Box) {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function fromSegment(px: number, py: number, [ax, ay]: [number, number], [bx, by]: [number, number]) {
  const [dx, dy] = [bx - ax, by - ay];
  const s = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - s * dx, py - ay - s * dy);
}

const grow = (box: Box, by: number): Box => ({ left: box.left - by, right: box.right + by, top: box.top - by, bottom: box.bottom + by });

/** How far the research inside a hovered globe scrolls on, in units of the 1512 frame; and how long the accent's sweep round takes, in seconds. */
const HOVER_SCROLL = 34;
const FLOURISH = 1.1;

export function createGlobes(parts: Parts, dials: Dials) {
  const { stage } = parts;
  const field = () => parts.field?.() ?? stage.clientHeight;
  /** How far into the spiral they are, 0 wandering to 1 held in it; and how far through its turn, 0 to 1. Set from the scroll. */
  let lock = 0;
  let spin = 0;
  /** How far in they have come, the first time the band is seen: 0 off the frame, 1 in place. */
  let enter = 1;
  let globes: Globe[] = [];
  let frame = 0;
  let last = performance.now();
  const glass = createLiquid(parts.glass);
  const refraction = createLens(stage, parts.sharp);

  const outer = () => DISC_R + dials.dial.values.gap + LONGEST;
  /** Each globe as it reads, ticks and all: this much past the glass. And the one margin kept between any two, ring to ring, wherever they are. */
  const ring = () => (DISC_R + dials.dial.values.gap + 16) / DISC_R;
  const margin = () => 14 * unit();
  const wordsX = () => WORDS.x + dials.dial.values.gap;
  const rest = (flip: boolean) => ((flip ? 360 - ACCENT : ACCENT) * Math.PI) / 180;
  /** Sized by the width alone: the band is shorter than the window, and the big one runs off its top as drawn. */
  const unit = () => stage.clientWidth / 1512;
  /** Across, for a band: its size as drawn, give or take. */
  const bandSize = (band: number, jitter = Math.random() * 2 - 1) => {
    const g = dials.globes.values;
    const base = [g.big, g.middle, g.small][Math.min(2, band)];
    // The disc is the part that is drawn at that size; the frame around it is a little bigger.
    return base * (FRAME / (DISC_R * 2)) * (1 + g.vary * jitter) * unit();
  };
  const type = () => Math.max(12, WORDS.size * Math.min(1, unit() * 1.1));
  let longest = 0;
  const measure = () => {
    const g = document.createElement("canvas").getContext("2d")!;
    const size = type();
    g.font = `500 ${size}px "ABC Diatype Mono", ui-monospace, monospace`;
    longest = Math.max(...LINES.flat().map((line) => g.measureText(line.toUpperCase()).width + line.length * size * 0.04));
  };
  const local = (element: HTMLElement): Box => {
    const s = stage.getBoundingClientRect();
    const r = element.getBoundingClientRect();
    return { left: r.left - s.left, right: r.right - s.left, top: r.top - s.top, bottom: r.bottom - s.top };
  };

  const wordsBox = (x: number, y: number, size: number, flip: boolean): Box => {
    const s = size / FRAME;
    const u = type() / WORDS.size;
    const [stepX, stepY] = [WORDS.stepX * u, WORDS.stepY * u];
    const top = y + WORDS.y * s - 2 * stepY;
    const bottom = y + WORDS.y * s + type();
    const anchor = flip ? x - wordsX() * s : x + wordsX() * s;
    return flip ? { left: anchor - longest, right: anchor + 2 * stepX, top, bottom } : { left: anchor - 2 * stepX, right: anchor + longest, top, bottom };
  };
  const reach = (size: number) => (outer() / FRAME) * size + 10;

  type Spot = { x: number; y: number; size: number; flip: boolean; quiet: boolean };

  const pick = (i: number, first = false): Spot | null => {
    for (const loose of [0, 1, 2, 3]) {
      const spot = pickAt(i, first, loose);
      if (spot) return spot;
    }
    return null;
  };

  const pickAt = (i: number, first: boolean, loose: number) => {
    const w = stage.clientWidth;
    const h = field();
    const o = dials.globes.values;
    const clear = CLEAR * unit();
    const keepOff = parts.keepOff().map((element) => grow(local(element), clear));
    const me = globes[i];
    const here: [number, number] = [me?.x ?? w / 2, me?.y ?? h / 2];
    const candidates: (Spot & { far: number })[] = [];
    for (let k = 0; k < 700 && candidates.length < 40; k++) {
      // Smaller when room is hard to find.
      const size = bandSize(me?.band ?? 1) * (1 - loose * 0.07);
      const r = (DISC_R / FRAME) * size;
      // The big one may run well off the band, as drawn; the middle one a little; the small one keeps inside it.
      const bleed = o.bleed * size * [1, 0.45, 0][Math.min(2, me?.band ?? 1)];
      const x = r - bleed + 8 + Math.random() * (w - 2 * r + 2 * bleed - 16);
      const y = r - bleed + 8 + Math.random() * (h - 2 * r + 2 * bleed - 16);
      // Never over what the page says: tucked against it at most.
      if (keepOff.some((box) => fromBox(x, y, box) < r * (loose >= 2 ? 0.92 : 1))) continue;
      // Its words on the outer side, or else the other, so long as they are in the window and clear.
      const outward = x < w / 2;
      const flip = [outward, !outward].find((side) => {
        const box = wordsBox(x, y, size, side);
        return box.left > 8 && box.right < w - 8 && box.top > 8 && box.bottom < h - 8 && !keepOff.some((off) => overlaps(box, off));
      });
      // The big one may go without its words, run off the band; the others need room for theirs.
      const quiet = flip === undefined;
      if (quiet && (me?.band ?? 1) !== 0 && loose < 3) continue;
      const words = quiet ? null : wordsBox(x, y, size, flip!);
      const crowded = globes.some((other, j) => {
        if (j === i || !other || other.x < -1e3) return false;
        const otherR = (DISC_R / FRAME) * other.sizeTo;
        // Never closer than the one margin, ring to ring, however hard room is to find.
        const gap = Math.max((otherR + r) * ring() + margin(), (otherR + r) * (o.apart - loose * 0.06));
        if (Math.hypot(x - other.to[0], y - other.to[1]) < gap) return true;
        const theirs = other.quiet ? null : wordsBox(other.to[0], other.to[1], other.sizeTo, other.nextFlip);
        if (words && theirs && overlaps(grow(words, 12), theirs)) return true;
        if (words && fromBox(other.to[0], other.to[1], words) < reach(other.sizeTo)) return true;
        if (theirs && fromBox(x, y, theirs) < reach(size)) return true;
        const pass = ((DISC_R / FRAME) * (Math.max(other.size, other.sizeTo) + Math.max(me?.size ?? size, size))) * 1.02;
        return !first && loose < 2 && (fromSegment(other.to[0], other.to[1], here, [x, y]) < pass || fromSegment(other.x, other.y, here, [x, y]) < pass);
      });
      if (crowded) continue;
      candidates.push({ x, y, size, flip: flip ?? outward, quiet, far: Math.hypot(x - here[0], y - here[1]) });
    }
    if (!candidates.length) return null;
    if (first) return candidates[0];
    candidates.sort((a, b) => b.far - a.far);
    return candidates[Math.floor(Math.random() * Math.min(candidates.length, 6))];
  };

  const build = () => {
    for (const g of globes) g.over.remove();
    globes = [];
    const count = dials.globes.values.count;
    // Bands shuffled, so the big one is not always the first.
    const bands = [0, 1, 2, 1].slice(0, count).sort(() => Math.random() - 0.5);
    for (let i = 0; i < count; i++) {
      const over = document.createElement("div");
      over.className = flat.over;
      const canvas = document.createElement("canvas");
      const words = document.createElement("div");
      words.className = flat.words;
      over.append(canvas, words);
      parts.over.append(over);
      const size = bandSize(bands[i], 0);
      globes.push({ over, canvas, words, x: -1e4, y: -1e4, size, sizeFrom: size, sizeTo: size, from: [-1e4, -1e4], to: [-1e4, -1e4], t: 1, seconds: 1, wait: 0, moving: false, flip: false, nextFlip: false, needle: 0, needleFrom: 0, needleBy: 0, reach: 1, lines: [], pending: null, drawn: "", band: bands[i], quiet: false, px: -1e4, py: -1e4, ps: size, pn: 0, hover: 0, over_: false, flourish: 1, swell: 0 });
    }
    // Biggest placed first: it has the least room.
    [...globes.keys()].sort((a, b) => globes[a].band - globes[b].band).forEach((i) => settle(i));
    restyle();
  };

  /** Placed at once, as if it had been there all along. */
  const settle = (i: number) => {
    const g = globes[i];
    const spot = pick(i, true);
    if (!spot) return;
    [g.x, g.y, g.flip, g.nextFlip, g.size, g.quiet] = [spot.x, spot.y, spot.flip, spot.flip, spot.size, spot.quiet];
    g.words.style.display = g.quiet ? "none" : "";
    g.sizeFrom = g.sizeTo = g.size;
    g.from = g.to = [g.x, g.y];
    g.moving = false;
    g.t = 1;
    g.reach = 1;
    g.needle = rest(g.flip);
  };

  const send = (i: number, wait: number) => {
    const g = globes[i];
    if (!g) return false;
    const spot = pick(i);
    if (!spot) return false;
    g.from = [g.x, g.y];
    g.to = [spot.x, spot.y];
    g.sizeFrom = g.size;
    g.sizeTo = spot.size;
    g.nextFlip = spot.flip;
    g.quiet = spot.quiet;
    g.t = 0;
    g.wait = wait;
    g.moving = true;
    const far = Math.hypot(spot.x - g.x, spot.y - g.y);
    g.seconds = dials.globes.values.seconds * Math.min(1.4, Math.max(0.75, Math.sqrt(far / (Math.max(g.size, spot.size) * 2))));
    return true;
  };

  const write = (g: Globe) => {
    const shown = g.lines.slice(-3);
    g.words.innerHTML = "";
    shown.forEach((line, k) => {
      const age = shown.length - 1 - k;
      const p = document.createElement("p");
      p.textContent = (line.done ? LINES[line.step % LINES.length][1] : LINES[line.step % LINES.length][0]).toUpperCase();
      p.dataset.age = String(age);
      if (!line.done && age === 0) p.dataset.live = "true";
      g.words.append(p);
    });
  };

  const restyle = () => {
    const gl = dials.glass.values;
    const research = dials.research.values;
    const d = dials.dial.values;
    for (const plane of parts.planes) {
      for (const name of ["--text", "--diagram", "--second", "--accent"]) plane.style.setProperty(name, gl.through);
      plane.style.setProperty("--paper", dials.sky.values.bottom);
    }
    parts.faint.style.opacity = String(research.opacity);
    parts.faint.style.filter = research.blur ? `blur(${research.blur}px)` : "";
    parts.sharp.style.visibility = "hidden";
    refraction.look(gl.on, gl.magnify, gl.throughOpacity, gl.depth, gl.bend);
    refraction.sync(flat.plane);
    stage.style.setProperty("--words", d.words);
    measure();
    const u = type() / WORDS.size;
    for (const g of globes) {
      g.drawn = "";
      // Room for the biggest it may be drawn at: any of them may be the big one, grown to fill the frame.
      const room = bandSize(0, 0) * 1.4 * ((outer() + 4) * 2) / FRAME;
      g.over.style.width = g.over.style.height = `${room}px`;
      const dpr = Math.min(2, devicePixelRatio || 1);
      g.canvas.width = g.canvas.height = Math.round(room * dpr);
      g.words.style.fontSize = `${type()}px`;
      g.words.style.setProperty("--step-x", `${WORDS.stepX * u}px`);
      g.words.style.setProperty("--step-y", `${WORDS.stepY * u}px`);
      g.words.hidden = !d.labels;
    }
  };

  const arrangePlanes = () => {
    const w = stage.clientWidth;
    const zoom = Math.max(w / 1740, field() / 1080) * dials.research.values.size;
    for (const plane of parts.planes) plane.style.zoom = String(zoom);
    refraction.sync(flat.plane);
  };

  const draw = (g: Globe) => {
    const key = `${g.px.toFixed(1)}|${g.py.toFixed(1)}|${g.ps.toFixed(2)}|${g.pn.toFixed(4)}|${g.reach.toFixed(3)}|${g.swell.toFixed(3)}|${g.flip}`;
    if (key === g.drawn) return;
    g.drawn = key;
    const s = g.ps / FRAME;
    const flip = g.flip ? -1 : 1;
    const room = parseFloat(g.over.style.width) || g.ps;
    g.over.style.transform = `translate(${g.px - room / 2}px, ${g.py - room / 2}px)`;
    g.words.dataset.flip = g.flip ? "true" : "";
    const [cx, cy] = [room / 2, room / 2];
    g.words.style.left = `${cx + wordsX() * s * flip}px`;
    g.words.style.top = `${cy + WORDS.y * s}px`;

    const c = g.canvas.getContext("2d")!;
    const px = g.canvas.width / room;
    c.setTransform(px, 0, 0, px, 0, 0);
    c.clearRect(0, 0, room, room);
    const d = dials.dial.values;
    const ticks = Math.round(d.ticks);
    // Each tick starts a clear gap out from the glass and reaches outward: never into it.
    const inner = (DISC_R + d.gap) * s;
    c.lineCap = "butt";
    c.lineWidth = Math.max(1, 1.1 * s);
    const ink = rgb(d.tick);
    for (let k = 0; k < ticks; k++) {
      const angle = (k / ticks) * Math.PI * 2;
      const major = k % 5 === 0;
      const cardinal = k % (ticks / 4) === 0;
      let off = ((angle - g.pn) * 180) / Math.PI;
      off = ((off % 360) + 540) % 360 - 180;
      const near = Math.exp(-((off / (d.spread * (1 + 0.6 * g.swell))) ** 2)) * d.swell * g.reach * (1 + g.swell);
      const lit = Math.exp(-((off / 1.4) ** 2)) * g.reach * (1 + 0.5 * g.swell);
      const length = ((cardinal ? 13 : major ? 10 : 6) + 16 * near + 5 * lit) * s;
      const alpha = Math.min(1, d.strength * (cardinal ? 1 : major ? 0.75 : 0.45) + (1 - d.strength * 0.45) * Math.min(1, near));
      c.strokeStyle = `rgba(${ink.join(", ")}, ${Math.max(alpha, lit).toFixed(3)})`;
      const [sx, sy] = [Math.sin(angle), -Math.cos(angle)];
      c.beginPath();
      c.moveTo(cx + sx * inner, cy + sy * inner);
      c.lineTo(cx + sx * (inner + length), cy + sy * (inner + length));
      c.stroke();
    }
  };

  /** The faint research, cut away under each globe: there only the magnified copy shows. */
  let lastMask = "";
  const masks = () => {
    const holes = globes.filter((g) => g.px > -1e3).map((g) => {
      const R = (DISC_R / FRAME) * g.ps;
      const at = `circle at ${g.px.toFixed(1)}px ${g.py.toFixed(1)}px`;
      return `radial-gradient(${at}, transparent ${(R - 1).toFixed(1)}px, #000 ${(R + 0.5).toFixed(1)}px)`;
    });
    // Coming in from the left, as drawn: none behind the wordmark.
    const edge = "linear-gradient(90deg, transparent 14%, #000 34%)";
    const value = [edge, ...holes].join(", ");
    if (value === lastMask) return;
    lastMask = value;
    parts.faint.style.maskImage = value;
    parts.faint.style.setProperty("-webkit-mask-image", value);
    parts.faint.style.maskComposite = "intersect";
    parts.faint.style.setProperty("-webkit-mask-composite", [edge, ...holes].map(() => "source-in").join(", "));
  };

  let blank = false;
  const paintGlass = () => {
    const gl = dials.glass.values;
    if (!gl.on) {
      if (!blank) {
        glass?.draw([], null);
        refraction.place([]);
      }
      blank = true;
      return;
    }
    blank = false;
    const list = globes.filter((g) => g.px > -1e3).map((g) => ({ x: g.px, y: g.py, r: (DISC_R / FRAME) * g.ps, dy: -HOVER_SCROLL * unit() * g.hover }));
    glass?.draw(list, { frost: gl.frost, frosting: gl.frosting, edge: gl.edge, light: gl.light, depth: gl.depth, dispersion: gl.dispersion });
    if (refraction.place(list)) refraction.sync(flat.plane);
  };

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const box = stage.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight) return;
    const o = dials.globes.values;
    time += dt;
    tickBeat(dt);
    // A step of the research: one dial draws its ticks in, and lets them out.
    for (const g of globes) {
      if (g.t >= 1) continue;
      g.t = Math.min(1, g.t + dt / dials.globes.values.seconds);
      g.reach = 1 - dials.globes.values.contract * Math.sin(Math.PI * g.t);
    }
    globes.forEach((g) => {
      if (g.moving) {
        if (g.wait > 0) g.wait -= dt;
        else {
          if (g.t === 0) {
            g.words.dataset.away = "true";
            g.flip = g.nextFlip;
            const way = g.to[0] >= g.from[0] ? 1 : -1;
            let by = rest(g.flip) - g.needle;
            by = ((by % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
            if (way < 0) by -= Math.PI * 2;
            g.needleFrom = g.needle;
            g.needleBy = by;
          }
          g.t = Math.min(1, g.t + dt / g.seconds);
          const e = bezier([o.easeIn, 0, o.easeOut, 1], g.t);
          g.x = g.from[0] + (g.to[0] - g.from[0]) * e;
          g.y = g.from[1] + (g.to[1] - g.from[1]) * e;
          g.size = g.sizeFrom + (g.sizeTo - g.sizeFrom) * e;
          g.needle = g.needleFrom + g.needleBy * e;
          g.reach = 1 - o.contract * Math.sin(Math.PI * Math.min(1, g.t * 1.15));
          if (g.t >= 1) {
            g.reach = 1;
            g.needle = rest(g.flip);
            g.moving = false;
            if (g.pending !== null) {
              g.lines.push({ step: g.pending, done: false });
              g.pending = null;
            }
            g.words.style.display = g.quiet ? "none" : "";
            write(g);
            delete g.words.dataset.away;
          }
        }
      }
    });
    hovering(dt);
    place();
    for (const g of globes) draw(g);
    masks();
    paintGlass();
  };

  /**
   * The figure: the three as one, each touching the other two across the same tight margin (ring of ticks to ring of ticks), never over one another:
   * the big one, the middle one off to its side, the small one tucked in against both, as drawn in Figma (1991:4407).
   * Through the scroll it turns once, whole, and each of them passes through all three sizes, big to middle to small and back, one a third of the way behind the next;
   * the margins hold throughout.
   */
  const figure = (cycle: number, sizes: number[], scale: number) => {
    // Each one's size now, a third of the cycle apart, smoothly from one size to the next.
    const radii = [0, 1, 2].map((k) => {
      const u = (((cycle * 3 + k) % 3) + 3) % 3;
      const from = Math.floor(u);
      const f = u - from;
      const e = f * f * (3 - 2 * f);
      return sizes[from] + (sizes[(from + 1) % 3] - sizes[from]) * e;
    });
    // Ring to ring: the ticks are part of each. At the scale it is drawn, the margin comes out as the one margin.
    const R = radii.map((r) => r * ring());
    const m = margin() / scale;
    const [a, b, d] = [R[0] + R[1] + m, R[1] + R[2] + m, R[0] + R[2] + m];
    // The second off the first; the third against both, on the side the figure curls to.
    const turn = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
    const spots: [number, number][] = [[0, 0], [a, 0], [d * Math.cos(turn), -d * Math.sin(turn)]];
    const xs = spots.flatMap(([x], k) => [x - R[k], x + R[k]]);
    const ys = spots.flatMap(([, y], k) => [y - R[k], y + R[k]]);
    const [mx, my] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    const centred = spots.map(([x, y]) => [x - mx, y - my] as [number, number]);
    const extent = Math.max(...centred.map(([x, y], k) => Math.hypot(x, y) + R[k]));
    return { radii, centred, extent };
  };

  /** As drawn: the big one's middle on a frame 1512 by 843, and the way from it to the middle one. */
  const LOCKUP = { x: 1040, y: 297, height: 843, toMiddle: Math.atan2(359 - 297, 390 - 1040) };
  let time = 0;

  /**
   * Where each is drawn. Waiting at the peek, the figure as drawn, in the band, drifting a little; as the scroll goes on, the same figure carried to the middle of the frame,
   * grown to fill it, turning once, the sizes passing round. Never anything but the one figure, so nothing has to rush into place.
   */
  const place = () => {
    const { clientWidth: w, clientHeight: h } = stage;
    const ease = lock * lock * (3 - 2 * lock);
    const order = [...globes.keys()].sort((a, b) => globes[a].band - globes[b].band).slice(0, 3);
    const sizes = [0, 1, 2].map((band) => (DISC_R / FRAME) * bandSize(band, 0));
    const still = 1 - ease;
    const drift = dials.globes.values.drift * still;
    // At the peek: the frame as drawn, fitted into the band that shows.
    const u = unit();
    const peek = Math.min(1, field() / (LOCKUP.height * u));
    // In the middle: sized so that at every point of the turn it is inside the frame.
    let widest = 0;
    for (let k = 0; k < 24; k++) widest = Math.max(widest, figure(k / 24, sizes, 1).extent);
    const full = Math.min(1.4, (Math.min(w, h) * 0.5 - 8) / widest);
    const scale = peek + (full - peek) * ease;
    const cycle = spin + 0.012 * drift * Math.sin(time * 0.31);
    const { radii, centred } = figure(cycle, sizes, scale);
    const angle = LOCKUP.toMiddle + spin * Math.PI * 2 + 0.035 * drift * Math.sin(time * 0.17 + 1.3);
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    // Where its middle goes: at the peek, so the big one sits where it is drawn (kept to the right edge as drawn); in the middle of the frame once it turns.
    const big = [centred[0][0] * scale, centred[0][1] * scale];
    const atPeek = [w - (1512 - LOCKUP.x) * u * peek - (big[0] * cos - big[1] * sin), LOCKUP.y * u * peek - (big[0] * sin + big[1] * cos)];
    const cx = atPeek[0] + (w / 2 - atPeek[0]) * ease + 9 * u * drift * Math.sin(time * 0.21);
    const cy = atPeek[1] + (h / 2 - atPeek[1]) * ease + 6 * u * drift * Math.cos(time * 0.16 + 0.7);
    // Coming in, the first time: each from its own side, one just after another, drifting in and easing out: the big one from above, the middle one from the left, the small one from below.
    const FROM: [number, number][] = [[0.45, -1], [-1, -0.25], [-0.15, 1]];
    const reachOut = Math.max(w, h) * 0.75;
    // How far round each one's path bends on the way in, in radians: each its own way.
    const ARC = [1.1, -1.3, 1.2];
    order.forEach((i, k) => {
      const g = globes[i];
      const [x, y] = [centred[k][0] * scale, centred[k][1] * scale];
      // A dramatic ease out: most of the way in a rush, then a long, soft settle. Along an arc, not a line: where it comes from swings round as it closes in.
      const mine = Math.max(0, Math.min(1, (enter - k * 0.12) / 0.76));
      const away = mine >= 1 ? 0 : 2 ** (-9 * mine) * (1 - mine);
      const swing = ARC[k] * away;
      const [ox, oy] = [FROM[k][0] * reachOut * away, FROM[k][1] * reachOut * away];
      g.px = cx + x * cos - y * sin + ox * Math.cos(swing) - oy * Math.sin(swing);
      g.py = cy + x * sin + y * cos + ox * Math.sin(swing) + oy * Math.cos(swing);
      g.ps = ((radii[k] * scale) / DISC_R) * FRAME;
      // The ticks turn with it, and each drifts round a little of its own accord.
      g.pn = rest(false) + angle + 0.25 * Math.sin(time * (0.23 + k * 0.07) + k * 2.1) - away * Math.PI * (k % 2 ? 1 : -1);
      // Hovered at the peek: the accent sweeps once round the dial, swelling as it goes, and settles back where it was.
      if (g.flourish < 1) {
        const f = g.flourish;
        g.pn += Math.PI * 2 * (1 - (1 - f) ** 3) * (k % 2 ? -1 : 1);
        g.swell = 0.7 * Math.sin(Math.PI * Math.min(1, f * 1.1)) ** 2;
      } else g.swell = 0;
      g.words.style.opacity = "0";
    });
    // On their separate ways in, kept clear of one another.
    if (enter < 1) separate();
  };

  /**
   * Never closer than the one margin, ring to ring: their straight paths may cross, wandering or on the way into the spiral,
   * so wherever two would come closer they are pushed apart along the line between them, the smaller giving the most way.
   * Where they come to rest they are clear already, so this only acts on the way.
   */
  const separate = () => {
    const live = globes.filter((g) => g.px > -1e3);
    const keep = margin() - 0.5;
    for (let pass = 0; pass < 16; pass++) {
      let moved = false;
      for (let i = 0; i < live.length; i++)
        for (let j = i + 1; j < live.length; j++) {
          const [p, q] = [live[i], live[j]];
          const [rp, rq] = [(DISC_R / FRAME) * p.ps * ring(), (DISC_R / FRAME) * q.ps * ring()];
          let [dx, dy] = [q.px - p.px, q.py - p.py];
          let far = Math.hypot(dx, dy);
          if (far < 1e-3) [dx, dy, far] = [1, 0, 1];
          const short = rp + rq + keep - far;
          if (short <= 0) continue;
          moved = true;
          const [ux, uy] = [dx / far, dy / far];
          const [gp, gq] = [rq / (rp + rq), rp / (rp + rq)];
          p.px -= ux * short * gp;
          p.py -= uy * short * gp;
          q.px += ux * short * gq;
          q.py += uy * short * gq;
        }
      if (!moved) break;
    }
  };

  /**
   * Over a globe at the peek, and only there (not once they gather to turn): the research inside scrolls on a little, and its accent sweeps once round, swelling.
   * Off it, the research eases back.
   */
  const pointer = { x: -1e4, y: -1e4 };
  const onMove = (e: PointerEvent) => {
    const box = stage.getBoundingClientRect();
    // Set one by one: as a destructuring assignment the production minifier folds pointer's fields into their starting constants, and the build fails to parse.
    pointer.x = e.clientX - box.left;
    pointer.y = e.clientY - box.top;
  };
  const onLeave = () => {
    pointer.x = -1e4;
    pointer.y = -1e4;
  };
  stage.addEventListener("pointermove", onMove);
  stage.addEventListener("pointerleave", onLeave);
  const hovering = (dt: number) => {
    const peek = lock < 0.02 && enter >= 1;
    for (const g of globes) {
      const r = (DISC_R / FRAME) * g.ps;
      const over = peek && Math.hypot(pointer.x - g.px, pointer.y - g.py) < r;
      if (over && !g.over_ && g.flourish >= 1) g.flourish = 0;
      g.over_ = over;
      if (g.flourish < 1) g.flourish = Math.min(1, g.flourish + dt / FLOURISH);
      g.hover += ((over ? 1 : 0) - g.hover) * (1 - Math.exp(-dt / (over ? 0.55 : 0.4)));
      if (Math.abs(g.hover - (over ? 1 : 0)) < 1e-3) g.hover = over ? 1 : 0;
    }
  };

  /** The research stepping on by itself: each beat, one of the dials draws in, as if taking something new in; round the three in turn. */
  let step = 0;
  let clock = 0;
  const tickBeat = (dt: number) => {
    clock += dt;
    if (clock < dials.globes.values.beat) return;
    clock = 0;
    step += 1;
    const g = globes[step % globes.length];
    if (g) g.t = 0;
  };

  let lastSize = "";
  const resize = () => {
    restyle();
    arrangePlanes();
    const size = `${stage.clientWidth}x${stage.clientHeight}`;
    if (size === lastSize || !globes.length) return;
    lastSize = size;
    for (const g of globes) [g.x, g.y, g.to, g.from] = [-1e4, -1e4, [-1e4, -1e4], [-1e4, -1e4]];
    [...globes.keys()].sort((a, b) => globes[a].band - globes[b].band).forEach((i) => {
      settle(globes[i] ? i : 0);
      const g = globes[i];
      if (g.pending !== null) {
        g.lines.push({ step: g.pending, done: false });
        g.pending = null;
        write(g);
      }
      delete g.words.dataset.away;
    });
  };

  const subscriptions = [
    dials.globes.subscribe(() => {
      if (globes.length !== dials.globes.values.count) build();
      else {
        lastSize = "";
        resize();
      }
    }),
    dials.glass.subscribe(restyle),
    dials.dial.subscribe(restyle),
    dials.research.subscribe(() => {
      restyle();
      arrangePlanes();
    }),
    dials.sky.subscribe(restyle),
  ];

  arrangePlanes();
  build();
  lastSize = `${stage.clientWidth}x${stage.clientHeight}`;
  paintGlass();
  frame = requestAnimationFrame(loop);

  return {
    resize,
    /** How far into the spiral (0 to 1), and how far through its one turn and cycle of sizes (0 to 1), from the scroll. */
    pose(into: number, through: number, coming = 1) {
      lock = Math.max(0, Math.min(1, into));
      spin = Math.max(0, Math.min(1, through));
      enter = Math.max(0, Math.min(1, coming));
    },
    destroy() {
      cancelAnimationFrame(frame);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      glass?.destroy();
      refraction.destroy();
      for (const unsubscribe of subscriptions) unsubscribe();
      for (const g of globes) g.over.remove();
    },
  };
}
