import * as THREE from "three";
import type { mountReticleControls } from "./controls";
import { MAX_ORBS, type Phone, type Placed } from "./orbit";
import { createOrbScene } from "./orb-scene";
import { channels } from "./orb-tint";
import { printField } from "./print-field";
import { nextSpot, rollOn, setOff, wayClear, type Roller, type Spot } from "./roll";
import { SHEET } from "./sheet-size";
import { SHIFT } from "./fade";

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

/** Glass balls rolling over the page behind the phone, each with a cross held inside, stopping over one finding and then another. */
export function createOrbs(parts: { stage: HTMLElement; plane: HTMLElement; canvas: HTMLCanvasElement; veil: HTMLElement; device: HTMLElement; hero: HTMLElement; nav: HTMLElement }, dials: ReturnType<typeof mountReticleControls>, isDay: () => boolean) {
  const { stage, plane, canvas, veil, device, hero, nav } = parts;
  const scene = createOrbScene(canvas);
  if (!scene) return null;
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
  /** What the phone is doing: waiting with the question, searching for one step of the research, or answered. */
  let mode: "idle" | "search" | "done" = "idle";
  let cued = NaN;
  let previousCue = NaN;

  const resize = () => {
    const frame = stage.getBoundingClientRect();
    const box = device.getBoundingClientRect();
    size = { width: stage.clientWidth, height: stage.clientHeight };
    const was = phone;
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
  const spots = (): Spot[] => {
    const frame = stage.getBoundingClientRect();
    const grow = 1 / Math.max(0.05, arrived());
    const [cx, cy] = [size.width / 2, size.height / 2];
    const { w, h } = sheetSize();
    return [...plane.querySelectorAll(WORTH)].flatMap((element) => {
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
    });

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
    for (let i = 0; i <= 16; i++) if (fromWords({ x: a.x + ((b.x - a.x) * i) / 16, y: a.y + ((b.y - a.y) * i) / 16 }) < radius * 2) return false;
    return true;
  };

  /** Where the page shows, away from the headline, and the phone is not in front. */
  const inSight = (radius: number) => (s: Spot) => {
    const { width, height } = size;
    if (fromWords(s) < radius * 2) return false;
    const c = dials.page.values;
    if (s.x < radius || s.x > width - radius * 1.05 || s.y < radius * 1.05 || s.y > height - radius * 1.05) return false;
    if (width <= 800) {
      if (s.y < height * 0.56) return false;
    } else if (s.x < width * (c.fadeFrom + (c.fadeTo - c.fadeFrom) * 0.15)) return false;
    if (Math.abs(s.y - height / 2) > height * 0.5 * (1 - c.edges * 0.3)) return false;
    return !(Math.abs(s.x - phone.x) < phone.width / 2 + radius * 0.6 && Math.abs(s.y - phone.y) < phone.height / 2 + radius * 0.6);
  };

  /** Where they come on from and go off to: the right, the top and the bottom, a different one for each, turned round each time. */
  const EDGES = ["right", "top", "bottom"] as const;
  let edgeTurn = Math.floor(Math.random() * 3);
  const edgeFor = (i: number) => EDGES[(i + edgeTurn) % 3];
  /** Just off the page by an edge: somewhere along it, or near a place, right of the headline. */
  const offAt = (edge: (typeof EDGES)[number], radius: number, near?: Spot): Spot => {
    const { width, height } = size;
    const frame = stage.getBoundingClientRect();
    const lo = Math.min(width - radius * 2, Math.max(width * 0.5, hero.getBoundingClientRect().right - frame.left + radius * 2));
    const pick = (a: number, b: number, at?: number) => (at === undefined ? a + Math.random() * (b - a) : Math.min(b, Math.max(a, at + (Math.random() - 0.5) * radius * 3)));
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
    const ok = (s: Spot) => s.x > radius * 0.8 && s.x < size.width - radius * 0.8 && s.y > radius * 0.8 && s.y < size.height - radius * 0.8 && fromWords(s) > radius * 1.8;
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
        if (via.every(ok) && wayClear(i, rollers, from, to, radius, via) && [from, ...via, to].slice(1).every((s, k, list) => clear(radius)(k ? list[k - 1] : from, s))) return via;
      }
    }
    return [];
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
        while (rollers.length < count) rollers.push({ ...offAt(edgeFor(rollers.length), radius), turn: new THREE.Quaternion(), trip: null, rest: 0.1 + rollers.length * 0.3, look: 0, since: 0, from: Math.random(), turns: 1.4, away: true });
        // Without motion, simply there.
        if (still) for (const [i, roller] of rollers.entries()) if (roller.away) Object.assign(roller, nextSpot(i, rollers, spots(), radius, o.apart, inSight(radius), clear(radius), true, false) ?? { x: width * 0.75, y: height / 2 }, { away: false, rest: Infinity });

      }
      if (o.moving && !still) {
        let found: Spot[] | null = null;
        rollers.forEach((roller, i) => {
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
          if (o.follow && mode === "done") {
            // Answered: off the page by an edge of its own, until the next question, keeping out of the others' way.
            const ways = [0, 1, 2].map((k) => offAt(EDGES[(i + edgeTurn + k) % 3], radius, roller));
            const off = ways.find((s) => wayClear(i, rollers, roller, s, radius)) ?? ways[0];
            setOff(roller, off, radius, o.speed * unit * 2.4, false);
            [roller.rest, roller.away, roller.leaving, roller.waiting] = [Infinity, true, false, false];
            return;
          }
          roller.away = false;
          found ??= spots();
          // One left somewhere it should not be, by a change of window, goes wherever it can.
          const lost = !inSight(radius)(roller);
          const to = nextSpot(i, rollers, found, radius, o.apart, inSight(radius), clear(radius), lost);
          if (!to) {
            roller.rest = 0.3;
            return;
          }
          // Following the phone, it gets there in good time for the step, and stays until the next.
          // At one even pace, roaming about a wide stretch of the page on the way, for as long as there is.
          const pace = o.speed * unit;
          const via = lost ? [] : roam(i, roller, to, radius, pace * o.roam);
          setOff(roller, to, radius, lost ? pace * 1.6 : pace, o.lock, via);
          Object.assign(roller, { leaving: false, waiting: false, since: 0, from: Math.random(), turns: 1.1 + Math.random() * 0.9 });
          roller.rest = o.follow ? Infinity : o.rest * (0.7 + Math.random() * 0.7);
        });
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
    scene.setPan(pan.x, pan.y);
    const list: Placed[] = rollers.map((roller) => {
      // Its dial searches round, slowing, and stops on what it has found.
      const u = Math.min(1, roller.since / Math.max(0.6, o.rest * 0.5));
      const seek = roller.from + roller.turns * (1 - (1 - u) ** 3);
      const found = u >= 1 ? Math.min(1, (roller.since - Math.max(0.6, o.rest * 0.5)) / 0.35) : 0;
      flat.setFromMatrix4(spin.makeRotationFromQuaternion(roller.turn.clone().normalize()));

      // Resting on the page, behind the phone.
      return { x: roller.x, y: roller.y, z: (-PAGE_DEPTH + o.size) * unit, radius, arcs: 0, spin: [...flat.elements], look: roller.look, seek, found, blue: dials.screen.values.blueAtRest ? roller.blue ?? 0 : 1 };
    }).filter((orb) => orb.radius > 0.5);
    scene.draw(list, phone, width, height, [c.fadeFrom, Math.max(c.fadeFrom + 0.01, c.fadeTo)], {
      uScale: Number(plane.style.zoom || 1) * arrived(), uVeil: Number(getComputedStyle(veil).opacity), uDay: t, uOpacity: (Number(getComputedStyle(plane).opacity) / Math.max(0.01, isDay() ? d.opacity : c.opacity)) * mixed(c.opacity, d.opacity), uEdges: c.edges, uReveal: g.reveal, uUnit: unit, uPhoneRound: phone.round,
      uStrength: mixed(a.strength, d.strength), uFalloff: a.falloff, uHaze: mixed(a.haze, d.haze), uSpill: mixed(a.spill, d.spill), uBounce: mixed(a.bounce, d.bounce), uShadow: mixed(a.shadow, d.shadow),
      uAmbient: mixed(g.ambient, d.ambient), uSolid: mixed(g.solid, d.solid), uReflect: mixed(g.reflection, d.reflection), uMagnify: g.magnify, uIor: g.refraction, uDispersion: g.dispersion, uInkAmount: g.ink,
      uHeight: l.height, uBow: l.bow, uReach: l.reach, uSoft: mixed(l.softness, d.softness), uGather: mixed(l.gather, d.gather), uFringe: mixed(l.fringe, d.fringe), uBand: mixed(l.band, d.band),
      uShowLine: 0, uWeight: r.weight, uReticle: r.size, uTime: now / 1000,
      uCubeOn: k.show ? 1 : 0, uCubeSize: k.size, uOrbFade: g.fade,
      uScreen: dials.screen.values.on ? 1 : 0, uScreenTint: dials.screen.values.tint, uScreenGlow: dials.screen.values.gradient ? 1 : 0,
    }, {
      uLamp: [phone.x - width / 2 + a.x * unit, phone.y - height / 2 + a.y * unit, a.z * unit], uLampColor: tone(a.color, d.lamp),
      uPaper: tone(c.page, d.page), uPhone: tone(c.phone, d.phone), uCharts: tone(c.charts, d.charts), uAccent: tone(c.accent, d.accent), uBody: tone(g.body, d.body), uInk: channels(g.chartInk), uLine: channels(r.color), uCubeColor: channels(k.color), uScreenColor: channels(dials.screen.values.color), uRollColor: channels(dials.screen.values.rolling),
    });
  };
  let id = requestAnimationFrame(frame);

  return {
    print() {
      scene.setSheet(printField(plane, Math.min(DENSITY, scene.maxTexture / SHEET.width)));
    },
    resize,
    /** The phone has moved on: -1 waiting with the question, then each step of the research, then the answer. At each step they go black and white, set off, and lock onto something new in blue. */
    cue(step: number, steps: number) {
      if (step === cued) return;
      cued = step;
      mode = step < 0 ? "idle" : step >= steps ? "done" : "search";
      // A new question sent: the research moves on first, and they come back on only once the new part of it is in view. Not on first coming in.
      const asked = mode === "idle" && Number.isFinite(previousCue);
      previousCue = step;
      if (asked) panTo();
      edgeTurn = Math.floor(Math.random() * 3);
      // A new question brings them back on, each by an edge of its own; each step sends them off to something new; the answer, off the page. One after another, in a new order each time, each going once the one before is well on its way.
      const movers = rollers.filter((roller) => (mode === "idle" ? roller.away : !(roller.away && roller.trip)));
      for (let k = movers.length - 1; k > 0; k--) {
        const j = Math.floor(Math.random() * (k + 1));
        [movers[k], movers[j]] = [movers[j], movers[k]];
      }
      const first = mode === "idle" ? (asked ? PAN_SECONDS * 0.85 : 0.2) : mode === "done" ? 0.5 : 0.25;
      movers.forEach((roller, k) => {
        const i = rollers.indexOf(roller);
        if (mode === "idle" && !roller.trip) Object.assign(roller, offAt(edgeFor(i), dials.roll.values.size * (phone.height / 768)));
        if (mode === "search") roller.leaving = true;
        // Answered, they all go off together.
        const together = mode === "done";
        Object.assign(roller, { waiting: true, after: together ? undefined : movers[k - 1], held: 0, rest: k && !together ? 0.05 : first });
      });

    },
    /** Whether each has come to rest on something new and turned blue, so the phone may go on to its next step. */
    settled() {
      const o = dials.roll.values;
      if (still || !o.moving || !o.follow || mode !== "search" || !rollers.length) return true;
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
    },
  };
}
