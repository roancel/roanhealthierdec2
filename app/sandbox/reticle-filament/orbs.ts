import * as THREE from "three";
import type { mountReticleControls } from "./controls";
import { MAX_ORBS, type Phone, type Placed } from "./orbit";
import { createOrbScene } from "./orb-scene";
import { channels } from "./orb-tint";
import { printField } from "./print-field";
import { getEditing, getPoses } from "./orb-poses";
import { createPetri } from "./petri-dish";
import { createWords } from "./words-layer";
import { createRollHandles } from "./roll-handles";
import { nextSpot, rollOn, setOff, wayClear, type Roller, type Spot, type Trip } from "./roll";
import { SHEET } from "./sheet-size";
import { SHIFT } from "./fade";
import { dialAt } from "./dial-motion";
import { createVizOverlay } from "./viz-overlay";
import { createPatchOverlay } from "./patch-overlay";
import { createTraceOverlay, TRACE } from "./trace-overlay";
import { orbSlots, type OrbSlot } from "./orb-slots";

const DENSITY = 2.6;
/** How far behind the phone the page lies, for a phone 768 pixels tall. */
const PAGE_DEPTH = 340;
/** What on the page is worth stopping over. */
const WORTH = "svg, svg text, svg circle, tr, article, dl > div, header, p, cite";
/** Seconds to turn from glass to outline, and back. */
const TURN = 0.9;
const LEAVE = 0.6;
/** Seconds the research takes to slide to somewhere new, for a new question. */
const PAN_SECONDS = 2.6;

/**
 * The ring's two arcs at time t, as on Dec 1: the leading ends race round until the arcs close into the whole ring, it holds, then the trailing ends catch up, leaving the arcs somewhere new.
 * And how far out the hash marks reach: drawn in while the ring is in two, out in full as it closes.
 */
function ringArcs(t: number, f: { animate: boolean; cycle: number; arcLength: number; dashPulse: number }) {
  if (!f.animate) return { start: 0, length: Math.PI, dash: 1 };
  const least = THREE.MathUtils.degToRad(Math.min(f.arcLength, 179));
  const sweep = Math.PI - least;
  const cycles = t / Math.max(0.5, f.cycle);
  const index = Math.floor(cycles);
  const u = cycles - index;
  // Its head grows · the whole ring · its tail catches up · two arcs.
  const grow = THREE.MathUtils.smootherstep(u, 0, 0.38);
  const catchUp = THREE.MathUtils.smootherstep(u, 0.56, 0.92);
  const length = least + (grow - catchUp) * sweep;
  const whole = THREE.MathUtils.smootherstep((length - least) / Math.max(1e-3, sweep), 0.7, 1);
  return { start: (index + catchUp) * sweep, length, dash: 1 - f.dashPulse * (1 - whole) };
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Glass balls rolling over the page behind the phone, each with a cross held inside, stopping over one finding and then another. */
export function createOrbs(parts: { stage: HTMLElement; plane: HTMLElement; canvas: HTMLCanvasElement; veil: HTMLElement; device: HTMLElement; hero: HTMLElement; nav: HTMLElement; labels?: HTMLElement | null; viz?: SVGSVGElement | null; patches?: SVGSVGElement | null; traces?: SVGSVGElement | null; top?: HTMLCanvasElement | null }, dials: ReturnType<typeof mountReticleControls>, isDay: () => boolean) {
  const { stage, plane, canvas, veil, device, hero, nav, labels } = parts;
  const overlay = parts.viz ? createVizOverlay(parts.viz) : null;
  const patchOverlay = parts.patches ? createPatchOverlay(parts.patches) : null;
  const traceOverlay = parts.traces ? createTraceOverlay(parts.traces) : null;
  /** A scene of its own for each other place on the page that shows the orb, and the printed research for it. */
  const slotScenes = new Map<OrbSlot, NonNullable<ReturnType<typeof createOrbScene>>>();
  let printed: HTMLCanvasElement | null = null;
  /** Export (dev only, window.__orbExport): 0, the page as usual; 1, the page with no orbs; 2, what the glass looks through, unbent. */
  let exportMode = 0;
  /** The petri dish (Petri dish › on): drawn instead of the orbs, made the first time it is wanted. */
  let petri: ReturnType<typeof createPetri> | null = null;
  let petriWas: Spot | null = null;
  /** What each step of the thinking finds, very shortly: the first search, then the research brief. */
  const TRACE_LABELS = [
    ["14 trials nearby", "212 ESR1 papers", "PIK3CA match"],
    ["Records ready", "123 sources", "2 trials fit"],
  ];
  /** The thinking trace: which orb shows it this step, what it says, how long since it landed, and how much of it shows. */
  const trace = { roller: null as Roller | null, label: "", t: 0, fade: 0, setOff: false, ending: true, dir: 0 };
  let searches = 0;
  const scene = createOrbScene(canvas);
  if (!scene) return null;
  /** The headline and prompt, for the glass to bend (Glass › bendWords). */
  const words = createWords(stage);
  // A second layer over everything (headline, phone, nav), for an orb that goes over all of it.
  const topScene = parts.top ? createOrbScene(parts.top, true) : null;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let [wait, previous] = [Infinity, performance.now()];
  let day = isDay() ? 1 : 0;
  let size = { width: 0, height: 0 };
  let phone: Phone = { x: 0, y: 0, width: 1, height: 1, round: 0 };
  let rollers: Roller[] = [];
  const spin = new THREE.Matrix4();
  const flat = new THREE.Matrix3();
  /** Where the research has slid to, in pixels: after each thought it moves on, at a slant. */
  const pan = { x: 0, y: 0, from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, t: 1 };
  /** One sheet of the research, as large as it is drawn. */
  const sheetSize = () => {
    const zoom = Number(plane.style.zoom || 1);
    return { w: zoom * SHEET.width, h: zoom * SHEET.height };
  };
  const panTo = () => {
    const unit = phone.height / 768;
    // Never straight across or up: a slant, in any of the four ways.
    const turn = Math.floor(Math.random() * 4) * (Math.PI / 2) + 0.35 + Math.random() * 0.5;
    const far = (720 + Math.random() * 280) * unit;
    pan.from = { x: pan.x, y: pan.y };
    pan.to = { x: pan.x + Math.cos(turn) * far, y: pan.y + Math.sin(turn) * far };
    pan.t = 0;
  };
  /** The sheets repeat, each column a share lower than the last: once still, back to the nearest same place. */
  const wrap = () => {
    const { w, h } = sheetSize();
    while (pan.x >= w) [pan.x, pan.y] = [pan.x - w, pan.y + SHIFT * h];
    while (pan.x < 0) [pan.x, pan.y] = [pan.x + w, pan.y - SHIFT * h];
    pan.y = ((pan.y % h) + h) % h;
    pan.from = pan.to = { x: pan.x, y: pan.y };
  };
  /** The hero orb, in place of the phone: how it is turned, and how far the world has slid under it, in pixels. */
  let heroTurn = new THREE.Quaternion();
  const heroShift = { x: 0, y: 0 };
  /** Snapping: seconds into its moves, how far along it had got, and which way it was moving last frame. */
  const heroSnap = { clock: 0, along: 0, mode: "", move: -1, angle: 0, hold: -1, distance: 0, u: 1 };
  /** What the phone is doing: waiting with the question, searching for one step of the research, or answered. */
  let mode: "idle" | "search" | "done" = "idle";
  let cued = NaN;
  let previousCue = NaN;

  const resize = () => {
    const frame = stage.getBoundingClientRect();
    const box = device.getBoundingClientRect();
    size = { width: stage.clientWidth, height: stage.clientHeight };
    const was = phone;
    // Everything about the orbs is sized by the phone. With the phone hidden (the orb hero), size them as if it were there: 768 of the hero's unit tall.
    if (!box.height) {
      const u = Math.min(window.innerWidth / 1728, window.innerHeight / 1000);
      phone = { x: was.x || size.width * 0.72, y: was.y || window.innerHeight / 2, width: 353.245 * u, height: 768 * u, round: 61.51 * u };
      return;
    }
    phone = { x: box.left - frame.left + box.width / 2, y: box.top - frame.top + box.height / 2, width: box.width, height: box.height, round: (box.height / 768) * 61.51 };
    // The page is laid out around the phone: where the window changes, the orbs keep their places by it, not by the window.
    if (!rollers.length || (was.x === phone.x && was.y === phone.y && was.height === phone.height)) return;
    const k = phone.height / was.height;
    const move = (s: Spot) => Object.assign(s, { x: phone.x + (s.x - was.x) * k, y: phone.y + (s.y - was.y) * k });
    const radius = dials.roll.values.size * (phone.height / 768);
    for (const roller of rollers) {
      move(roller);
      if (roller.trip) {
        // The whole way moves with it: its first point is where it set off from.
        for (const s of [...roller.trip.path, ...roller.trip.via]) move(s);
        roller.trip.along = roller.trip.along.map((d) => d * k);
        roller.trip.to = move({ ...roller.trip.to });
        // Where it was going may now be by the headline: it stops, and goes on from where it is.
        if (!inSight(radius)(roller.trip.to)) [roller.trip, roller.rest] = [null, 0.2];
      } else if (!inSight(radius)({ x: roller.x, y: roller.y })) roller.rest = Math.min(roller.rest, 0.2);
    }
  };
  resize();

  /** How much of its final size the sheet has while it is still coming in. */
  const arrived = () => {
    const matrix = getComputedStyle(plane).transform;
    return matrix === "none" ? 1 : Number(matrix.slice(7).split(",")[0]);
  };

  /** The findings on the page, where they will be once the sheet has come all the way in. */
  const spots = (): Spot[] => [...plane.querySelectorAll(WORTH)].flatMap(seenAt);
  /** Where on the page something on the sheet is, once the sheet has come all the way in: in every one of the repeated sheets that is in view. */
  const seenAt = (element: Element): Spot[] => {
    const frame = stage.getBoundingClientRect();
    const grow = 1 / Math.max(0.05, arrived());
    const [cx, cy] = [size.width / 2, size.height / 2];
    const { w, h } = sheetSize();
    {
      const b = element.getBoundingClientRect();
      if (!b.width || !b.height) return [];
      const x = cx + (b.left - frame.left + b.width / 2 - cx) * grow;
      const y = cy + (b.top - frame.top + b.height / 2 - cy) * grow;
      // Where it is once the research has slid, in whichever of the repeated sheets is in view.
      const seen: Spot[] = [];
      for (let column = -2; column <= 2; column++) {
        for (let row = -2; row <= 3; row++) {
          const at = { x: x + column * w - pan.to.x, y: y + (row - column * SHIFT) * h - pan.to.y };
          if (at.x > -40 && at.x < size.width + 40 && at.y > -40 && at.y < size.height + 40) seen.push(at);
        }
      }
      return seen;
    }
  };
  /** Resting points (Roll › restPoints): the three the field composer marks on the sheet, taken in turn by the largest orb, its middle over each. */
  let restTurn = 0;
  /** Poses (Roll › poses): the next resting state to go to, and the one the leader is at or on its way to (-1 for none). */
  let poseTurn = 0;
  let poseOn = -1;
  /** Posing, the tail on its way: the leader's way there (its trip), where behind it along that way each of the others is at the start and is to be at the end (pixels), and the way back from the leader's start through where the others were. */
  /** Posing: the leader's way there (its trip), and each of the others' own curve to its place (a cubic: from, two pulls, to), begun a beat after the leader, so they trail it in time and land as it lands. */
  const tail = { trip: null as Trip | null, curves: [null, null, null] as ({ a: Spot; b: Spot; c: Spot; d: Spot } | null)[] };
  /** Posing: how far into the leader's way (a share of its time) each of the others sets off. */
  const TRAIL_DELAY = [0, 0.1, 0.2];
  const poseSpot = (state: number, orb: number): Spot => {
    const at = getPoses()[state][orb];
    return { x: at.x * size.width, y: at.y * roomHeight() };
  };
  /** Back and forth (Roll › between): the point it is at, or on its way to (0, the first; 1, the second). */
  let betweenAt = 0;
  const betweenSpot = (which: number): Spot => {
    const o = dials.roll.values;
    const s = which === 0 ? { x: o.fromX * size.width, y: o.fromY * roomHeight() } : { x: o.toX * size.width, y: o.toY * roomHeight() };
    if (o.snapBand) {
      // As centerBand slides the gradient to the orb, but the other way round: the orb moved to where the band already lies.
      const env = dials.backdrop.values;
      const unit = phone.height / 768;
      const L = Math.max(40, env.gradientScale * unit);
      const a = (env.angle * Math.PI) / 180;
      const phase = (Math.sin(a) * (s.x - size.width / 2) + Math.cos(a) * (s.y - size.height / 2)) / L + env.gradientPhase;
      let slide = -(o.bandAt * o.size * unit) / L - phase;
      slide -= Math.round(slide);
      // The nearest band that keeps the whole orb on the page: else the nearest.
      const radius = o.size * unit;
      const at = (k: number) => ({ x: s.x + Math.sin(a) * k * L, y: s.y + Math.cos(a) * k * L });
      const inside = (p: Spot) => p.x > radius && p.x < size.width - radius && p.y > radius && p.y < roomHeight() - radius;
      const best = [slide, slide - 1, slide + 1].sort((p, q) => Math.abs(p) - Math.abs(q)).find((k) => inside(at(k))) ?? slide;
      Object.assign(s, at(best));
    }
    return s;
  };
  /** The two points dragged on the page (A, B): where the orb will rest, and the dials set from where one is dropped. */
  const handles = createRollHandles(stage, betweenSpot, (which, at) => {
    const x = Math.min(1, Math.max(0, at.x / size.width)), y = Math.min(1, Math.max(0, at.y / roomHeight()));
    // Exactly where it is put: no snapping to the strip (it would pull the point back to the nearest strip, often where it was);
    // so what the glass shows at each end is wherever on the gradient it rests.
    dials.roll.setValues(which === 0 ? { fromX: x, fromY: y, snapBand: false } : { toX: x, toY: y, snapBand: false });
  });
  /** Back and forth: the way between, straight or bowed (a share of the distance; less than nothing, up the page). */
  const bowed = (from: Spot, to: Spot, bow: number): Spot[] => {
    if (!bow) return [];
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const d = Math.hypot(dx, dy) || 1;
    // Square to the way, turned so that a positive bow always sags down the page, whichever way it goes.
    let [nx, ny] = [-dy / d, dx / d];
    if (ny < 0) [nx, ny] = [-nx, -ny];
    return Array.from({ length: 9 }, (_, k) => {
      const w = (k + 1) / 10;
      const lift = 4 * w * (1 - w) * bow * d;
      return { x: from.x + dx * w + nx * lift, y: from.y + dy * w + ny * lift };
    });
  };
  /** Which resting point the leader is on its way to (1, 2 or 3; 0 for none). */
  let restingOn = 0;
  /** The way the path bows on the way to each point: up, to arc over the top; none set, it sets off the way it faces. Point 1 (coming from 3, across the bottom) arcs up and over. */
  const REST_BOW: Record<number, "up" | undefined> = { 1: "up" };
  const restPoint = (fits: (s: Spot) => boolean): Spot | null => {
    for (let tries = 0; tries < 3; tries++) {
      restingOn = (restTurn % 3) + 1;
      const element = plane.querySelector(`[data-rest="${restingOn}"]`);
      restTurn += 1;
      if (!element) continue;
      // The one in view (the sheet repeats), and that fits on the page; else the one nearest the middle, kept on it.
      const seen = seenAt(element);
      const fit = seen.find(fits);
      if (fit) return fit;
      const middle = seen.sort((a, b) => Math.hypot(a.x - size.width / 2, a.y - size.height / 2) - Math.hypot(b.x - size.width / 2, b.y - size.height / 2))[0];
      if (middle) return middle;
    }
    return null;
  };

  /** How far a place is from the words: the headline and what goes with it, and the nav. */
  const fromWords = (s: Spot) => {
    const frame = stage.getBoundingClientRect();
    return Math.min(...[hero, nav].map((element) => {
      const b = element.getBoundingClientRect();
      const dx = Math.max(b.left - frame.left - s.x, 0, s.x - (b.right - frame.left));
      const dy = Math.max(b.top - frame.top - s.y, 0, s.y - (b.bottom - frame.top));
      return Math.hypot(dx, dy);
    }));
  };
  /** The whole way there, never near the headline. */
  const clear = (radius: number) => (a: Spot, b: Spot) => {
    if (dials.roll.values.anywhere) return true;
    for (let i = 0; i <= 16; i++) if (fromWords({ x: a.x + ((b.x - a.x) * i) / 16, y: a.y + ((b.y - a.y) * i) / 16 }) < radius * 2) return false;
    return true;
  };

  /** How much of the page the orbs keep to: the first screen. The page runs on a little below it (to fade out of sight), but they do not roam there. */
  const roomHeight = () => Math.min(size.height, window.innerHeight);
  /** Where the page shows, away from the headline, and the phone is not in front. */
  const inSight = (radius: number) => (s: Spot) => {
    const width = size.width;
    const height = roomHeight();
    // Anywhere: the whole page is its to cross, words, phone and all; only kept on the page.
    if (dials.roll.values.anywhere) return s.x > radius && s.x < width - radius && s.y > radius && s.y < height - radius;
    if (fromWords(s) < radius * 2) return false;
    const c = dials.page.values;
    if (s.x < radius || s.x > width - radius * 1.05 || s.y < radius * 1.05 || s.y > height - radius * 1.05) return false;
    if (width <= 800) {
      if (s.y < height * 0.56) return false;
    } else if (!dials.roll.values.sides && s.x < width * (c.fadeFrom + (c.fadeTo - c.fadeFrom) * 0.15)) return false;
    if (Math.abs(s.y - height / 2) > height * 0.5 * (1 - c.edges * 0.3)) return false;
    return !(Math.abs(s.x - phone.x) < phone.width / 2 + radius * 0.6 && Math.abs(s.y - phone.y) < phone.height / 2 + radius * 0.6);
  };

  /** Where they come on from and go off to: the right, the top and the bottom, a different one for each, turned round each time. */
  const EDGES = ["right", "top", "bottom"] as const;
  let edgeTurn = Math.floor(Math.random() * 3);
  const edgeFor = (i: number) => EDGES[(i + edgeTurn) % 3];
  /** Just off the page by an edge: somewhere along it, or near a place, right of the headline. */
  const offAt = (edge: (typeof EDGES)[number], radius: number, near?: Spot): Spot => {
    const width = size.width;
    const height = roomHeight();
    const frame = stage.getBoundingClientRect();
    const lo = Math.min(width - radius * 2, Math.max(width * 0.5, hero.getBoundingClientRect().right - frame.left + radius * 2));
    const pick = (a: number, b: number, at?: number) => (at === undefined ? a + Math.random() * (b - a) : Math.min(b, Math.max(a, at + (Math.random() - 0.5) * radius * 3)));
    // At home under the phone: somewhere behind its middle, out of sight.
    if (dials.roll.values.home === "Phone") return { x: phone.x + (Math.random() - 0.5) * phone.width * 0.3, y: phone.y + (Math.random() - 0.5) * phone.height * 0.3 };
    if (edge === "right") return { x: width + radius * 1.6, y: pick(height * 0.2, height * 0.8, near?.y) };
    return { x: pick(lo, width - radius, near?.x), y: edge === "top" ? -radius * 1.6 : height + radius * 1.6 };
  };

  /** Places to roam through on the way, in wide, easy bends, so the way is about as long as wanted; none if none keep clear. */
  const roam = (i: number, from: Spot, to: Spot, radius: number, want: number): Spot[] => {
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const far = Math.hypot(dx, dy);
    if (far < 1 || want <= far * 1.1) return [];
    const [px, py] = [-dy / far, dx / far];
    // On the page and off the words; it may pass behind the phone on the way.
    const ok = (s: Spot) => s.x > radius * 0.8 && s.x < size.width - radius * 0.8 && s.y > radius * 0.8 && s.y < roomHeight() - radius * 0.8 && (dials.roll.values.anywhere || fromWords(s) > radius * 1.8);
    const length = (points: Spot[]) => points.slice(1).reduce((sum, s, k) => sum + Math.hypot(s.x - points[k].x, s.y - points[k].y), 0);
    for (let attempt = 0; attempt < 10; attempt++) {
      const n = attempt < 6 ? 2 : 1;
      let side = Math.random() < 0.5 ? -1 : 1;
      const shape = Array.from({ length: n }, (_, k) => {
        const at = { along: (k + 1) / (n + 1) + (Math.random() - 0.5) * 0.2, off: side * (0.6 + Math.random() * 0.8) };
        side = -side;
        return at;
      });
      const place = (amount: number) => shape.map(({ along, off }) => ({ x: from.x + dx * along + px * off * amount, y: from.y + dy * along + py * off * amount }));
      // As far aside as makes the way long enough, and no further than the page allows.
      let [lo, hi] = [0, Math.max(size.width, size.height)];
      for (let k = 0; k < 18; k++) {
        const mid = (lo + hi) / 2;
        if (length([from, ...place(mid), to]) < want) lo = mid;
        else hi = mid;
      }
      // Shrinking it until it keeps clear, if it can.
      for (let amount = lo; amount > radius * 0.8; amount *= 0.8) {
        const via = place(amount);
        if (via.every(ok) && wayClear(i, crowd(), from, to, radius, via) && [from, ...via, to].slice(1).every((s, k, list) => clear(radius)(k ? list[k - 1] : from, s))) return via;
      }
    }
    return [];
  };

  /** Flocking, each orb's size: the first whole, each after it half the one before. */
  const flockScale = (i: number) => (dials.roll.values.flock ? 0.5 ** i : 1);
  /** Who the leader keeps clear of: flocking, only itself (the others are with it). */
  const crowd = () => (dials.roll.values.flock ? rollers.slice(0, 1) : rollers);
  /** Flocking, where each was last frame, for how it is going. */
  const flock = { was: new WeakMap<Roller, Spot>() };
  /** When the leader last came to rest (seconds, on the frame clock), and whether it was on its way the frame before: for the pulse on landing. */
  const landing = { at: -1e9, fired: null as unknown };

  /** Flocking, the way there: a swoop that sets off the way the leader already faces (its tail behind it), then curves round onto the place, so it never turns back into its tail and the flock swings round as one. */
  const swoop = (from: Spot, to: Spot, radius: number, facing: Spot | null): Spot[] => {
    const chord = Math.hypot(to.x - from.x, to.y - from.y);
    if (chord < radius * 0.5) return [];
    // It may swing out past the window's edge, by as much as its own size, and come back: no bouncing off it.
    const ok = (s: Spot) => s.x > -radius && s.x < size.width + radius && s.y > -radius && s.y < roomHeight() + radius;
    // With nothing behind it yet, any way off will do: aside of straight there.
    const side = Math.random() < 0.5 ? 1 : -1;
    const { x: fx, y: fy } = facing ?? { x: (-(to.y - from.y) / chord) * side, y: ((to.x - from.x) / chord) * side };
    let tight: Spot[] = [];
    for (let lead = Math.max(chord * 0.6, radius * 3); lead > radius * 0.8; lead *= 0.75) {
      const p1 = { x: from.x + fx * lead, y: from.y + fy * lead };
      // Coming in along the line from the first pull, a little way out: a curve, not a corner.
      const back = Math.hypot(to.x - p1.x, to.y - p1.y) || 1;
      const p2 = { x: to.x + ((p1.x - to.x) / back) * chord * 0.35, y: to.y + ((p1.y - to.y) / back) * chord * 0.35 };
      const at = (t: number) => {
        const u = 1 - t;
        return { x: u * u * u * from.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * to.x, y: u * u * u * from.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * to.y };
      };
      const via = [1, 2, 3, 4, 5, 6, 7].map((k) => at(k / 8));
      if (via.every(ok)) return via;
      tight = via;
    }
    // None keeps that close: the tightest one, as it is (still setting off the way it faces, never back into its tail).
    return tight;
  };

  const frame = (now: number) => {
    id = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - previous) / 1000);
    previous = now;
    wait -= dt;
    const { width, height } = size;
    if (!width || !height) return;
    const { roll: o, lamp: a, glass: g, pool: l, reticle: r, page: c, cube: k } = { roll: dials.roll.values, lamp: dials.lamp.values, glass: dials.glass.values, pool: dials.pool.values, reticle: dials.reticle.values, page: dials.page.values, cube: dials.cube.values };
    // The day comes up, and goes, rather than being switched.
    day = still ? Number(isDay()) : Math.min(1, Math.max(0, day + (isDay() ? dt : -dt) / 0.7));
    const t = day * day * (3 - 2 * day);
    const d = dials.day.values;
    const mixed = (night: number, light: number) => night + (light - night) * t;
    const tone = (night: string, light: string) => channels(night).map((v, i) => mixed(v, channels(light)[i]));
    const unit = phone.height / 768;
    const radius = o.size * unit;
    const count = Math.min(MAX_ORBS, Math.round(o.count));

    if (wait <= 0) {
      // Each starts out resting over a finding of its own.
      if (rollers.length > count) rollers = rollers.slice(0, count);
      if (rollers.length < count) {
        // Each rolls in from beyond an edge of its own, one after another.
        // Flocking, they come on together from beyond the top left corner (the leader first, its tail behind it).
        while (rollers.length < count) rollers.push({ ...(o.flock ? (rollers.length ? { x: rollers[0].x, y: rollers[0].y } : { x: -radius * 1.6, y: -radius * 1.6 }) : offAt(edgeFor(rollers.length), radius)), turn: new THREE.Quaternion(), trip: null, rest: 0.1 + rollers.length * 0.3, look: 0, since: 0, from: Math.random(), turns: 1.4, away: true });
        // Back and forth: it starts out resting on the first point.
        if (o.between && rollers[0]?.away) {
          Object.assign(rollers[0], betweenSpot(0), { away: false, rest: o.rest });
          betweenAt = 0;
        }
        // Without motion, simply there.
        if (still) for (const [i, roller] of rollers.entries()) if (roller.away) Object.assign(roller, nextSpot(i, rollers, spots(), radius, o.apart, inSight(radius), clear(radius), true, false) ?? { x: width * 0.75, y: height / 2 }, { away: false, rest: Infinity });

      }
      if (o.moving && !still) {
        let found: Spot[] | null = null;
        // Composing a resting state: the leader held right where it is set (the others glide to theirs, below); after, it goes on from there.
        const composing = o.flock && o.poses ? getEditing() : -1;
        if (composing >= 0 && rollers[0]) {
          const lead = rollers[0];
          const at = poseSpot(composing, 0);
          const k = 1 - Math.exp(-dt * 10);
          Object.assign(lead, { trip: null, away: false, x: lead.x + (at.x - lead.x) * k, y: lead.y + (at.y - lead.y) * k, rest: Math.max(lead.rest, o.rest) });
          [poseOn, poseTurn] = [composing, composing + 1];
        }
        // Flocking, the leader keeps a little more room about it than itself (its tail may trail off an edge for a moment).
        const reach = o.flock ? radius * 1.2 : radius;
        rollers.forEach((roller, i) => {
          // Flocking, the others only follow (below).
          if (o.flock && i > 0) return;
          // Held for good by the phone (following it) but no longer following: back to resting for a while.
          if (!o.follow && roller.rest === Infinity && !still) roller.rest = o.rest;
          const resting = rollOn(roller, dt);
          // Blue while it rests on something, and back to black and white a little before it goes on.
          const stay = resting && roller.rest > 0.4 && !roller.leaving && !(o.follow && mode === "idle");
          roller.blue = Math.min(1, Math.max(0, (roller.blue ?? 0) + (stay ? dt / 0.45 : -dt / 0.35)));
          if (!resting) return;
          // Off the page, it waits for the research to finish sliding to somewhere new before it comes back on.
          if (roller.away && !roller.trip && pan.t < 0.85) return;
          // One by one: it waits until the one before it is well on its way.
          if (roller.after) {
            const lead = roller.after;
            roller.held = (roller.held ?? 0) + dt;
            const gone = !lead.waiting && (!lead.trip || lead.trip.t / lead.trip.seconds >= o.stagger);
            if (!gone && roller.held < 5) return;
            roller.after = undefined;
          }
          roller.rest -= dt;
          roller.since += dt;
          // At rest it turns to an outline, and back to glass before it goes on.
          const outline = r.show && roller.rest > LEAVE;
          roller.look = Math.min(1, Math.max(0, roller.look + (outline ? dt / TURN : -dt / LEAVE)));
          if (roller.rest > 0 || roller.look > 0) return;
          // Answered, or waiting for the next question while at home under the phone: off home.
          if (o.follow && (mode === "done" || (o.home === "Phone" && mode === "idle"))) {
            // Answered: off the page by an edge of its own, until the next question, keeping out of the others' way.
            const ways = [0, 1, 2].map((k) => offAt(EDGES[(i + edgeTurn + k) % 3], reach, roller));
            const off = ways.find((s) => wayClear(i, crowd(), roller, s, reach)) ?? ways[0];
            setOff(roller, off, radius, o.speed * unit * 2.4, false, [], dials.filament.values.show && dials.filament.values.faceOn && dials.filament.values.askew);
            [roller.rest, roller.away, roller.leaving, roller.waiting] = [Infinity, true, false, false];
            return;
          }
          // Coming on from off the page (the first time, flocking): noted before it is no longer away.
          const enteringNow = !!roller.away;
          roller.away = false;
          found ??= spots();
          // One left somewhere it should not be, by a change of window, goes wherever it can.
          const lost = !inSight(reach)(roller);
          // Leaving home under the phone, the others are all still there beside it: no keeping clear of their ways yet.
          // Kept to a side of its own: alternately left and right of the phone's middle.
          const onSide = (s: Spot) => !o.sides || (i % 2 === 0 ? s.x < phone.x : s.x > phone.x);
          const sight = inSight(reach);
          const facing = o.flock && rollers.length > 1 ? (() => {
            // Coming on (from the top left), it sets off a little above the straight way in, so it arcs in and down onto its place.
            if (enteringNow) return null;
            const [dx, dy] = [roller.x - rollers[1].x, roller.y - rollers[1].y];
            const d = Math.hypot(dx, dy);
            return d > 1 ? { x: dx / d, y: dy / d } : null;
          })() : null;
          // Flocking, somewhere ahead of the way it faces (or not far off it): a gentle turn, never a hairpin back into its tail. Anywhere, only if nothing ahead will do.
          const ahead = (s: Spot) => !facing || (s.x - roller.x) * facing.x + (s.y - roller.y) * facing.y > -0.2 * Math.hypot(s.x - roller.x, s.y - roller.y);
          const posing = o.flock && o.poses && i === 0 && !o.between;
          const shuttling = o.between && i === 0;
          if (posing) [poseOn, poseTurn] = [poseTurn % 3, poseTurn + 1];
          if (shuttling) betweenAt = 1 - betweenAt;
          let to = shuttling ? betweenSpot(betweenAt) : posing ? poseSpot(poseOn, 0) : o.flock && o.restPoints && i === 0 ? restPoint(sight) : nextSpot(i, crowd(), found.filter((s) => onSide(s) && ahead(s)), reach, o.apart, (s: Spot) => sight(s) && onSide(s) && ahead(s), clear(reach), lost, !(lost && o.home === "Phone"));
          if (!to && facing) to = nextSpot(i, crowd(), found.filter(onSide), reach, o.apart, (s: Spot) => sight(s) && onSide(s), clear(reach), lost, !(lost && o.home === "Phone"));
          // Out from under the phone with nowhere quite free: somewhere a little closer to the others will do.
          if (!to && lost && o.home === "Phone") to = nextSpot(i, crowd(), found, reach, Math.min(o.apart, 2.1), inSight(reach), clear(reach), true, false);
          // Kept to a side with nothing of the research on it (the left, by the words): somewhere open on that side, clear of the words, the phone and the others.
          if (!to && o.sides) {
            const room = roomHeight();
            const [lo, hi] = i % 2 === 0 ? [radius * 1.3, phone.x - phone.width / 2 - radius * 0.6] : [phone.x + phone.width / 2 + radius * 0.6, size.width - radius * 1.3];
            for (let attempt = 0; attempt < 40 && !to && hi > lo; attempt++) {
              const s = { x: lo + Math.random() * (hi - lo), y: room * 0.16 + Math.random() * room * 0.72 };
              const apart = rollers.every((other, k) => k === i || Math.hypot(other.x - s.x, other.y - s.y) > radius * o.apart);
              if (sight(s) && apart && Math.hypot(s.x - roller.x, s.y - roller.y) > radius * 1.5) to = s;
            }
          }
          if (!to) {
            roller.rest = 0.3;
            return;
          }
          // Following the phone, it gets there in good time for the step, and stays until the next.
          // At one even pace, roaming about a wide stretch of the page on the way, for as long as there is.
          const pace = o.speed * unit;
          // Flocking, always a swoop, setting off the way it faces (away from its tail); else roaming about a wide stretch on the way.
          const comingOn = o.flock && enteringNow ? (() => {
            const [dx, dy] = [to.x - roller.x, to.y - roller.y];
            const d = Math.hypot(dx, dy) || 1;
            const turn = -0.75;
            return { x: (dx / d) * Math.cos(turn) - (dy / d) * Math.sin(turn), y: (dx / d) * Math.sin(turn) + (dy / d) * Math.cos(turn) };
          })() : null;
          // Bowing up on the way to a point that asks for it: setting off turned from the straight way toward the top of the page, so the path arcs over.
          const bowUp = o.flock && o.restPoints && !comingOn && REST_BOW[restingOn] === "up" ? (() => {
            const [dx, dy] = [to.x - roller.x, to.y - roller.y];
            const d = Math.hypot(dx, dy) || 1;
            const turned = [0.9, -0.9].map((turn) => ({ x: (dx / d) * Math.cos(turn) - (dy / d) * Math.sin(turn), y: (dx / d) * Math.sin(turn) + (dy / d) * Math.cos(turn) }));
            return turned[0].y < turned[1].y ? turned[0] : turned[1];
          })() : null;
          // Facing away from where it is going (as after coming in to rest), it would swing out past the edge and back, as if bouncing off it: it sets off instead turned from the straight way toward the side it faces, a bow round, never back.
          const leaving = facing && !comingOn && !bowUp ? (() => {
            const [dx, dy] = [to.x - roller.x, to.y - roller.y];
            const d = Math.hypot(dx, dy) || 1;
            const [cx, cy] = [dx / d, dy / d];
            if (cx * facing.x + cy * facing.y > 0.2) return facing;
            const turned = [0.9, -0.9].map((turn) => ({ x: cx * Math.cos(turn) - cy * Math.sin(turn), y: cx * Math.sin(turn) + cy * Math.cos(turn) }));
            return turned[0].x * facing.x + turned[0].y * facing.y > turned[1].x * facing.x + turned[1].y * facing.y ? turned[0] : turned[1];
          })() : facing;
          // Posing (three of them): a run of arcs through the smallest's place, then the middle one's, then on to its own, so the tail,
          // following its very way, comes to rest each in its own place as it lands. Otherwise one swoop.
          const posed = posing && rollers.length === 3;
          let via: Spot[];
          // Posing: how far the leader's way sets off turned from straight there (radians, signed), for the others to bow alike.
          let leaveAngle: number | null = null;
          if (posed) {
            // One wide sweep to its own place: setting off turned from the straight way toward the middle of the page (so the bow
            // is wide but stays mostly in sight), on round, and in.
            const [dx, dy] = [to.x - roller.x, to.y - roller.y];
            const d = Math.hypot(dx, dy) || 1;
            const turned = [0.7, -0.7].map((t) => ({ x: (dx / d) * Math.cos(t) - (dy / d) * Math.sin(t), y: (dx / d) * Math.sin(t) + (dy / d) * Math.cos(t) }));
            const [mx, my] = [size.width / 2 - (roller.x + to.x) / 2, roomHeight() / 2 - (roller.y + to.y) / 2];
            const pick = turned[0].x * mx + turned[0].y * my >= turned[1].x * mx + turned[1].y * my ? 0 : 1;
            const toward = comingOn ?? turned[pick];
            // A symmetric arc, its pulls in proportion to the way (never further out than that): leaving turned one way, coming in
            // turned the mirrored way, so it bows round once and evenly.
            const [ux, uy] = [dx / d, dy / d];
            const leave = Math.atan2(ux * toward.y - uy * toward.x, ux * toward.x + uy * toward.y);
            leaveAngle = leave;
            const back = { x: ux * Math.cos(-leave) - uy * Math.sin(-leave), y: ux * Math.sin(-leave) + uy * Math.cos(-leave) };
            const b = { x: roller.x + toward.x * d * 0.45, y: roller.y + toward.y * d * 0.45 };
            const c = { x: to.x - back.x * d * 0.45, y: to.y - back.y * d * 0.45 };
            via = Array.from({ length: 11 }, (_, k) => {
              const w = (k + 1) / 12;
              const q = 1 - w;
              return { x: q * q * q * roller.x + 3 * q * q * w * b.x + 3 * q * w * w * c.x + w * w * w * to.x, y: q * q * q * roller.y + 3 * q * q * w * b.y + 3 * q * w * w * c.y + w * w * w * to.y };
            });
          } else via = shuttling ? bowed(roller, to, o.bow) : o.flock ? swoop(roller, to, reach, comingOn ?? bowUp ?? leaving) : lost ? [] : roam(i, roller, to, reach, pace * o.roam);
          setOff(roller, to, radius, lost ? pace * 1.6 : pace, o.lock, via, dials.filament.values.show && dials.filament.values.faceOn && dials.filament.values.askew);
          if (posed && roller.trip) {
            // Each of the others: the same even arc as the leader's, on its own way from where it is to its place, bowing the same way
            // round, so they flow together without ever doubling back.
            const bowAngle = typeof leaveAngle === "number" ? leaveAngle : 0.7;
            tail.trip = roller.trip;
            tail.curves = [0, 1, 2].map((k) => {
              if (k === 0) return null;
              const a = { x: rollers[k].x, y: rollers[k].y };
              const e = poseSpot(poseOn, k);
              const [ex, ey] = [e.x - a.x, e.y - a.y];
              const far = Math.hypot(ex, ey);
              if (far < 1) return { a, b: a, c: e, d: e };
              const [vx, vy] = [ex / far, ey / far];
              const rot = (t: number) => ({ x: vx * Math.cos(t) - vy * Math.sin(t), y: vx * Math.sin(t) + vy * Math.cos(t) });
              const [out, into] = [rot(bowAngle), rot(-bowAngle)];
              return { a, b: { x: a.x + out.x * far * 0.45, y: a.y + out.y * far * 0.45 }, c: { x: e.x - into.x * far * 0.45, y: e.y - into.y * far * 0.45 }, d: e };
            });
          }
          Object.assign(roller, { leaving: false, waiting: false, since: 0, from: Math.random(), turns: 1.1 + Math.random() * 0.9 });
          roller.rest = o.follow ? Infinity : o.rest * (0.7 + Math.random() * 0.7);
        });
        // Flocking: the largest always leads, and the others are its tail: each held a set way behind the one ahead of it, as on a rope, and swung round, smoothly, to lie behind it as it turns.
        if (o.flock && rollers.length > 1) {
          const lead = rollers[0];
          const gap = radius * 0.16;
          const pace = o.speed * unit;
          for (let i = 1; i < rollers.length; i++) {
            const r = rollers[i];
            const ri = radius * flockScale(i);
            const ahead = rollers[i - 1];
            const aheadR = radius * flockScale(i - 1);
            const length = aheadR + ri + gap;
            // How the one ahead is going (from where it was last frame).
            const was = flock.was.get(ahead) ?? { x: ahead.x, y: ahead.y };
            const [vx, vy] = [(ahead.x - was.x) / Math.max(dt, 1e-4), (ahead.y - was.y) / Math.max(dt, 1e-4)];
            const speed = Math.hypot(vx, vy);
            // Which way it lies from the one ahead, turned toward straight behind that one's way, the more the faster it goes.
            let [ux, uy] = [r.x - ahead.x, r.y - ahead.y];
            const d = Math.hypot(ux, uy);
            // Right on top of it (as they start): out to one side.
            [ux, uy] = d > 0.5 ? [ux / d, uy / d] : [Math.cos(i * 2.4), Math.sin(i * 2.4)];
            if (speed > 1) {
              const [bx, by] = [-vx / speed, -vy / speed];
              let turn = Math.atan2(ux * by - uy * bx, ux * bx + uy * by);
              turn *= 1 - Math.exp(-dt * 3.2 * Math.min(1, speed / pace));
              [ux, uy] = [ux * Math.cos(turn) - uy * Math.sin(turn), ux * Math.sin(turn) + uy * Math.cos(turn)];
            }
            // Free to trail off past the edge of the window, as the leader may.
            const target = { x: ahead.x + ux * length, y: ahead.y + uy * length };
            const [ox, oy] = [r.x, r.y];
            // Posing: on its way, right on the leader's way, as far behind as puts it in its own place as the leader lands (easing
            // from where it was behind to there); at rest, or while composing, held in its place.
            let exact = false;
            if (o.poses && poseOn >= 0 && !lead.away) {
              if (lead.trip && tail.trip === lead.trip && tail.curves[i]) {
                // Along its own curve, from a beat after the leader sets off to as it lands, easing out and in.
                const trip = lead.trip;
                const u = Math.min(1, trip.t / Math.max(0.01, trip.seconds));
                const v = Math.min(1, Math.max(0, (u - TRAIL_DELAY[i]) / (1 - TRAIL_DELAY[i])));
                const w = v * v * (3 - 2 * v);
                const q = 1 - w;
                const p = tail.curves[i]!;
                Object.assign(target, { x: q * q * q * p.a.x + 3 * q * q * w * p.b.x + 3 * q * w * w * p.c.x + w * w * w * p.d.x, y: q * q * q * p.a.y + 3 * q * q * w * p.b.y + 3 * q * w * w * p.c.y + w * w * w * p.d.y });
                exact = true;
              } else if (!lead.trip) {
                // At rest: right in its place (eased there only while composing, as its place is dragged about).
                Object.assign(target, poseSpot(poseOn, i));
                exact = getEditing() < 0;
              }
            }
            // Eased there, and never faster than a little over the leader's full pace: a tail, not a whip (on the leader's way, simply there).
            const k = exact ? 1 : 1 - Math.exp(-dt * (o.poses && !lead.trip ? 4 : 10));
            let [stepX, stepY] = [(target.x - r.x) * k, (target.y - r.y) * k];
            const most = pace * 1.6 * dt;
            const stepLength = Math.hypot(stepX, stepY);
            if (!exact && stepLength > most) [stepX, stepY] = [(stepX / stepLength) * most, (stepY / stepLength) * most];
            r.x += stepX;
            r.y += stepY;
            // Kept off the leader gently, should the tail fold round on it (the smallest): eased apart, never knocked.
            for (let j = 0; j < i - 1 && !exact; j++) {
              const other = rollers[j];
              const [dx, dy] = [r.x - other.x, r.y - other.y];
              const apart = Math.hypot(dx, dy) || 1;
              const clearOf = ri + radius * flockScale(j) + gap * 0.5;
              if (apart < clearOf) {
                const push = Math.min((clearOf - apart) * (1 - Math.exp(-dt * 6)), pace * 0.5 * dt);
                [r.x, r.y] = [r.x + (dx / apart) * push, r.y + (dy / apart) * push];
              }
            }
            // Rolled as far as it went, as a ball of its size.
            const [mx, my] = [r.x - ox, r.y - oy];
            const moved = Math.hypot(mx, my);
            if (moved > 1e-4) r.turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-my, mx, 0).normalize(), moved / ri).multiply(r.turn).normalize();
            r.moving = Math.min(1, moved / Math.max(1e-4, dt) / Math.max(1, o.speed * unit * 0.25));
            // At rest when the leader is: its look and its blue with the leader's.
            Object.assign(r, { look: lead.look, since: lead.since, blue: lead.blue, away: lead.away, rest: lead.rest });
          }
          for (const r of rollers) flock.was.set(r, { x: r.x, y: r.y });
        }
      }
    }

    if (pan.t < 1) {
      pan.t = Math.min(1, pan.t + dt / PAN_SECONDS);
      const e = pan.t * pan.t * (3 - 2 * pan.t);
      const [dx, dy] = [pan.from.x + (pan.to.x - pan.from.x) * e - pan.x, pan.from.y + (pan.to.y - pan.from.y) * e - pan.y];
      [pan.x, pan.y] = [pan.x + dx, pan.y + dy];
      // Held by the phone while the research slides under them, they turn with it, as balls on a moving table.
      const moved = Math.hypot(dx, dy);
      if (moved > 1e-4) {
        const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-dy, dx, 0).normalize(), moved / radius);
        for (const roller of rollers) if (!roller.trip && !roller.away) roller.turn = turn.clone().multiply(roller.turn).normalize();
      }
      if (pan.t >= 1) wrap();
    }
    // The hero orb: one great orb where the phone was, rolling on the spot while the world slides under it, as on a treadmill.
    const h = dials.heroOrb.values;
    if (h.show && !still) {
      const heroRadius = h.size * unit;
      let a = THREE.MathUtils.degToRad(h.direction);
      let step = h.speed * unit * dt;
      if (h.motion === "Snap") {
        // A stretch at a time: rolled quickly, a little past and back, then held; each move, if wanted, a new way.
        if (heroSnap.mode !== "Snap") Object.assign(heroSnap, { clock: 0, along: 0, move: -1, angle: a });
        heroSnap.clock += dt;
        const move = Math.max(0.05, h.snapTime);
        const period = move + Math.max(0, h.snapHold);
        const n = Math.floor(heroSnap.clock / period);
        if (n !== heroSnap.move) {
          heroSnap.move = n;
          heroSnap.along = 0;
          heroSnap.distance = h.snapTurns * 2 * Math.PI * heroRadius;
          // Somewhere between a quarter turn and three quarters from the last way: never the same, never straight back.
          if (h.snapVary) heroSnap.angle += (Math.random() < 0.5 ? -1 : 1) * (Math.PI / 4 + Math.random() * Math.PI / 2);
          else heroSnap.angle = a;
          // Seeking: aim the move so that a piece of research comes to rest right under the middle of the orb, about as far as a spin would go anyway.
          if (h.seek) {
            const { w, h: sh } = sheetSize();
            const want = heroSnap.distance;
            const centre = { x: phone.x, y: phone.y };
            const options: { x: number; y: number }[] = [];
            for (const spot of spots()) {
              // Where it is on the page now, with the world as far as it has slid; and every place the repeating sheet has it.
              const bx = spot.x - heroShift.x - centre.x;
              const by = spot.y - heroShift.y - centre.y;
              for (let i = -3; i <= 3; i++) {
                for (let j = -4; j <= 4; j++) {
                  const dx = bx + i * w;
                  const dy = by - i * SHIFT * sh + j * sh;
                  const far = Math.hypot(dx, dy);
                  if (far > want * 0.6 && far < want * 1.4) options.push({ x: dx, y: dy });
                }
              }
            }
            if (options.length) {
              const pick = options[Math.floor(Math.random() * options.length)];
              heroSnap.angle = Math.atan2(pick.y, pick.x);
              heroSnap.distance = Math.hypot(pick.x, pick.y);
            }
          }
        }
        a = heroSnap.angle;
        // Seconds since it landed on this spot (less than nothing while it spins).
        heroSnap.hold = heroSnap.clock - n * period - move;
        const raw = Math.min(1, (heroSnap.clock - n * period) / move);
        heroSnap.u = raw;
        // A short, steep run-up from rest (over snapRamp of the move), then the quick move, a little past and back.
        const ramp = Math.max(0.001, h.snapRamp);
        const u = (raw < ramp ? (raw * raw) / (2 * ramp) : raw - ramp / 2) / (1 - ramp / 2);
        const back = h.snapOvershoot;
        const eased = 1 + (back + 1) * (u - 1) ** 3 + back * (u - 1) ** 2;
        // A share of a full turn: rolled a whole circumference is one revolution.
        const along = eased * heroSnap.distance;
        step = along - heroSnap.along;
        heroSnap.along = along;
      }
      heroSnap.mode = h.motion;
      const [dx, dy] = [Math.cos(a), Math.sin(a)];
      heroShift.x += dx * step;
      heroShift.y += dy * step;
      if (step !== 0) heroTurn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-dy, dx, 0), step / heroRadius).multiply(heroTurn).normalize();
    }
    scene.setPan(pan.x + (h.show ? heroShift.x : 0), pan.y + (h.show ? heroShift.y : 0));
    topScene?.setPan(pan.x + (h.show ? heroShift.x : 0), pan.y + (h.show ? heroShift.y : 0));
    // The thinking trace: once its orb has set off and landed, the pulse, the line and the tag; gone again as it sets off.
    const tracing = o.traces && !h.show;
    if (trace.roller) {
      const r = trace.roller;
      if (r.trip) trace.setOff = true;
      const landed = trace.setOff && !r.trip && !r.away && !trace.ending;
      // It pulses only once its rings have closed back into one.
      const closed = (r.spread ?? 0) < 0.04;
      if (landed && (trace.t > 0 || closed)) {
        // Which way the tag goes: away from the phone, up or down, else toward it; the first where the tag is all on screen and clear of the phone.
        if (trace.t === 0) {
          const rr = radius * (o.shrinkHome ? 1 : 1);
          const tagW = trace.label.length * 7 + 18 + 26;
          const room = { w: width, h: Math.min(height, window.innerHeight) };
          const away = r.x < phone.x ? Math.PI : 0;
          const toward = away === 0 ? Math.PI : 0;
          const tilt = (base: number, up: boolean) => base + (base === 0 ? (up ? -0.5 : 0.5) : up ? 0.5 : -0.5);
          const ways = [tilt(away, r.y > room.h * 0.3), tilt(away, r.y <= room.h * 0.3), tilt(toward, r.y > room.h * 0.3), tilt(toward, r.y <= room.h * 0.3)];
          const fits = (dir: number) => {
            const ux = Math.cos(dir), uy = Math.sin(dir);
            const ex = r.x + ux * (rr + Math.max(18, rr * 0.35)), ey = r.y + uy * (rr + Math.max(18, rr * 0.35));
            const x0 = ux < 0 ? ex - 26 - tagW : ex, x1 = ux < 0 ? ex : ex + 26 + tagW;
            const onScreen = x0 > 16 && x1 < room.w - 16 && ey > 60 && ey < room.h - 24;
            const overPhone = x1 > phone.x - phone.width / 2 && x0 < phone.x + phone.width / 2 && ey > phone.y - phone.height / 2 && ey < phone.y + phone.height / 2;
            return onScreen && !overPhone;
          };
          trace.dir = ways.find(fits) ?? ways.find((dir) => { const ux = Math.cos(dir); return ux < 0 ? r.x - rr - 200 > 16 : r.x + rr + 200 < room.w - 16; }) ?? ways[0];
        }
        trace.t += dt;
        trace.fade = Math.min(1, trace.fade + dt / 0.2);
      } else {
        trace.fade = Math.max(0, trace.fade - dt / 0.25);
        if (trace.fade === 0) trace.t = 0;
      }
    }
    let traced: { x: number; y: number; radius: number } | null = null;
    // Landed: the leader has just come to rest.
    // The pulse fires as it touches down (Roll › landPulseLead seconds before it stops: it is all but there by then, easing in), once a way.
    if (rollers[0]) {
      const trip = rollers[0].trip;
      if (trip && landing.fired !== trip && trip.seconds - trip.t <= o.landPulseLead) [landing.at, landing.fired] = [now / 1000, trip];
    }
    const list: Placed[] = rollers.map((roller, index) => {
      // Its dial searches round, slowing, and stops on what it has found.
      const u = Math.min(1, roller.since / Math.max(0.6, o.rest * 0.5));
      const seek = roller.from + roller.turns * (1 - (1 - u) ** 3);
      const found = u >= 1 ? Math.min(1, (roller.since - Math.max(0.6, o.rest * 0.5)) / 0.35) : 0;
      flat.setFromMatrix4(spin.makeRotationFromQuaternion(roller.turn.clone().normalize()));

      // Resting on the page, behind the phone.
      // Growing a little as it comes out from under the phone, and shrinking a little going back: by how far it is out.
      let scale = flockScale(index);
      // A slight pulse on landing: one smooth swell and back; running from the largest to the smallest, each a moment after the one before.
      if (o.landPulse > 0) {
        const t = now / 1000 - landing.at - index * o.landPulseStagger;
        // One smooth swell and back, no springing past.
        if (t > 0 && t < o.landPulseTime) scale *= 1 + o.landPulse * Math.sin((Math.PI * t) / o.landPulseTime) ** 2;
      }
      if (o.shrinkHome) {
        const qx = Math.abs(roller.x - phone.x) - phone.width / 2;
        const qy = Math.abs(roller.y - phone.y) - phone.height / 2;
        const sd = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
        // Subtle: from four fifths of its size, under the phone, to all of it, out.
        scale *= 0.8 + 0.2 * smoothstep(-radius * 0.9, radius * 0.9, sd);
      }
      // At rest, the gradient under it slides so its band crosses the orb where wanted (eased in as it lands, out as it sets off).
      let band: [number, number] = [0, 0];
      if (o.centerBand) {
        roller.band = (roller.band ?? 0) + ((o.bandAlways || (!roller.trip && !roller.away) ? 1 : 0) - (roller.band ?? 0)) * Math.min(1, dt * 3);
        const env = dials.backdrop.values;
        const a = (env.angle * Math.PI) / 180;
        const L = Math.max(40, env.gradientScale * unit);
        const [cx, cy] = [roller.x - width / 2, roller.y - height / 2];
        const phase = (Math.sin(a) * cx + Math.cos(a) * cy) / L + (now / 1000) * env.drift;
        const want = -(o.bandAt * radius * scale) / L;
        let slide = want - phase;
        slide -= Math.round(slide);
        const d = slide * L * roller.band;
        band = [Math.sin(a) * d, Math.cos(a) * d];
      }
      // The largest, at rest, clears to the field itself in its middle (Roll › clearAtRest): in as it settles, out as it sets off.
      const clears = o.clearAtRest && index === 0 && !roller.trip && !roller.away && (rollers.length === 1 || o.flock);
      roller.clear = Math.min(1, Math.max(0, (roller.clear ?? 0) + (clears ? dt / 0.6 : -dt / 0.25)));
      // Its rings of dots fan apart while it rolls, and close back into one as it comes to rest.
      roller.spread = (roller.spread ?? 0) + ((roller.trip || (roller.moving ?? 0) > 0.35 ? 1 : 0) - (roller.spread ?? 0)) * Math.min(1, dt * 5);
      const mine = tracing && roller === trace.roller && trace.t > 0;
      if (mine) traced = { x: roller.x, y: roller.y, radius: radius * scale };
      // Resting on the page: a smaller one sits lower.
      return { x: roller.x, y: roller.y, z: o.flock ? -PAGE_DEPTH * unit + radius * scale : (-PAGE_DEPTH + o.size) * unit, radius: radius * scale, arcs: 0, spin: [...flat.elements], look: roller.look, seek, found, blue: 0, spread: roller.spread, band, pulse: mine ? trace.t / TRACE.pulse : 0, pulseDir: trace.dir, clear: roller.clear, tone: o.flock && index > 0 ? ([dials.glass.values.flockSaturation, dials.glass.values.flockBrightness] as [number, number]) : undefined };
    }).filter((orb) => orb.radius > 0.5);
    const heroRadius = h.size * unit;
    const drawList: Placed[] = h.show
      ? [{ x: phone.x, y: phone.y, z: -PAGE_DEPTH * unit + heroRadius, radius: heroRadius, spread: heroSnap.hold < 0 ? 1 : 0, arcs: 0, spin: [...flat.setFromMatrix4(spin.makeRotationFromQuaternion(heroTurn)).elements], look: 0, seek: 0, found: 0, blue: 0 }]
      : list;
    // No phone at all: nothing of it drawn, and nothing in the way of the lamp.
    // No phone drawn under the orb hero, or on the blank page.
    const drawPhone: Phone = (h.show && !h.phone) || stage.dataset.hero === "blank" ? { ...phone, width: 0, height: 0, round: 0 } : phone;
    const f = dials.filament.values;
    const ring = ringArcs(now / 1000, f);
    const e = dials.backdrop.values;
    // The end dashes glide in toward one another and back out, easing at each end.
    const glide = f.crossTravel * (0.5 - 0.5 * Math.cos((now / 1000 / Math.max(0.5, f.crossCycle)) * Math.PI * 2));
    // The middle circle snaps out, holds, snaps in, holds: each snap quick, overshooting a little and settling.
    const half = Math.max(0.1, f.hexCycle / 2);
    const time = now / 1000;
    const inHalf = time % half;
    const outward = Math.floor(time / half) % 2 === 0;
    const snap = Math.min(1, inHalf / Math.max(0.05, f.hexSnap));
    // A little past, and back: a gentle overshoot.
    const back = 0.7;
    const eased = 1 + (back + 1) * (snap - 1) ** 3 + back * (snap - 1) ** 2;
    const breath = outward ? -1 + 2 * eased : 1 - 2 * eased;
    // Never so large that the six have no room left around it.
    const room = f.size - f.size * f.hexGap - 2 * (f.hexGlass ? f.hexTube : 0.0055 * f.weight);
    const hexCenter = Math.min(room * 0.8, f.size * Math.max(0.05, f.hexCenter + f.hexBreath * breath));
    // Landed, a facing pair of dashes (both ends of one axis, pointing across at one another) snaps in to point at what is under the middle, quickly, a little past and back; holds; and snaps back out before it spins on. Only then: no timers. The dots come out of those two, once, as they arrive.
    const dashIn = [0, 0, 0, 0];
    let dotPhase = -1;
    if (h.show && h.point && h.motion === "Snap") {
      dotPhase = 1;
      if (heroSnap.hold >= 0) {
        const hf = Math.max(0.5, h.snapHold);
        const snapIn = Math.min(1, Math.max(0, (heroSnap.hold - 0.12) / 0.28));
        const back = 1.2;
        const arrive = snapIn <= 0 ? 0 : 1 + (back + 1) * (snapIn - 1) ** 3 + back * (snapIn - 1) ** 2;
        const leave = Math.min(1, Math.max(0, (heroSnap.hold - (hf - 0.42)) / 0.28));
        const k = arrive * (1 - leave * leave * leave);
        // The facing pair on the axis that lies most across the reader's view, so both can be seen closing in from opposite sides.
        const m = new THREE.Matrix4().makeRotationFromQuaternion(heroTurn);
        const ex = new THREE.Vector3(1, 0, 0).applyMatrix4(m);
        const ey = new THREE.Vector3(0, 1, 0).applyMatrix4(m);
        const onX = Math.hypot(ex.x, ex.y) >= Math.hypot(ey.x, ey.y);
        const travel = h.pointTravel * k;
        if (onX) dashIn[0] = dashIn[1] = travel;
        else dashIn[2] = dashIn[3] = travel;
        // Once they have arrived, the dots, once.
        dotPhase = Math.min(1, Math.max(0, (heroSnap.hold - 0.45) / Math.max(0.4, f.dotCycle)));
      }
    }
    // While it spins, two arcs run from one dash to the next (the second straight across from the first): the head races ahead, the tail catches up, and they slip into the next dashes as it lands. A quadrant on each spin.
    let arcFrom = 0;
    let arcTo = 0;
    if (h.show && f.arcs && h.motion === "Snap" && heroSnap.hold < 0) {
      const q = (((heroSnap.move % 4) + 4) % 4) * (Math.PI / 2);
      const head = 1 - (1 - Math.min(1, heroSnap.u / 0.55)) ** 3;
      const tail = smoothstep(0.35, 0.95, heroSnap.u);
      arcFrom = q + (Math.PI / 2) * tail;
      arcTo = q + (Math.PI / 2) * head;
    }
    // Hero viz: the dash ring and callouts round the hero orb, timed to its landings.
    overlay?.update({ show: h.show && h.viz && h.motion === "Snap", cx: phone.x, cy: phone.y, r: heroRadius, hold: heroSnap.hold, holdFor: Math.max(0.5, h.snapHold), landing: heroSnap.move, width, height });
    // At each pause, patches of the Figma dial either side of the orb, reading to a result.
    const shownTrace = traced as { x: number; y: number; radius: number } | null;
    traceOverlay?.update({ show: tracing && !!shownTrace, cx: shownTrace?.x ?? 0, cy: shownTrace?.y ?? 0, r: shownTrace?.radius ?? 0, t: trace.t, fade: trace.fade, dir: trace.dir, ring: dials.filament.values.ringRadius, label: trace.label });
    patchOverlay?.update({ show: h.show && h.patches && h.motion === "Snap", cx: phone.x, cy: phone.y, r: heroRadius, hold: heroSnap.hold, holdFor: Math.max(0.5, h.snapHold), landing: heroSnap.move, width, height });
    // The Figma dial: where its timeline is, and its labels centred on the orb, in step.
    const dialOn = f.show && f.style === "Dial";
    const dial = dialAt(now / 1000);
    if (labels) {
      const showLabels = dialOn && h.show;
      labels.style.visibility = showLabels ? "" : "hidden";
      if (showLabels) {
        // Figma pixels to page pixels: the dial's outer hairline (380) is the filament's ring.
        const k = (f.size * (h.show ? heroRadius : radius)) / 380;
        labels.style.transform = `translate(${phone.x}px, ${phone.y}px)`;
        labels.style.setProperty("--k", String(k));
        [...labels.children].forEach((child, i) => {
          const l = dial.labels[i];
          if (!l) return;
          (child as HTMLElement).style.opacity = String(l.opacity * dial.dialOpacity);
          (child as HTMLElement).style.transform = `translate(-50%, -50%) scale(${l.scale * dial.dialScale})`;
        });
      }
    }
    const prism = e.kind === "Prism";
    const gradient = e.kind === "Gradient";
    const pick = (stripes: number, grad: number, pr: number) => (prism ? pr : gradient ? grad : stripes);
    // The backdrop itself, flat, in the bottom-left corner: the whole window in small, the orbs drawn in outline where they are, so it shows them moving across it.
    const previewOrb = h.show ? heroRadius : radius;
    const boxWidth = 260;
    const boxHeight = Math.round((boxWidth * roomHeight()) / width);
    scene.setPreview(dials.field.values.preview && document.documentElement.dataset.capture !== "1" ? [24 - width / 2, height / 2 - 24 - boxHeight, boxWidth, boxHeight] : [0, 0, 0, 0], [0, roomHeight() / 2 - height / 2]);
    const numbers = {
      uScale: Number(plane.style.zoom || 1) * arrived(), uVeil: Number(getComputedStyle(veil).opacity), uDay: t, uOpacity: (Number(getComputedStyle(plane).opacity) / Math.max(0.01, isDay() ? d.opacity : c.opacity)) * mixed(c.opacity, d.opacity), uEdges: c.edges, uReveal: dials.field.values.onlyInOrbs ? 1 : g.reveal, uHideField: dials.field.values.onlyInOrbs ? 1 : 0, uStacked: h.show && h.layout === "Centered" ? 1 : 0, uResearch: dials.field.values.research ? 1 : 0, uOrbsFull: stage.dataset.hero === "blank" ? 1 : 0, uPageInk: dials.field.values.pageResearch, uPageBlur: dials.field.values.pageBlur, uUnderGlow: h.show ? h.glow : 0, uPreviewSpan: width, uPreviewOrb: previewOrb, uGridOn: dials.field.values.grid ? 1 : 0, uGridOpacity: dials.field.values.gridOpacity, uGridSize: dials.field.values.gridSize, uGridWeight: dials.field.values.gridWeight, uUnit: unit, uPhoneRound: drawPhone.round, uWorldX: h.show ? heroShift.x : 0, uWorldY: h.show ? heroShift.y : 0,
      uStrength: mixed(a.strength, d.strength), uFalloff: a.falloff, uHaze: mixed(a.haze, d.haze), uSpill: mixed(a.spill, d.spill), uBounce: mixed(a.bounce, d.bounce), uShadow: mixed(a.shadow, d.shadow),
      uAmbient: mixed(g.ambient, d.ambient), uSolid: mixed(g.solid, d.solid), uReflect: mixed(g.reflection, d.reflection), uMagnify: g.magnify, uPaperGradient: dials.screen.values.background === "Dusk" ? 1 : 0, uPaperMidAt: dials.dusk.values.middleAt, uPaperFadeAt: dials.dusk.values.fadeAt, uPaperAngle: dials.dusk.values.angle, uIor: g.refraction, uOrbSat: g.saturation, uGloss: g.gloss, uGlossSize: g.glossSize, uGlossAngle: g.glossAngle, uGlossOut: g.glossOut, uGlossRim: g.glossRim, uDispersionEdge: e.dispersionEdge, uGlossSoft: g.glossSoft, uWobble: g.wobble, uWobbleScale: g.wobbleScale, uWobbleStretch: g.wobbleStretch, uGradPhase: e.gradientPhase, uGradInner: gradient ? e.gradientInner : 0, uWordsOn: g.bendWords && words.ready ? 1 : 0, uExport: exportMode, uInkOver: g.inkOver, uRimShade: g.rimShade, uEdgeHold: g.edgeHold, uWallEdge: g.wallEdge, uWallEdgeWidth: g.wallEdgeWidth, uWall: g.wall, uWallLine: g.wallLine, uWallDark: g.wallDark, uWallHaze: g.wallHaze, uSoftbox: g.softbox, uSoftboxSize: g.softboxSize, uTexture: g.texture, uTextureScale: g.textureScale, uOrbBright: g.brightness, uEdgeGlow: g.edgeGlow, uEdgeGlowWidth: g.edgeGlowWidth, uDispersion: g.dispersion, uInkAmount: g.ink,
      uHeight: l.height, uBow: l.bow, uReach: l.reach, uSoft: mixed(l.softness, d.softness), uGather: mixed(l.gather, d.gather), uFringe: mixed(l.fringe, d.fringe), uBand: mixed(l.band, d.band),
      uShowLine: 0, uWeight: r.weight, uReticle: r.size, uTime: now / 1000,
      uCubeOn: k.show ? 1 : 0, uCubeSize: k.size, uOrbFade: g.fade,
      uFilRing: f.ring ? 1 : 0, uFilGlass: f.glass ? 1 : 0, uFilTubes: f.tubes ? 1 : 0, uFilOn: f.show ? 1 : 0, uFilR: f.size, uFilWire: 0.0055 * f.weight, uFilTicks: f.hashMarks, uFilTickLen: f.hashLength, uFilPoles: f.poles ? 1 : 0, uFilBend: f.bend,
      uEnvKind: prism ? 3 : gradient ? 2 : e.kind === "Stripes" ? 1 : 0, uPrismStreaks: e.prismStreaks, uPrismSpacing: e.prismSpacing, uPrismSharp: e.prismSharpness, uIridescence: prism ? e.prismIridescence : gradient ? e.gradientIridescence : 0, uPrismGlowAmount: e.prismGlowAmount, uPrismRim: prism ? e.prismRim : gradient ? e.gradientRim : 0, uGradScale: e.gradientScale, uGradProfile: e.gradientProfile === "Strip" ? 3 : e.gradientProfile === "Horizon" ? 2 : e.gradientProfile === "Bands" ? 1 : 0, uHorizonSplit: e.horizonSplit, uStripCore: e.stripCore, uStripReach: e.stripReach, uStripLower: e.stripLower, uStripSoft: e.stripSoft, uStripSliver: e.stripSliver, uStripSliverAt: e.stripSliverAt, uStripSliverWidth: e.stripSliverWidth, uHorizonHold: e.horizonHold, uGradShoulder: e.gradientShoulder, uGradBlue: e.gradientBlue, uGradSoft: e.gradientSoftness, uGradBandAt: e.bandAt, uGradBandWidth: e.bandWidth, uGradBandGlow: e.bandGlow, uEnvRefract: pick(e.refract, e.gradientRefract, e.prismRefract), uEnvReflect: pick(e.reflect, e.gradientReflect, e.prismReflect), uEnvPeriod: e.period, uEnvSharp: e.sharpness, uEnvAngle: e.angle, uEnvDepth: e.depth, uEnvDispersion: pick(e.dispersion, e.gradientDispersion, e.prismDispersion), uEnvDrift: e.drift,
      uRingDots: f.ringDots, uRingRadius: f.ringRadius, uRingDot: f.ringDot, uRingTilt: f.ringTilt, uCircles: f.circles, uCircleRing: f.circleRing, uCircleSize: f.circleSize, uFilStyle: f.style === "Circle ring" ? 5 : f.style === "Dot rings" ? 4 : f.style === "Dial" ? 3 : f.style === "Axes" ? 2 : f.style === "Six circles" ? 1 : 0, uDialAlpha: dialOn ? dial.dialOpacity : 0, uDialScale: dial.dialScale, uDialHead: dial.head, uDialEmblem: dial.emblem, uDialRadiusA: dial.radiusOpacity, uDialRadiusAng: dial.radiusAngle, uDialCheckA: dial.checkOpacity, uDialCheckS: dial.checkScale, uDialMarkA: dial.markOpacity, uDialMarkRot: dial.markRotate, uDialMarkS: dial.markScale, uDialLogoA: dialOn ? dial.logoOpacity : 0, uDialLogoS: dial.logoScale, uDialWeight: f.dialWeight, uCrossStyle: f.cross === "End dashes" ? 1 : 0, uCrossFrom: f.crossFrom - glide, uCrossTo: Math.max(f.crossFrom + 0.01, f.crossTo) - glide, uDotsOn: f.dots ? 1 : 0, uDotPhase: dotPhase, uArcsOn: f.arcs ? 1 : 0, uArcFrom: arcFrom, uArcTo: arcTo, uDotCycle: f.dotCycle, uDotTravel: f.dotTravel, uAxisFrom: f.axisFrom, uAxisTo: Math.max(f.axisFrom + 0.01, f.axisTo), uHexCenter: hexCenter, uHexGap: f.size * f.hexGap, uHexGlass: f.hexGlass ? 1 : 0, uHexTube: f.hexTube, uHexBend: f.hexBend, uHexShine: f.hexShine, uHexEdge: f.hexEdge, uHexFrost: f.hexFrost, uHexShape: f.hexShape === "Disks" ? 1 : 0, uHexTurn: THREE.MathUtils.degToRad(f.hexSpin * (now / 1000)),
      uArcStart: ring.start, uArcLen: ring.length, uDashScale: ring.dash,
      uScreen: dials.screen.values.on ? 1 : 0, uScreenTint: dials.screen.values.tint, uScreenGlow: dials.screen.values.gradient ? 1 : 0,
    };
    const colors = {
      uLamp: [phone.x - width / 2 + a.x * unit, phone.y - height / 2 + a.y * unit, a.z * unit], uLampColor: tone(a.color, d.lamp),
      uPaper: tone(c.page, d.page), uPageInkColor: channels(dials.field.values.pageInkColor), uWallEdgeColor: channels(dials.glass.values.wallEdgeColor), uPaperTop: channels(dials.dusk.values.top), uPaperMid: channels(dials.dusk.values.middle), uPaperBottom: channels(dials.dusk.values.bottom), uPaperBelow: channels(dials.day.values.page), uPhone: tone(c.phone, d.phone), uCharts: tone(c.charts, d.charts), uAccent: tone(c.accent, d.accent), uBody: tone(g.body, d.body), uInk: channels(g.chartInk), uLine: channels(r.color), uCubeColor: channels(k.color), uScreenColor: channels(dials.screen.values.rolling), uRollColor: channels(dials.screen.values.rolling), uFilColor: channels(f.color), uDashIn: dashIn, uDialTrailA: dial.trailOpacity, uDialTrailS: dial.trailScale, uDialAccent: channels(f.dialAccent), uDialInk: channels(f.dialInk), uEnvLight: channels(e.light), uEnvDark: channels(e.dark), uPrismLow: channels(e.prismLow), uPrismHigh: channels(e.prismHigh), uPrismGlow: channels(e.prismGlow), uHorizonSkyFar: channels(e.horizonSkyFar), uStripDark: channels(e.stripDark), uStripNavy: channels(e.stripNavy), uStripBlue: channels(e.stripBlue), uStripSliverColor: channels(e.stripSliverColor), uHorizonGroundFar: channels(e.horizonGroundFar), uGradTop: channels(e.gradientTop), uGradBottom: channels(e.gradientBottom), uGradBand: channels(e.band),
    };
    // The page's research shows from part way across (the words on the left); on the blank page centred, everywhere. The orbs go quiet
    // over the left with it, except on the blank page, where they are in full everywhere (uOrbsFull).
    const blank = stage.dataset.hero === "blank";
    const fadeSpan: [number, number] = blank && stage.dataset.align !== "left" ? [-1, -0.99] : [c.fadeFrom, Math.max(c.fadeFrom + 0.01, c.fadeTo)];
    // On top: the orbs leave the page and go on a layer over everything, in front of the phone.
    const onTop = !h.show && o.onTop && !!topScene;
    // Scrolled out of view, the hero is not drawn at all (the page below it has its own orbs to draw).
    const heroInView = stage.getBoundingClientRect().bottom > 0 && stage.dataset.hero !== "orb";
    const petriOn = !!dials.petri.values.on;
    if (petriOn && !petri) {
      petri = createPetri(parts.canvas);
      if (printed) petri.setSheet(printed);
    }
    parts.canvas.style.visibility = petriOn ? "hidden" : "";
    petri?.show(petriOn);
    if (petriOn && petri && heroInView && rollers[0]) {
      const lead = rollers[0];
      const was = petriWas ?? { x: lead.x, y: lead.y };
      petri.draw({ x: lead.x, y: lead.y, radius, unit, strip: { ...dials.backdrop.values, chartInk: dials.glass.values.chartInk }, vx: (lead.x - was.x) / Math.max(dt, 1e-3), vy: (lead.y - was.y) / Math.max(dt, 1e-3), values: dials.petri.values }, dt);
      petriWas = { x: lead.x, y: lead.y };
    }
    // The words drawn again if they have moved or changed, and cut away under the orbs (the bent copy shows there).
    const bendWords = !!dials.glass.values.bendWords && heroInView && !petriOn && !onTop;
    if (bendWords && words.refresh(performance.now())) scene.setWords(words.canvas);
    words.hole(bendWords && words.ready ? drawList : [], bendWords);
    handles.update(!!o.between && heroInView && document.documentElement.dataset.capture !== "1");
    if (heroInView && !petriOn) {
      scene.draw(onTop ? [] : drawList, drawPhone, width, height, fadeSpan, numbers, colors);
      topScene?.draw(onTop ? drawList.map((orb) => ({ ...orb, z: Math.abs(orb.z) + orb.radius })) : [], drawPhone, width, height, fadeSpan, numbers, colors);
    }
    // The same orb, wherever else the page shows it: no research in it, no phone, the lamp above and to the right of it.
    for (const slot of orbSlots) {
      if (!slot.visible || !slot.orbs.length || !slot.width || !slot.height || !printed) continue;
      let slotScene = slotScenes.get(slot);
      if (!slotScene) {
        const made = createOrbScene(slot.canvas, true);
        if (!made) continue;
        made.setSheet(printed);
        slotScenes.set(slot, made);
        slotScene = made;
      }
      const away: Phone = { x: -1e5, y: -1e5, width: 0, height: 0, round: 0 };
      // The backdrop rolls on by whole repeats of its gradient, across its stripes, so each repeat leaves it as it was.
      const stripe = slot.stripe ?? Math.max(40, e.gradientScale * unit);
      const repeat = stripe * (slot.cycle ?? 0);
      const angle = (e.angle * Math.PI) / 180;
      slotScene.draw(slot.orbs, away, slot.width, slot.height, fadeSpan, { ...numbers, uGradScale: stripe / unit, uResearch: 0, uUnderGlow: 0, uWorldX: Math.sin(angle) * repeat, uWorldY: Math.cos(angle) * repeat }, { ...colors, uLamp: [a.x * unit, a.y * unit, a.z * unit] });
    }
    for (const [slot, slotScene] of slotScenes) {
      if (orbSlots.has(slot)) continue;
      slotScene.destroy();
      slotScenes.delete(slot);
    }
  };
  let id = requestAnimationFrame(frame);

  // Dev only: the page and what the glass sees, as images, with where the orb rests, for building the scene in Blender.
  const exportHook = process.env.NODE_ENV !== "production" ? {
    async grab(mode: 1 | 2) {
      const root = document.documentElement;
      const was = root.dataset.capture;
      root.dataset.capture = "1";
      exportMode = mode;
      const next = () => new Promise<void>((done) => requestAnimationFrame(() => done()));
      await next();
      await next();
      // Read in a frame after the scene has drawn into it, before the buffer is cleared.
      const url = await new Promise<string>((done) => requestAnimationFrame(() => done(canvas.toDataURL("image/png"))));
      exportMode = 0;
      if (was === undefined) delete root.dataset.capture;
      else root.dataset.capture = was;
      return url;
    },
    info() {
      const unit = phone.height / 768;
      const e = dials.backdrop.values;
      return { width: size.width, height: size.height, pixels: [canvas.width, canvas.height], unit, radius: dials.roll.values.size * unit, from: betweenSpot(0), to: betweenSpot(1), stripe: Math.max(40, e.gradientScale * unit), depth: e.depth, glass: { ...dials.glass.values }, filament: { ...dials.filament.values }, backdrop: { ...e } };
    },
  } : null;
  if (exportHook) (window as unknown as { __orbExport?: typeof exportHook }).__orbExport = exportHook;

  return {
    print() {
      const print = printField(plane, Math.min(DENSITY, scene.maxTexture / SHEET.width));
      scene.setSheet(print);
      topScene?.setSheet(print);
      petri?.setSheet(print);
      printed = print;
      for (const slotScene of slotScenes.values()) slotScene.setSheet(print);
    },
    resize,
    /** The phone has moved on: -1 waiting with the question, then each step of the research, then the answer. At each step they go black and white, set off, and lock onto something new in blue. */
    cue(step: number, steps: number) {
      // The blank page has no phone to follow: the orbs keep their own time.
      if (step === cued || stage.dataset.hero === "blank") return;
      cued = step;
      mode = step < 0 ? "idle" : step >= steps ? "done" : "search";
      // A new question sent: the research moves on first, and they come back on only once the new part of it is in view. Not on first coming in.
      const asked = mode === "idle" && Number.isFinite(previousCue);
      previousCue = step;
      if (asked) panTo();
      edgeTurn = Math.floor(Math.random() * 3);
      // A new question brings them back on, each by an edge of its own; each step sends them off to something new; the answer, off the page. One after another, in a new order each time, each going once the one before is well on its way.
      // Searching from home under the phone: every one comes out, even one still on its way back under.
      const fromPhone = mode === "search" && dials.roll.values.home === "Phone";
      // One orb a step shows what it is thinking, a different one each time.
      if (mode === "search") {
        if (step === 0) searches += 1;
        const round = (searches + 1) % 2;
        Object.assign(trace, { roller: rollers[(step + searches) % rollers.length] ?? null, label: TRACE_LABELS[round][step % 3], setOff: false, ending: false });
      } else trace.ending = true;
      if (fromPhone) for (const roller of rollers) if (roller.away && roller.trip) roller.trip = null;
      const movers = rollers.filter((roller) => (mode === "idle" ? roller.away : fromPhone || !(roller.away && roller.trip)));
      for (let k = movers.length - 1; k > 0; k--) {
        const j = Math.floor(Math.random() * (k + 1));
        [movers[k], movers[j]] = [movers[j], movers[k]];
      }
      const first = mode === "idle" ? (asked ? PAN_SECONDS * 0.85 : 0.2) : mode === "done" ? 0.5 : 0.25;
      movers.forEach((roller, k) => {
        const i = rollers.indexOf(roller);
        // (Flocking, never moved off the page all at once: the tail would have to race after it.)
        if (mode === "idle" && !roller.trip && !dials.roll.values.flock) Object.assign(roller, offAt(edgeFor(i), dials.roll.values.size * (phone.height / 768)));
        if (mode === "search") roller.leaving = true;
        // Answered, they all go off together.
        // Out from under the phone, they come out all at once.
        // Flocking: only the leader goes on its own, so none waits on another.
        const together = mode === "done" || (dials.roll.values.home === "Phone" && !!roller.away) || dials.roll.values.flock;
        Object.assign(roller, { waiting: true, after: together ? undefined : movers[k - 1], held: 0, rest: k && !together ? 0.05 : first });
      });

    },
    /** Whether each has come to rest on something new and turned blue, so the phone may go on to its next step. */
    settled() {
      const o = dials.roll.values;
      if (still || !o.moving || !o.follow || mode !== "search" || !rollers.length) return true;
      // With thinking traces, not until this step's trace has pulsed, drawn its line and shown its tag for a moment.
      if (o.traces && trace.roller && !trace.ending && trace.t < TRACE.tag[1] + 0.9) return false;
      return rollers.every((roller) => (roller.away && !roller.waiting) || (!roller.waiting && !roller.trip && (roller.blue ?? 0) >= 0.98));
    },
    /** Brings them in anew, this many seconds from now. */
    enter(seconds: number) {
      rollers = [];
      wait = seconds;
    },
    destroy() {
      cancelAnimationFrame(id);
      scene.destroy();
      petri?.destroy();
      topScene?.destroy();
      words.destroy();
      handles.destroy();
      if (exportHook) delete (window as unknown as { __orbExport?: unknown }).__orbExport;
    },
  };
}
