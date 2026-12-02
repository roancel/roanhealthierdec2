import * as THREE from "three";
import type { mountReticleControls } from "./controls";
import { MAX_ORBS, type Phone, type Placed } from "./orbit";
import { createOrbScene } from "./orb-scene";
import { channels } from "./orb-tint";
import { printField } from "./print-field";
import { nextSpot, rollOn, setOff, type Roller, type Spot } from "./roll";
import { SHEET } from "./sheet-size";

const DENSITY = 2.6;
const GROW = 1.4;
/** How far behind the phone the page lies, for a phone 768 pixels tall. */
const PAGE_DEPTH = 340;
/** What on the page is worth stopping over. */
const WORTH = "svg, svg text, svg circle, tr, article, dl > div, header, p, cite";
/** Seconds to turn from glass to outline, and back. */
const TURN = 0.9;
const LEAVE = 0.6;

/** Glass balls rolling over the page behind the phone, each with a cross held inside, stopping over one finding and then another. */
export function createOrbs(parts: { stage: HTMLElement; plane: HTMLElement; canvas: HTMLCanvasElement; veil: HTMLElement; device: HTMLElement; hero: HTMLElement }, dials: ReturnType<typeof mountReticleControls>, isDay: () => boolean) {
  const { stage, plane, canvas, veil, device, hero } = parts;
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

  const resize = () => {
    const frame = stage.getBoundingClientRect();
    const box = device.getBoundingClientRect();
    size = { width: stage.clientWidth, height: stage.clientHeight };
    phone = { x: box.left - frame.left + box.width / 2, y: box.top - frame.top + box.height / 2, width: box.width, height: box.height, round: (box.height / 768) * 61.51 };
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
    return [...plane.querySelectorAll(WORTH)].flatMap((element) => {
      const b = element.getBoundingClientRect();
      if (!b.width || !b.height) return [];
      return [{ x: cx + (b.left - frame.left + b.width / 2 - cx) * grow, y: cy + (b.top - frame.top + b.height / 2 - cy) * grow }];
    });
  };

  /** How far a place is from the headline and what goes with it. */
  const fromWords = (s: Spot) => {
    const frame = stage.getBoundingClientRect();
    const b = hero.getBoundingClientRect();
    const dx = Math.max(b.left - frame.left - s.x, 0, s.x - (b.right - frame.left));
    const dy = Math.max(b.top - frame.top - s.y, 0, s.y - (b.bottom - frame.top));
    return Math.hypot(dx, dy);
  };
  /** The whole way there, never near the headline. */
  const clear = (radius: number) => (a: Spot, b: Spot) => {
    for (let i = 0; i <= 16; i++) if (fromWords({ x: a.x + ((b.x - a.x) * i) / 16, y: a.y + ((b.y - a.y) * i) / 16 }) < radius * 1.6) return false;
    return true;
  };

  /** Where the page shows, away from the headline, and the phone is not in front. */
  const inSight = (radius: number) => (s: Spot) => {
    const { width, height } = size;
    if (fromWords(s) < radius * 1.6) return false;
    const c = dials.page.values;
    if (s.x < radius || s.x > width - radius * 1.05 || s.y < radius * 1.05 || s.y > height - radius * 1.05) return false;
    if (width <= 800) {
      if (s.y < height * 0.56) return false;
    } else if (s.x < width * (c.fadeFrom + (c.fadeTo - c.fadeFrom) * 0.15)) return false;
    if (Math.abs(s.y - height / 2) > height * 0.5 * (1 - c.edges * 0.3)) return false;
    return !(Math.abs(s.x - phone.x) < phone.width / 2 + radius * 0.25 && Math.abs(s.y - phone.y) < phone.height / 2 + radius * 0.25);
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
        const found = spots();
        while (rollers.length < count) {
          const fresh: Roller = { x: width * 0.75, y: height / 2, turn: new THREE.Quaternion(), trip: null, rest: 0.4 + rollers.length * 0.9, look: 0, since: 0, from: Math.random(), turns: 1.4 };
          rollers.push(fresh);
          const at = nextSpot(rollers.length - 1, rollers, found, radius, o.apart, inSight(radius), clear(radius), true);
          if (at) Object.assign(fresh, at);
        }
      }
      if (o.moving && !still) {
        let found: Spot[] | null = null;
        rollers.forEach((roller, i) => {
          if (!rollOn(roller, dt)) return;
          roller.rest -= dt;
          roller.since += dt;
          // At rest it turns to an outline, and back to glass before it goes on.
          const outline = r.show && roller.rest > LEAVE;
          roller.look = Math.min(1, Math.max(0, roller.look + (outline ? dt / TURN : -dt / LEAVE)));
          if (roller.rest > 0 || roller.look > 0) return;
          found ??= spots();
          const to = nextSpot(i, rollers, found, radius, o.apart, inSight(radius), clear(radius));
          if (!to) {
            roller.rest = 0.4;
            return;
          }
          setOff(roller, to, radius, o.speed * unit, o.lock);
          Object.assign(roller, { since: 0, from: Math.random(), turns: 1.1 + Math.random() * 0.9 });
          roller.rest = o.rest * (0.7 + Math.random() * 0.7);
        });
      }
    }

    const list: Placed[] = rollers.map((roller, i) => {
      // Its dial searches round, slowing, and stops on what it has found.
      const u = Math.min(1, roller.since / Math.max(0.6, o.rest * 0.5));
      const seek = roller.from + roller.turns * (1 - (1 - u) ** 3);
      const found = u >= 1 ? Math.min(1, (roller.since - Math.max(0.6, o.rest * 0.5)) / 0.35) : 0;
      const grown = still ? 1 : Math.min(1, Math.max(0, (-wait - i * 0.16) / GROW));
      const size_ = radius * (1 - (1 - grown) ** 4);
      flat.setFromMatrix4(spin.makeRotationFromQuaternion(roller.turn));
      // Resting on the page, behind the phone.
      return { x: roller.x, y: roller.y, z: (-PAGE_DEPTH + o.size) * unit, radius: size_, arcs: 0, spin: [...flat.elements], look: roller.look, seek, found };
    }).filter((orb) => orb.radius > 0.5);
    scene.draw(list, phone, width, height, [c.fadeFrom, Math.max(c.fadeFrom + 0.01, c.fadeTo)], {
      uScale: Number(plane.style.zoom || 1) * arrived(), uVeil: Number(getComputedStyle(veil).opacity), uDay: t, uOpacity: (Number(getComputedStyle(plane).opacity) / Math.max(0.01, isDay() ? d.opacity : c.opacity)) * mixed(c.opacity, d.opacity), uEdges: c.edges, uReveal: g.reveal, uUnit: unit, uPhoneRound: phone.round,
      uStrength: mixed(a.strength, d.strength), uFalloff: a.falloff, uHaze: mixed(a.haze, d.haze), uSpill: mixed(a.spill, d.spill), uBounce: mixed(a.bounce, d.bounce), uShadow: mixed(a.shadow, d.shadow),
      uAmbient: mixed(g.ambient, d.ambient), uSolid: mixed(g.solid, d.solid), uReflect: mixed(g.reflection, d.reflection), uMagnify: g.magnify, uIor: g.refraction, uDispersion: g.dispersion, uInkAmount: g.ink,
      uHeight: l.height, uBow: l.bow, uReach: l.reach, uSoft: mixed(l.softness, d.softness), uGather: mixed(l.gather, d.gather), uFringe: mixed(l.fringe, d.fringe), uBand: mixed(l.band, d.band),
      uShowLine: 0, uWeight: r.weight, uReticle: r.size, uTime: now / 1000,
      uCubeOn: k.show ? 1 : 0, uCubeSize: k.size, uOrbFade: g.fade,
    }, {
      uLamp: [phone.x - width / 2 + a.x * unit, phone.y - height / 2 + a.y * unit, a.z * unit], uLampColor: tone(a.color, d.lamp),
      uPaper: tone(c.page, d.page), uPhone: tone(c.phone, d.phone), uCharts: tone(c.charts, d.charts), uAccent: tone(c.accent, d.accent), uBody: tone(g.body, d.body), uInk: channels(g.chartInk), uLine: channels(r.color), uCubeColor: channels(k.color),
    });
  };
  let id = requestAnimationFrame(frame);

  return {
    print() {
      scene.setSheet(printField(plane, Math.min(DENSITY, scene.maxTexture / SHEET.width)));
    },
    resize,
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
