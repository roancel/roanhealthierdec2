import type { Dials } from "./controls";
import flat from "../reticle-flat/reticle-flat.module.css";
import { createGlass } from "../reticle-flat/glass";
import { createRefraction } from "../reticle-flat/refract";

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
  /** Run so far off the band that its words have no room: it goes without them. */
  quiet: boolean;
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

export function createGlobes(parts: Parts, dials: Dials) {
  const { stage } = parts;
  let globes: Globe[] = [];
  let frame = 0;
  let last = performance.now();
  const glass = createGlass(parts.glass);
  const refraction = createRefraction(stage, parts.sharp);

  const outer = () => DISC_R + dials.dial.values.gap + LONGEST;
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
    const { clientWidth: w, clientHeight: h } = stage;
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
        const gap = (otherR + r) * Math.max(0.85, o.apart - loose * 0.06);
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
      globes.push({ over, canvas, words, x: -1e4, y: -1e4, size, sizeFrom: size, sizeTo: size, from: [-1e4, -1e4], to: [-1e4, -1e4], t: 1, seconds: 1, wait: 0, moving: false, flip: false, nextFlip: false, needle: 0, needleFrom: 0, needleBy: 0, reach: 1, lines: [], pending: null, drawn: "", band: bands[i], quiet: false });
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
    refraction.look(gl.on, gl.magnify, gl.throughOpacity, gl.sharp);
    refraction.sync(flat.plane);
    stage.style.setProperty("--words", d.words);
    measure();
    const u = type() / WORDS.size;
    for (const g of globes) {
      g.drawn = "";
      const room = bandSize(g.band, 1.5) * ((outer() + 4) * 2) / FRAME;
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
    const { clientWidth: w, clientHeight: h } = stage;
    const zoom = Math.max(w / 1740, h / 1080) * dials.research.values.size;
    for (const plane of parts.planes) plane.style.zoom = String(zoom);
    refraction.sync(flat.plane);
  };

  const draw = (g: Globe) => {
    const key = `${g.x.toFixed(1)}|${g.y.toFixed(1)}|${g.size.toFixed(2)}|${g.needle.toFixed(4)}|${g.reach.toFixed(3)}|${g.flip}`;
    if (key === g.drawn) return;
    g.drawn = key;
    const s = g.size / FRAME;
    const flip = g.flip ? -1 : 1;
    const room = parseFloat(g.over.style.width) || g.size;
    g.over.style.transform = `translate(${g.x - room / 2}px, ${g.y - room / 2}px)`;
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
      let off = ((angle - g.needle) * 180) / Math.PI;
      off = ((off % 360) + 540) % 360 - 180;
      const near = Math.exp(-((off / d.spread) ** 2)) * d.swell * g.reach;
      const lit = Math.exp(-((off / 1.4) ** 2)) * g.reach;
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
    const holes = globes.filter((g) => g.x > -1e3).map((g) => {
      const R = (DISC_R / FRAME) * g.size;
      const at = `circle at ${g.x.toFixed(1)}px ${g.y.toFixed(1)}px`;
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
    const list = globes.filter((g) => g.x > -1e3).map((g) => ({ x: g.x, y: g.y, r: (DISC_R / FRAME) * g.size }));
    // No gradient: the landscape all sky, nothing glowing, so each globe is one flat frost with its rim.
    glass?.draw(list, {
      frost: gl.frost, frosting: gl.frosting, pool: gl.frost, glow: gl.frost, glowing: 0, reach: 1,
      edgeInner: gl.frost, edgeMiddle: gl.frost, edgeOuter: gl.frost, edgeWidth: 30, edgeStrength: 0,
      rim: gl.rim, horizon: -90, ridge: 0, sunAngle: 0, sunHeight: -90, sunSize: 2, viewer: 1.6, distance: 6,
    });
    if (refraction.place(list)) refraction.sync(flat.plane);
  };

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const box = stage.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight) return;
    const o = dials.globes.values;
    tickBeat(dt);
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
      draw(g);
    });
    masks();
    paintGlass();
  };

  /** The research stepping on by itself: each beat, one of them goes after something new; every so often, a new question sends them all. */
  let step = -1;
  let clock = 0;
  const STEPS = LINES.length;
  const tickBeat = (dt: number) => {
    clock += dt;
    if (clock < dials.globes.values.beat) return;
    if (!globes.every((g) => !g.moving)) return;
    clock = 0;
    step = (step + 1) % STEPS;
    for (const g of globes) {
      for (const line of g.lines) line.done = true;
      write(g);
    }
    if (step === 0) {
      for (const g of globes) {
        g.lines = [];
        write(g);
      }
      // A new question: the sizes change hands, and all of them go, one just after another.
      const bands = globes.map((g) => g.band).sort(() => Math.random() - 0.5);
      globes.forEach((g, i) => (g.band = bands[i]));
      const order = [...globes.keys()].sort((a, b) => globes[a].band - globes[b].band);
      for (const g of globes) g.to = [-1e4, -1e4];
      order.forEach((i, k) => {
        if (!send(i, k * dials.globes.values.stagger)) settle(i);
      });
      globes[0].pending = 0;
      return;
    }
    const i = step % globes.length;
    if (send(i, 0)) globes[i].pending = step;
    else {
      globes[i].lines.push({ step, done: false });
      write(globes[i]);
    }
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
    destroy() {
      cancelAnimationFrame(frame);
      glass?.destroy();
      refraction.destroy();
      for (const unsubscribe of subscriptions) unsubscribe();
      for (const g of globes) g.over.remove();
    },
  };
}
