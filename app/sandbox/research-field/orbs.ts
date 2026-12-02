import type { mountFieldControls } from "./field-controls";
import { aim, project, unproject } from "./camera";
import { SHIFT, type Look } from "./look";
import { createOrbScene } from "./orb-scene";
import { type Orb, layOut, roll } from "./orb-motion";
import { printField } from "./print-field";
import { ACCENTS } from "./ramps";
import { SHEET } from "./sheet-size";
import { channels, orbTints } from "./orb-tint";
import { createReticles } from "./reticles";

type Dials = ReturnType<typeof mountFieldControls>;
const DENSITY = 2.6;

/** Clear glass orbs rolling over the sheet, and what they make of it. */
export function createOrbs(parts: { stage: HTMLElement; plane: HTMLElement; canvas: HTMLCanvasElement; notes: HTMLElement; hero: HTMLElement; veil: HTMLElement }, dials: Dials, fade: () => Look["fade"]) {
  const { stage, plane, canvas, notes, hero, veil } = parts;
  const glass = createOrbScene(canvas);
  if (!glass) return null;
  const reticles = createReticles(notes);
  const blocks = Array.from(plane.querySelectorAll<HTMLElement>("section"), (section) => ({
    title: section.querySelector("h2")!.textContent!,
    left: section.offsetLeft, top: section.offsetTop, right: section.offsetLeft + section.offsetWidth, bottom: section.offsetTop + section.offsetHeight,
  }));
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let orbs: Orb[] = [];
  let time = 0;
  let wait = Infinity;
  let previous = performance.now();

  const ground = () => {
    const boxes = Array.from(hero.children, (child) => child.getBoundingClientRect());
    const [left, right] = [Math.min(...boxes.map((b) => b.left)), Math.max(...boxes.map((b) => b.right))];
    const [top, bottom] = [Math.min(...boxes.map((b) => b.top)), Math.max(...boxes.map((b) => b.bottom))];
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    const frame = stage.getBoundingClientRect();
    return {
      width, height,
      // The headline's own box, not the row it sits in.
      clear: { x: Math.min((right - left) / 2, width * 0.28, 340), y: (bottom - top) / 2 + 12 },
      keep: { left: width / 2 - Math.min(340, width / 2), right: width / 2 + Math.min(340, width / 2), top: top - frame.top - 16, bottom: bottom - frame.top + 16 },
    };
  };

  const views = new WeakMap<Orb, Orb>();
  /** The clearing as it lies on the sheet from here, whichever way the sheet is turned. */
  const groundFrom = (camera: ReturnType<typeof aim>) => {
    const { clear } = groundNow;
    const ends = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([u, v]) => unproject(camera, u * clear.x, v * clear.y));
    const reach = (key: "x" | "y", most: number) => Math.min(most, Math.max(clear[key] * 0.6, ...ends.map((end) => Math.abs(end?.[key] ?? most))));
    return { ...groundNow, clear: { x: reach("x", groundNow.width * 0.4), y: reach("y", groundNow.height * 0.4) } };
  };

  let groundNow = ground();
  let printed = false;
  let timer = 0;
  const print = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      glass.setSheet(printField(plane, Math.min(DENSITY, glass.maxTexture / SHEET.width)));
      printed = true;
    }, printed ? 160 : 0);
  };
  const resize = () => {
    if (groundNow.width === stage.clientWidth && groundNow.height === stage.clientHeight && canvas.dataset.sized) return;
    canvas.dataset.sized = "true";
    reticles.clear();
    groundNow = ground();
  };
  resize();

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - previous) / 1000);
    previous = now;
    const s = dials.orbs.values;
    const width = stage.clientWidth;
    const zoom = Number(plane.style.zoom || 1);
    wait -= dt;
    const on = s.show && wait <= 0 && printed;
    const count = Math.round(s.count);
    // Smaller pages have smaller orbs.
    const camera = aim(dials.camera.values);
    // Spread over the page as it is seen, however it lies.
    const toSheet = (p: { x: number; y: number }) => {
      const at = unproject(camera, p.x, p.y) ?? p;
      const within = (v: number, most: number) => Math.min(most, Math.max(-most, v));
      return { x: within(at.x, SHEET.width * zoom * 2), y: within(at.y, SHEET.height * zoom * 2) };
    };
    const size = s.size * Math.min(1, Math.max(0.5, width / 1300));
    if (!on) orbs = [];
    else {
      if (!orbs.length) orbs = layOut(count, size, groundNow, !still, toSheet);
      while (orbs.length > count) orbs.pop();
      if (orbs.length < count) orbs.push(...layOut(count, size, groundNow, !still, toSheet).slice(orbs.length));
      for (const orb of orbs) orb.radius = size * orb.share;
    }
    if (on && !still && s.rolling) {
      time += dt;
      roll(orbs, groundFrom(camera), time, dt, s.speed, s.ambient, s.linger, toSheet, (p) => project(camera, p.x, p.y, 0));
    }
    const look: Look = {
      width, height: stage.clientHeight,
      scale: zoom * arrived(),
      fade: fade(), ink: s.inkInside, refraction: s.refraction, dispersion: s.dispersion, reflections: s.reflections, edge: s.edge, shadow: s.shadow, magnify: s.magnify, reveal: s.reveal, density: s.density, bright: s.brightness, rich: dials.icons.values.show && dials.icons.values.rich ? dials.icons.values.richness : 0, softEdge: dials.icons.values.bleed, wave: still ? 0 : now * 0.00035, blend: dials.icons.values.blend, lean: dials.icons.values.gradient ? dials.icons.values.lean : 0, softness: s.softness, cast: s.castLight, bend: dials.icons.values.bend, iconSize: dials.icons.values.size, colorText: dials.reticles.values.colorText ? 1 : 0, camera, paperInk: Number(getComputedStyle(plane).opacity), veil: Number(getComputedStyle(veil).opacity), edges: dials.fade.values.edges, color: s.colorize ? s.colorStrength : 0,
    };
    const tints = orbTints(s.colorFrom, s.colorTo, orbs.length);
    const c = dials.icons.values;
    const iconHexes = c.rich ? ACCENTS : [c.grid, c.person, c.cross, c.compass];
    const iconColors = iconHexes.map(channels);
    const deep = [c.gridDeep, c.personDeep, c.crossDeep, c.compassDeep].map(channels);
    const iconInk = channels(c.ink);
    // With something inside it, an orb takes its color for its glass and its label.
    const matched = c.show && c.matchLabels;
    const labelHexes = matched ? iconHexes : [dials.reticles.values.colorA, dials.reticles.values.colorB];
    const labels = labelHexes.map(channels);
    const tinted = c.show && !s.colorize;
    if (tinted) look.color = c.rich ? 0 : c.tint;
    glass.draw(orbs.map((orb, i) => ({ ...orb, tint: tinted ? iconColors[i % 4] : tints[i], angle: ((c.angle + c.turn * i) * Math.PI) / 180 + c.drift * Math.sin((now / 1000) * 0.25 + i * 1.7), label: labels[i % labels.length], icon: c.show ? i % 4 : -1, iconColor: c.icons === "one ink" ? iconInk : c.icons === "tone on tone" ? deep[i % 4] : iconColors[i % 4] })), look);
    // As they are seen, for their thoughts to hang from.
    const seen = orbs.map((orb) => {
      const at = project(camera, orb.x - width / 2, orb.y - groundNow.height / 2, orb.radius);
      const view = views.get(orb) ?? { ...orb };
      views.set(orb, view);
      const [x, y] = [at.x + width / 2, at.y + groundNow.height / 2];
      return Object.assign(view, { vx: dt ? (x - view.x) / dt : 0, vy: dt ? (y - view.y) / dt : 0, x, y, radius: orb.radius * at.size });
    });
    const t = dials.reticles.values;
    if (!t.show || still) {
      reticles.clear();
      // Nothing to think: it only rests a while.
      for (const orb of orbs) if (orb.resting && orb.since > 2) orb.free = true;
    }
    else reticles.update(dt, seen, (view) => {
      const { x, y } = orbs[seen.indexOf(view)];
      const at = { x: (x - width / 2) / look.scale + SHEET.width / 2, y: (y - groundNow.height / 2) / look.scale + SHEET.height / 2 };
      const tile = Math.floor(at.x / SHEET.width);
      at.x -= tile * SHEET.width;
      at.y = (((at.y + tile * SHIFT * SHEET.height) % SHEET.height) + SHEET.height) % SHEET.height;
      // Whatever it stopped on, or nearest to.
      const off = (b: (typeof blocks)[number]) => Math.hypot(Math.max(b.left - at.x, 0, at.x - b.right), Math.max(b.top - at.y, 0, at.y - b.bottom));
      return blocks.reduce((a, b) => (off(b) < off(a) ? b : a)).title;
    }, (view) => orbs[seen.indexOf(view)], labelHexes, t);
    id = requestAnimationFrame(frame);
  };
  /** How much of its final size the sheet has while it is still coming in. */
  const arrived = () => {
    const matrix = getComputedStyle(plane).transform;
    return matrix === "none" ? 1 : Number(matrix.slice(7).split(",")[0]);
  };
  let id = requestAnimationFrame(frame);

  return {
    print,
    resize,
    /** Brings them in anew, this many seconds from now. */
    enter(seconds: number) {
      reticles.clear();
      orbs = [];
      time = 0;
      wait = seconds;
    },
    destroy() {
      cancelAnimationFrame(id);
      clearTimeout(timer);
      reticles.destroy();
      glass.destroy();
    },
  };
}
