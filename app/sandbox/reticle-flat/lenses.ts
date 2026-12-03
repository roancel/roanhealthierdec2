import { accentHex, type Dials } from "./controls";
import styles from "./reticle-flat.module.css";
import { createGlass } from "./glass";

/** What each step of the research says beside the reticle that went after it: while at it, and once done. */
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

/** As drawn, on a frame 395 across: where the disc and the dial sit in it, and how big they are. */
const FRAME = 395;
const DISC = { x: 0, y: 0, r: 176.5 };
const DIAL = { x: 0, y: 0, r: 203 };
/** Room around the frame for the ticks, which reach a little past it. */
/** The longest a tick reaches out, past where it starts. */
const LONGEST = 34;
/** Where its newest line of words starts, from the middle of the dial: its left edge, or right when turned round, and the top of its capitals. Each older line a step back toward the dial and up. */
const WORDS = { x: 199.05, y: -119.7, stepX: 28.79, stepY: 21.21, size: 15.154 };
/** Kept clear of the headline, the menu and the logos, by this much. */
const CLEAR = 32;
/** The accent, clockwise from the top, for one with its words to the right. */
const ACCENT = 60;

interface Line {
  step: number;
  done: boolean;
}

interface Reticle {
  under: HTMLDivElement;
  over: HTMLDivElement;
  canvas: HTMLCanvasElement;
  words: HTMLDivElement;
  x: number;
  y: number;
  /** Across, now, and where it grows or shrinks from and to on its way. */
  size: number;
  sizeFrom: number;
  sizeTo: number;
  from: [number, number];
  to: [number, number];
  t: number;
  seconds: number;
  wait: number;
  moving: boolean;
  /** Words on the left, and the dial turned round to face them. */
  flip: boolean;
  nextFlip: boolean;
  /** Where the dial points, clockwise from the top in radians: its longest tick. It sweeps round as it moves, and comes to rest beside its words. */
  needle: number;
  needleFrom: number;
  needleBy: number;
  /** How far the ticks reach out toward the needle: drawn in as it moves, out again as it lands. */
  reach: number;
  lines: Line[];
  /** The step it shows on arrival. */
  pending: number | null;
  /** What was last drawn, so a still dial is not drawn again. */
  drawn: string;
  /** Which side of the phone it keeps to, and whether it is the big one of the pair. */
  right: boolean;
  big: boolean;
  /** The pool inside: how far it is thrown, in shares of the radius, how fast that is changing, how fast the globe is going, and where it was. */
  slosh: [number, number];
  sloshBy: [number, number];
  speed: number;
  was: [number, number];
}

interface Parts {
  stage: HTMLElement;
  under: HTMLElement;
  over: HTMLElement;
  sharp: HTMLElement;
  /** The same research blurred behind: it gives way wherever a lens shows it sharp. */
  blurred: HTMLElement;
  planes: HTMLElement[];
  device: HTMLElement;
  hero: HTMLElement;
  logos: HTMLElement;
  nav: HTMLElement;
  /** The live layer the globes are drawn on, under what each one shows of the research. */
  glass: HTMLCanvasElement;
}

/** Solves a cubic-bezier from (0,0) to (1,1) for x, by halving. */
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

/** How far a point is from a box, 0 inside it. */
function fromBox(x: number, y: number, box: DOMRect | { left: number; right: number; top: number; bottom: number }) {
  const dx = Math.max(box.left - x, 0, x - box.right);
  const dy = Math.max(box.top - y, 0, y - box.bottom);
  return Math.hypot(dx, dy);
}

function overlaps(a: { left: number; right: number; top: number; bottom: number }, b: { left: number; right: number; top: number; bottom: number }) {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/** How far a point is from a line between two others. */
function fromSegment(px: number, py: number, [ax, ay]: [number, number], [bx, by]: [number, number]) {
  const [dx, dy] = [bx - ax, by - ay];
  const s = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - s * dx, py - ay - s * dy);
}

/** Flat reticles over a page whose research is hidden, but for what is under each one: sharp in the middle, fading toward the edge. */
export function createLenses(parts: Parts, dials: Dials) {
  const { stage } = parts;
  let reticles: Reticle[] = [];
  let frame = 0;
  let last = performance.now();

  // Where the needle rests: toward the words, on whichever side they are.
  /** How far out its ticks can reach, as drawn, and where its words start, kept clear of them. */
  const outer = () => DISC.r + dials.dial.values.gap + LONGEST;
  const wordsX = () => WORDS.x + dials.dial.values.gap;
  const glass = createGlass(parts.glass);

  const rest = (flip: boolean) => ((flip ? 360 - ACCENT : ACCENT) * Math.PI) / 180;

  /** The colours for the mode the page is in. */
  const colours = () => {
    const g = dials.glass.values;
    if (g.on) return { page: g.skyBottom, research: g.research, tick: g.tick, accent: accentHex(dials), words: g.words };
    if (dials.mode.values.dark) return { ...dials.dark.values, accent: accentHex(dials) };
    return { page: dials.page.values.page, research: dials.lens.values.ink, tick: dials.dial.values.tick, accent: accentHex(dials), words: "#000000" };
  };

  const unit = () => Math.min(stage.clientWidth / 1728, stage.clientHeight / 1117);
  /** The smallest and largest it may be, for this window. */
  const sizes = () => {
    const { smallest, largest } = dials.reticles.values;
    return [Math.min(smallest, largest) * unit(), Math.max(smallest, largest) * unit()];
  };
  /** The words are one size, whatever size the dial is: that of the larger one as drawn. */
  const type = () => Math.max(12, WORDS.size * unit());
  /** How wide the longest line of words is, set in that type. */
  let longest = 0;
  const measure = () => {
    const g = document.createElement("canvas").getContext("2d")!;
    const size = type();
    g.font = `500 ${size}px "ABC Diatype Mono", ui-monospace, monospace`;
    longest = Math.max(...LINES.flat().map((line) => g.measureText(line.toUpperCase()).width + line.length * size * 0.04));
  };
  /** Where something is on the stage: all of it, including anything inside that spills out of its box, as the buttons do in a narrow window. */
  const local = (element: HTMLElement) => {
    const s = stage.getBoundingClientRect();
    const boxes = [element, ...element.querySelectorAll("*")].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
    const left = Math.min(...boxes.map((r) => r.left));
    const right = Math.max(...boxes.map((r) => r.right));
    const top = Math.min(...boxes.map((r) => r.top));
    const bottom = Math.max(...boxes.map((r) => r.bottom));
    return { left: left - s.left, right: right - s.left, top: top - s.top, bottom: bottom - s.top };
  };

  const build = () => {
    for (const r of reticles) {
      r.under.remove();
      r.over.remove();
    }
    reticles = [];
    const count = dials.reticles.values.count;
    const coin = Math.random() < 0.5;
    for (let i = 0; i < count; i++) {
      const under = document.createElement("div");
      const over = document.createElement("div");
      over.className = styles.over;
      const canvas = document.createElement("canvas");
      const words = document.createElement("div");
      words.className = styles.words;
      over.append(canvas, words);
      parts.over.append(over);
      const size = sizes()[1];
      reticles.push({ under, over, canvas, words, x: -1e4, y: -1e4, size, sizeFrom: size, sizeTo: size, from: [-1e4, -1e4], to: [-1e4, -1e4], t: 1, seconds: 1, wait: 0, moving: false, flip: false, nextFlip: false, needle: 0, needleFrom: 0, needleBy: 0, reach: 1, lines: [], pending: null, drawn: "", slosh: [0, 0], sloshBy: [0, 0], speed: 0, was: [-1e4, -1e4], right: i % 2 === 0, big: (i % 2 === 0) === coin });
    }
    // Placed at once, as if they had been there all along.
    reticles.forEach((r, i) => {
      const spot = pick(i, true);
      if (spot) [r.x, r.y, r.flip, r.size] = [spot.x, spot.y, spot.flip, spot.size];
      r.sizeFrom = r.sizeTo = r.size;
      r.from = r.to = [r.x, r.y];
      r.nextFlip = r.flip;
      r.needle = rest(r.flip);
    });
    restyle();
  };

  /** Where the words go: a box, given where it stops, how big it is, and which side they are on. Three lines, each older one a step back toward the dial and up. */
  const wordsBox = (x: number, y: number, size: number, flip: boolean) => {
    const s = size / FRAME;
    const u = type() / WORDS.size;
    const [stepX, stepY] = [WORDS.stepX * u, WORDS.stepY * u];
    const top = y + WORDS.y * s - 2 * stepY;
    const bottom = y + WORDS.y * s + type();
    const anchor = flip ? x - wordsX() * s : x + wordsX() * s;
    return flip ? { left: anchor - longest, right: anchor + 2 * stepX, top, bottom } : { left: anchor - 2 * stepX, right: anchor + longest, top, bottom };
  };

  /** How far from its middle a lens reaches, ticks and all, with a little room. */
  const reach = (size: number) => (outer() / FRAME) * size + 10;

  const grow = (box: { left: number; right: number; top: number; bottom: number }, by: number) => ({ left: box.left - by, right: box.right + by, top: box.top - by, bottom: box.bottom + by });

  type Spot = { x: number; y: number; size: number; flip: boolean };

  /** Somewhere new for one of them, at a new size: in the right half, well clear of the headline, the menu and the logos, never mostly behind the phone, and clear of the others and their paths. */
  const pick = (i: number, first = false): Spot | null => {
    // Stricter first; looser only if nowhere is left, and never about the words on the page.
    for (const loose of [0, 1, 2]) {
      const spot = pickAt(i, first, loose);
      if (spot) return spot;
    }
    return null;
  };

  const pickAt = (i: number, first: boolean, loose: number) => {
    const { clientWidth: w, clientHeight: h } = stage;
    const clear = CLEAR * unit();
    // The menu stays at the top of the window as the page scrolls: kept clear of where it is with the page at the top.
    const nav = local(parts.nav);
    const scrolled = scrollY;
    const menu = { ...nav, top: nav.top - scrolled, bottom: nav.bottom - scrolled };
    const keepOff = [local(parts.hero), menu, local(parts.logos)].map((box) => grow(box, clear));
    const phone = local(parts.device);
    const [smallest, largest] = sizes();
    const me = reticles[i];
    const o = dials.reticles.values;
    const pair = o.pair && reticles.length >= 2;
    const here: [number, number] = [me?.x ?? w / 2, me?.y ?? h / 2];
    const candidates: (Spot & { far: number })[] = [];
    for (let k = 0; k < 600 && candidates.length < 40; k++) {
      // Smaller ones, the harder it is to find room.
      // As a pair, one from the big end of the sizes and one from the small, so one is always clearly the bigger.
      const share = Math.min(0.5, o.contrast + loose * 0.1) * Math.random();
      const size = pair && me ? (me.big ? largest - (largest - smallest) * share : smallest + (largest - smallest) * share) : smallest + (largest - smallest) * Math.random() ** (1 + loose);
      const r = size / 2;
      // All of it in the right half, and in the window.
      const x = w / 2 + r + Math.random() * (w / 2 - 2 * r - 8);
      const y = r + 8 + Math.random() * (h - 2 * r - 16);
      if (x - r < w / 2 || x + r > w) continue;
      if (keepOff.some((box) => fromBox(x, y, box) < r)) continue;
      // Against the phone: tucked in by a clear amount, or well clear of it; never its middle behind it, and never just grazing its edge.
      const byPhone = fromBox(x, y, phone);
      const tucked = byPhone >= r * 0.3 && byPhone <= r * 0.65;
      const clearOf = byPhone >= r + (loose ? 8 : 28) * unit();
      if (!(tucked || clearOf || (loose === 2 && byPhone >= r * 0.3))) continue;
      // Its words on the side away from the phone, or else the other side, so long as they are clear.
      // As a pair, each keeps to its own side of the phone: one left of it, one right.
      // Clearly to that side: its middle no further in than a quarter of the way across the phone.
      const quarter = (phone.right - phone.left) / 4;
      if (pair && me && (me.right ? x < phone.right - quarter : x > phone.left + quarter)) continue;
      const away = x < (phone.left + phone.right) / 2;
      const flip = [away, !away].find((side) => {
        const box = wordsBox(x, y, size, side);
        return box.left > 8 && box.right < w - 8 && box.top > 8 && !overlaps(box, phone) && !keepOff.some((off) => overlaps(box, off));
      });
      if (flip === undefined) continue;
      const words = wordsBox(x, y, size, flip);
      const crowded = reticles.some((o, j) => {
        if (j === i || !o || o.x < -1e3) return false;
        // Well apart: never near enough to look stuck together.
        const gap = (o.sizeTo / 2 + r) * (loose ? 1.2 : 1.35);
        if (Math.hypot(x - o.to[0], y - o.to[1]) < gap) return true;
        // Words never on another lens, nor another lens on its words: where it is going, or anywhere on its way there.
        const theirs = wordsBox(o.to[0], o.to[1], o.sizeTo, o.nextFlip);
        if (overlaps(grow(words, 12), theirs)) return true;
        if (fromBox(o.to[0], o.to[1], words) < reach(o.sizeTo)) return true;
        if (fromBox(x, y, theirs) < reach(size)) return true;
        if (!first) {
          const from = me?.size ?? size;
          for (let k = 1; k < 16; k++) {
            const t = k / 16;
            if (fromBox(here[0] + (x - here[0]) * t, here[1] + (y - here[1]) * t, theirs) < reach(from + (size - from) * t)) return true;
          }
        }
        // Its way there passes neither where the other is, nor where it is going.
        const pass = (Math.max(o.size, o.sizeTo) / 2 + Math.max(me?.size ?? size, size) / 2) * 1.02;
        return !first && loose < 2 && (fromSegment(o.to[0], o.to[1], here, [x, y]) < pass || fromSegment(o.x, o.y, here, [x, y]) < pass);
      });
      if (crowded) continue;
      candidates.push({ x, y, size, flip, far: Math.hypot(x - here[0], y - here[1]) });
    }
    if (!candidates.length) return null;
    if (first) return candidates[0];
    // A confident move: one of the further ones.
    candidates.sort((a, b) => b.far - a.far);
    return candidates[Math.floor(Math.random() * Math.min(candidates.length, 6))];
  };

  /** Free, it may be either size; otherwise, as a pair, the other size to the one across the phone from it. */
  const send = (i: number, wait: number, free = false) => {
    const r = reticles[i];
    if (!r) return false;
    const was = r.big;
    const across = reticles.find((o) => o !== r && o.right !== r.right);
    if (dials.reticles.values.pair && across) r.big = free ? Math.random() < 0.5 : !across.big;
    const spot = pick(i);
    if (!spot) {
      r.big = was;
      return false;
    }
    r.from = [r.x, r.y];
    r.to = [spot.x, spot.y];
    r.sizeFrom = r.size;
    r.sizeTo = spot.size;
    r.nextFlip = spot.flip;
    r.t = 0;
    r.wait = wait;
    r.moving = true;
    const far = Math.hypot(spot.x - r.x, spot.y - r.y);
    r.seconds = dials.reticles.values.seconds * Math.min(1.4, Math.max(0.75, Math.sqrt(far / (Math.max(r.size, spot.size) * 2))));
    return true;
  };

  /** Its words: the newest at the bottom, nearest the accent, older ones stepping away and fading. */
  const write = (r: Reticle) => {
    const shown = r.lines.slice(-3);
    r.words.innerHTML = "";
    shown.forEach((line, k) => {
      const age = shown.length - 1 - k;
      const p = document.createElement("p");
      p.textContent = (line.done ? LINES[line.step % LINES.length][1] : LINES[line.step % LINES.length][0]).toUpperCase();
      p.dataset.age = String(age);
      if (!line.done && age === 0) p.dataset.live = "true";
      r.words.append(p);
    });
  };

  const restyle = () => {
    const ink = dials.lens.values;
    const c = colours();
    for (const plane of parts.planes) {
      for (const name of ["--text", "--diagram", "--second"]) plane.style.setProperty(name, c.research);
      plane.style.setProperty("--accent", c.accent);
      plane.style.setProperty("--paper", c.page);
    }
    parts.sharp.style.opacity = String(ink.opacity);
    const g = dials.glass.values;
    const inside = parts.sharp.querySelector<HTMLElement>(`.${styles.plane}`);
    // With the glass, what passes through each globe is added on as light: bright against the glass and the sky.
    parts.sharp.style.mixBlendMode = g.on ? "plus-lighter" : "";
    if (g.on) parts.sharp.style.opacity = String(g.throughOpacity);
    if (g.on && inside) for (const name of ["--text", "--diagram", "--second", "--accent"]) inside.style.setProperty(name, g.through);
    stage.style.setProperty("--accent", c.accent);
    // The one brand colour, for everything that was blue: logos, the phones, the lines below.
    document.documentElement.style.setProperty("--brand", c.accent);
    stage.style.setProperty("--words", c.words);
    measure();
    // Room for it at its largest: it grows and shrinks inside that.
    const room = sizes()[1] * ((outer() + 4) * 2) / FRAME;
    const u = type() / WORDS.size;
    for (const r of reticles) {
      r.drawn = "";
      r.over.style.width = r.over.style.height = `${room}px`;
      const dpr = Math.min(2, devicePixelRatio || 1);
      r.canvas.width = r.canvas.height = Math.round(room * dpr);
      r.words.style.fontSize = `${type()}px`;
      r.words.style.setProperty("--step-x", `${WORDS.stepX * u}px`);
      r.words.style.setProperty("--step-y", `${WORDS.stepY * u}px`);
      r.words.hidden = !dials.dial.values.labels;
    }
  };

  /** Where the research sits: centred, and there it stays; only the dials move over it. */
  const arrangePlanes = () => {
    const { clientWidth: w, clientHeight: h } = stage;
    const zoom = Math.max(w / 1740, h / 1080) * dials.page.values.size;
    for (const plane of parts.planes) plane.style.zoom = String(zoom);
  };

  const draw = (r: Reticle) => {
    const key = `${r.x.toFixed(1)}|${r.y.toFixed(1)}|${r.size.toFixed(2)}|${r.needle.toFixed(4)}|${r.reach.toFixed(3)}|${r.flip}`;
    if (key === r.drawn) return;
    r.drawn = key;
    const size = r.size;
    const s = size / FRAME;
    const flip = r.flip ? -1 : 1;
    const room = parseFloat(r.over.style.width) || size;
    r.over.style.transform = `translate(${r.x - room / 2}px, ${r.y - room / 2}px)`;
    r.words.dataset.flip = r.flip ? "true" : "";

    const cx = room / 2 + DIAL.x * s * flip;
    const cy = room / 2 + DIAL.y * s;
    // The words, beside where the needle rests: placed by the dial's size, set in type of one size.
    r.words.style.left = `${cx + wordsX() * s * flip}px`;
    r.words.style.top = `${cy + WORDS.y * s}px`;

    const g = r.canvas.getContext("2d")!;
    const px = r.canvas.width / room;
    g.setTransform(px, 0, 0, px, 0, 0);
    g.clearRect(0, 0, room, room);
    const d = dials.dial.values;
    const ticks = Math.round(d.ticks);
    // Each tick starts a clear gap out from the glass, and reaches outward from there: never into it.
    const inner = (DISC.r + d.gap) * s;
    // Every tick the same weight, square ended, at its own fixed place: only their lengths change.
    g.lineCap = "butt";
    g.lineWidth = Math.max(1, 1.1 * s);
    const c = colours();
    const [ink, accent] = [rgb(c.tick), rgb(c.accent)];
    for (let k = 0; k < ticks; k++) {
      const angle = (k / ticks) * Math.PI * 2;
      const major = k % 5 === 0;
      const cardinal = k % (ticks / 4) === 0;
      // How far it is from the needle, in degrees.
      let off = ((angle - r.needle) * 180) / Math.PI;
      off = ((off % 360) + 540) % 360 - 180;
      // Drawn out toward the needle, smoothly either side of it.
      const near = Math.exp(-((off / d.spread) ** 2)) * d.swell * r.reach;
      // Only the needle itself in color: whichever tick it is over, or between two as it passes.
      const lit = Math.exp(-((off / 1.4) ** 2)) * r.reach;
      const length = ((cardinal ? 13 : major ? 10 : 6) + 16 * near + 5 * lit) * s;
      const alpha = Math.min(1, d.strength * (cardinal ? 1 : major ? 0.75 : 0.45) + (1 - d.strength * 0.45) * Math.min(1, near));
      const color = ink.map((c, n) => Math.round(c + (accent[n] - c) * lit));
      g.strokeStyle = `rgba(${color.join(", ")}, ${Math.max(alpha, lit).toFixed(3)})`;
      const [sx, sy] = [Math.sin(angle), -Math.cos(angle)];
      g.beginPath();
      g.moveTo(cx + sx * inner, cy + sy * inner);
      g.lineTo(cx + sx * (inner + length), cy + sy * (inner + length));
      g.stroke();
    }
  };

  let lastMask = "";
  const masks = () => {
    const l = dials.lens.values;
    const sharp: string[] = [];
    const holes: string[] = [];
    reticles.forEach((r) => {
      const s = r.size / FRAME;
      const x = r.x + DISC.x * s * (r.flip ? -1 : 1);
      const y = r.y + DISC.y * s;
      const R = DISC.r * s * l.reveal;
      const a = R * l.sharp;
      // Clear in the middle, then a light vignette out to its edge.
      const at = `circle at ${x.toFixed(1)}px ${y.toFixed(1)}px`;
      sharp.push(`radial-gradient(${at}, #000 ${a.toFixed(1)}px, rgb(0 0 0 / 0.55) ${((a + R) / 2).toFixed(1)}px, transparent ${R.toFixed(1)}px)`);
      // The blur, the other way round: none where the lens is clear, coming back only as the lens fades.
      holes.push(`radial-gradient(${at}, transparent ${a.toFixed(1)}px, rgb(0 0 0 / 0.45) ${((a + R) / 2).toFixed(1)}px, #000 ${R.toFixed(1)}px)`);
    });
    const none = "linear-gradient(transparent, transparent)";
    const value = sharp.join(", ") || none;
    // Only when one has moved: setting them again makes the page paint them again.
    if (value === lastMask) return;
    lastMask = value;
    parts.sharp.style.maskImage = value;
    parts.sharp.style.setProperty("-webkit-mask-image", value);
    // Where it starts, on the right of the page, then every lens cut out of it.
    const edge = "linear-gradient(90deg, transparent calc(100% * 886 / 1728), #000 calc(100% * 896 / 1728))";
    const blurred = [edge, ...holes].join(", ");
    parts.blurred.style.maskImage = blurred;
    parts.blurred.style.setProperty("-webkit-mask-image", blurred);
    parts.blurred.style.maskComposite = "intersect";
    parts.blurred.style.setProperty("-webkit-mask-composite", [edge, ...holes].map(() => "source-in").join(", "));
  };

  /** The globes, each frame: the pool in each thrown against the way it is going, on a spring, so it rocks back as it settles. */
  let blank = false;
  const paintGlass = (dt: number) => {
    const g = dials.glass.values;
    if (!glass) return;
    if (!g.on) {
      if (!blank) glass.draw([], g as never);
      blank = true;
      return;
    }
    blank = false;
    const discs = reticles.filter((r) => r.x > -1e3).map((r) => {
      const radius = (DISC.r / FRAME) * r.size;
      const [vx, vy] = r.was[0] > -1e3 && dt > 0 ? [(r.x - r.was[0]) / dt / (radius * 2), (r.y - r.was[1]) / dt / (radius * 2)] : [0, 0];
      r.was = [r.x, r.y];
      r.speed += (Math.hypot(vx, vy) - r.speed) * Math.min(1, dt * 8);
      // Pulled toward lagging behind its motion; stiff enough to settle in a second or so, looser the more it wobbles.
      const target = [Math.max(-0.8, Math.min(0.8, -vx * 0.35 * g.react)), Math.max(-0.3, Math.min(0.3, -Math.abs(vx) * 0.08 * g.react + vy * 0.12 * g.react))];
      const stiff = 70;
      const damp = 2 * Math.sqrt(stiff) * (1 - 0.85 * g.wobble);
      for (const k of [0, 1]) {
        r.sloshBy[k] += ((target[k] - r.slosh[k]) * stiff - r.sloshBy[k] * damp) * dt;
        r.slosh[k] += r.sloshBy[k] * dt;
      }
      return { x: r.x, y: r.y, r: radius, sloshX: r.slosh[0], sloshY: r.slosh[1], speed: r.speed };
    });
    glass.draw(discs, g);
  };

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // Nothing to do while the page has scrolled on past it.
    if (stage.getBoundingClientRect().bottom < 0) return;
    const o = dials.reticles.values;

    reticles.forEach((r) => {
      if (r.moving) {
        if (r.wait > 0) r.wait -= dt;
        else {
          if (r.t === 0) {
            // Its words go as it sets off. The needle sweeps round the way it is going, to rest by the side its words will be on.
            r.words.dataset.away = "true";
            r.flip = r.nextFlip;
            const way = r.to[0] >= r.from[0] ? 1 : -1;
            let by = rest(r.flip) - r.needle;
            by = ((by % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
            if (way < 0) by -= Math.PI * 2;
            r.needleFrom = r.needle;
            r.needleBy = by + way * Math.PI * 2 * Math.round(o.spin);
          }
          r.t = Math.min(1, r.t + dt / r.seconds);
          const e = bezier([o.easeIn, 0, o.easeOut, 1], r.t);
          r.x = r.from[0] + (r.to[0] - r.from[0]) * e;
          r.y = r.from[1] + (r.to[1] - r.from[1]) * e;
          r.size = r.sizeFrom + (r.sizeTo - r.sizeFrom) * e;
          r.needle = r.needleFrom + r.needleBy * e;
          // The ticks draw in while it travels, and reach out again as it lands.
          r.reach = 1 - o.contract * Math.sin(Math.PI * Math.min(1, r.t * 1.15));
          if (r.t >= 1) {
            r.reach = 1;
            r.needle = rest(r.flip);
            r.moving = false;
            if (r.pending !== null) {
              r.lines.push({ step: r.pending, done: false });
              r.pending = null;
            }
            write(r);
            delete r.words.dataset.away;
          }
        }
      }
      draw(r);
    });
    masks();
    paintGlass(dt);
  };

  let lastStep = -1;
  /** Where the phone has got to: each step sends one of them after something new; a new question sends them all. */
  const cue = (step: number, steps: number) => {
    if (step === lastStep) return;
    const fresh = step === 0 && lastStep !== 0;
    lastStep = step;
    // What was being looked for is found.
    for (const r of reticles) {
      for (const line of r.lines) line.done = true;
      if (!r.moving) write(r);
    }
    if (step < 0 || !reticles.length) return;
    if (step >= steps) return;
    if (fresh) {
      for (const r of reticles) {
        r.lines = [];
        write(r);
      }
      // All of them, one just after another.
      const order = reticles.map((_, i) => i).sort(() => Math.random() - 0.5);
      // The first to go may swap which is the big one; the rest follow suit.
      order.forEach((i, k) => send(i, k * dials.reticles.values.stagger, k === 0));
      reticles[step % reticles.length].pending = step;
      return;
    }
    const i = step % reticles.length;
    if (send(i, 0)) reticles[i].pending = step;
    else {
      reticles[i].lines.push({ step, done: false });
      write(reticles[i]);
    }
  };

  // A new window size can put the headline or the buttons where a dial is: each one is placed again, as if it had been there all along.
  let lastSize = "";
  const resize = () => {
    restyle();
    arrangePlanes();
    const size = `${stage.clientWidth}x${stage.clientHeight}`;
    if (size === lastSize || !reticles.length) return;
    lastSize = size;
    for (const r of reticles) [r.x, r.y, r.to, r.from] = [-1e4, -1e4, [-1e4, -1e4], [-1e4, -1e4]];
    reticles.forEach((r, i) => {
      const spot = pick(i, true);
      if (!spot) return;
      [r.x, r.y, r.flip, r.nextFlip, r.size] = [spot.x, spot.y, spot.flip, spot.flip, spot.size];
      r.sizeFrom = r.sizeTo = r.size;
      r.from = r.to = [r.x, r.y];
      r.moving = false;
      r.t = 1;
      r.reach = 1;
      r.needle = rest(r.flip);
      if (r.pending !== null) {
        r.lines.push({ step: r.pending, done: false });
        r.pending = null;
        write(r);
      }
      delete r.words.dataset.away;
    });
  };

  const subscriptions = [
    dials.reticles.subscribe(() => {
      if (reticles.length !== dials.reticles.values.count) build();
      else {
        // Kept within the new sizes.
        const [smallest, largest] = sizes();
        for (const r of reticles) r.size = r.sizeFrom = r.sizeTo = Math.min(largest, Math.max(smallest, r.size));
        restyle();
      }
    }),
    dials.lens.subscribe(restyle),
    dials.dial.subscribe(restyle),
    dials.accent.subscribe(restyle),
    dials.page.subscribe(resize),
    dials.dark.subscribe(restyle),
    dials.mode.subscribe(restyle),
    dials.glass.subscribe(restyle),
  ];

  arrangePlanes();
  build();
  frame = requestAnimationFrame(loop);

  return {
    cue,
    resize,
    settled: () => reticles.every((r) => !r.moving),
    destroy() {
      cancelAnimationFrame(frame);
      glass?.destroy();
      for (const unsubscribe of subscriptions) unsubscribe();
      for (const r of reticles) {
        r.under.remove();
        r.over.remove();
      }
    },
  };
}
