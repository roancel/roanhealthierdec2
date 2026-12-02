import type { mountReticleControls } from "./controls";
import { MAX_ORBS, type Phone, place } from "./orbit";
import { createOrbScene } from "./orb-scene";
import { channels } from "./orb-tint";
import { printField } from "./print-field";
import { SHEET } from "./sheet-size";

const DENSITY = 2.6;
const GROW = 1.4;

/** Orbs going around the phone, lit by the one lamp, each looking through its reticle at whatever is behind it. */
export function createOrbs(parts: { stage: HTMLElement; plane: HTMLElement; canvas: HTMLCanvasElement; veil: HTMLElement; device: HTMLElement }, dials: ReturnType<typeof mountReticleControls>, isDay: () => boolean) {
  const { stage, plane, canvas, veil, device } = parts;
  const scene = createOrbScene(canvas);
  if (!scene) return null;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let [turned, wait, previous] = [0, Infinity, performance.now()];
  let day = isDay() ? 1 : 0;
  let size = { width: 0, height: 0 };
  let phone: Phone = { x: 0, y: 0, width: 1, height: 1, round: 0 };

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

  const frame = (now: number) => {
    id = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - previous) / 1000);
    previous = now;
    wait -= dt;
    const { width, height } = size;
    if (!width || !height) return;
    const { orbit: o, lamp: a, glass: g, pool: l, reticle: r, page: c } = { orbit: dials.orbit.values, lamp: dials.lamp.values, glass: dials.glass.values, pool: dials.pool.values, reticle: dials.reticle.values, page: dials.page.values };
    if (o.moving && !still && wait <= 0) turned += (dt * Math.PI * 2) / o.seconds;
    // The day comes up, and goes, rather than being switched.
    day = still ? Number(isDay()) : Math.min(1, Math.max(0, day + (isDay() ? dt : -dt) / 0.7));
    const t = day * day * (3 - 2 * day);
    const d = dials.day.values;
    const mixed = (night: number, light: number) => night + (light - night) * t;
    const tone = (night: string, light: string) => channels(night).map((v, i) => mixed(v, channels(light)[i]));
    const unit = phone.height / 768;
    const list = Array.from({ length: Math.min(MAX_ORBS, Math.round(o.count)) }, (_, i) => {
      const orb = place(i, turned, o, phone);
      const grown = still && wait <= 0 ? 1 : Math.min(1, Math.max(0, (-wait - i * 0.16) / GROW));
      return { ...orb, radius: orb.radius * (1 - (1 - grown) ** 4), arcs: r.turning ? orb.arcs : 0 };
    }).filter((orb) => orb.radius > 0.5).sort((p, q) => q.z - p.z);
    scene.draw(list, phone, width, height, [c.fadeFrom, Math.max(c.fadeFrom + 0.01, c.fadeTo)], {
      uScale: Number(plane.style.zoom || 1) * arrived(), uVeil: Number(getComputedStyle(veil).opacity), uDay: t, uOpacity: (Number(getComputedStyle(plane).opacity) / Math.max(0.01, isDay() ? d.opacity : c.opacity)) * mixed(c.opacity, d.opacity), uEdges: c.edges, uReveal: g.reveal, uUnit: unit, uPhoneRound: phone.round,
      uStrength: mixed(a.strength, d.strength), uFalloff: a.falloff, uHaze: mixed(a.haze, d.haze), uSpill: mixed(a.spill, d.spill), uBounce: mixed(a.bounce, d.bounce), uShadow: mixed(a.shadow, d.shadow),
      uAmbient: mixed(g.ambient, d.ambient), uSolid: mixed(g.solid, d.solid), uReflect: mixed(g.reflection, d.reflection), uMagnify: g.magnify, uIor: g.refraction, uDispersion: g.dispersion, uInkAmount: g.ink,
      uHeight: l.height, uBow: l.bow, uReach: l.reach, uSoft: mixed(l.softness, d.softness), uGather: mixed(l.gather, d.gather), uFringe: mixed(l.fringe, d.fringe), uBand: mixed(l.band, d.band),
      uShowLine: r.show ? 1 : 0, uWeight: r.weight, uReticle: r.size,
    }, {
      uLamp: [phone.x - width / 2 + a.x * unit, phone.y - height / 2 + a.y * unit, a.z * unit], uLampColor: tone(a.color, d.lamp),
      uPaper: tone(c.page, d.page), uPhone: tone(c.phone, d.phone), uCharts: tone(c.charts, d.charts), uAccent: tone(c.accent, d.accent), uBody: tone(g.body, d.body), uInk: channels(g.chartInk), uLine: channels(r.color),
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
      turned = 0;
      wait = seconds;
    },
    destroy() {
      cancelAnimationFrame(id);
      scene.destroy();
    },
  };
}
