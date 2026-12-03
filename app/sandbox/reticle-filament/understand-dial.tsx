"use client";

import { useEffect, useRef, useState } from "react";
import type { Placed } from "./orbit";
import { orbSlots, type OrbSlot } from "./orb-slots";
import styles from "./understand.module.css";

/**
 * After the Figma motion frame "13 Dial 3D" (1709:325), in light mode and with our orb: a dial
 * lies flat under the orb, tilted back 62° (perspective 1800): a hairline at 380, 120 ticks (every
 * fifth longer), the bezel, the knob and its ring, a read head, and a pool of light under the orb.
 * One beat for each of the three points:
 *  0 · Decodes: the read head steps to three points on the ring, which light up, and lines draw from them into the orb.
 *  1 · Research: findings stream in from beyond the dial; as each crosses the ring the orb takes it in (its dots swell toward it).
 *  2 · Guidance: questions to ask your physician pop out of the orb.
 * All in design units of a 1200 by 820 frame, scaled to fit.
 */
const FRAME = { w: 1200, h: 730 };
const CENTER = { x: 600, y: 420 };
const ORB = { x: 600, y: 255, r: 168 };
const TILT = (62 * Math.PI) / 180;
const PERSPECTIVE = 1800;
const INK = "17, 17, 15";
const BLUE = "26, 133, 255";
/** How long each beat runs, in seconds; the points take turns at this pace. */
export const BEAT_SECONDS = 7.6;

const TRAILS = [
  { angle: 60, label: "Pathology report" },
  { angle: 150, label: "Genomic panel" },
  { angle: 250, label: "Blood work" },
];
const QUESTIONS = [
  { text: "Am I a candidate for the ETX-636 trial?", x: 418, y: 120, side: -1 },
  { text: "Should we re-test ESR1 at progression?", x: 800, y: 232, side: 1 },
  { text: "What would switching treatments change?", x: 412, y: 380, side: -1 },
];
/** The thinking trace on the orb: one line at a time, as each beat goes on. */
function thinking(active: number, t: number) {
  const count = (n: number, from: number, to: number) => Math.round(n * Math.min(1, Math.max(0, (t - from) / (to - from)))).toLocaleString("en-US");
  if (active === 0) return ["Reading pathology", "Reading genomics", "Reading blood work"][Math.min(2, Math.max(0, Math.floor((t - 0.4) / 2.2)))];
  if (active === 1) return t < 2.2 ? "Searching oncology" : t < 4.6 ? `Reading ${count(48210, 2.2, 4.4)} papers` : `Searching ${count(2936, 4.6, 6.4)} trials`;
  return `Question ${Math.min(3, Math.max(1, Math.floor((t - 0.4) / 2.1) + 1))} of 3`;
}
const FINDS = ["Trial", "Paper", "Treatment", "Test"];

/** Where a point on the dial (dial units from its centre, y toward the reader) is drawn on the frame. */
function project(x: number, y: number) {
  const z = y * Math.sin(TILT);
  const k = PERSPECTIVE / (PERSPECTIVE - z);
  return { x: CENTER.x + x * k, y: CENTER.y + y * Math.cos(TILT) * k, k };
}
const onDial = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return project(Math.sin(a) * r, -Math.cos(a) * r);
};
const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 4);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** A turn of the ball by an angle about an axis, column by column (as three.js keeps a Matrix3). */
function turn(axis: [number, number, number], angle: number) {
  const len = Math.hypot(...axis);
  const [x, y, z] = axis.map((v) => v / len);
  const [c, s, k] = [Math.cos(angle), Math.sin(angle), 1 - Math.cos(angle)];
  const m = [
    [c + x * x * k, x * y * k - z * s, x * z * k + y * s],
    [y * x * k + z * s, c + y * y * k, y * z * k - x * s],
    [z * x * k - y * s, z * y * k + x * s, c + z * z * k],
  ];
  return [m[0][0], m[1][0], m[2][0], m[0][1], m[1][1], m[2][1], m[0][2], m[1][2], m[2][2]];
}

type Particle = { born: number; angle: number; from: number; find?: string; crossed: boolean };

export default function UnderstandDial({ active }: { active: number }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const underRef = useRef<HTMLCanvasElement>(null);
  const overRef = useRef<HTMLCanvasElement>(null);
  const orbRef = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(active);
  const [scale, setScale] = useState(0);
  // What the HTML above the canvases shows: which beat, and how far into it (coarse).
  const [beat, setBeat] = useState({ active, t: 0 });

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    const box = boxRef.current;
    const under = underRef.current;
    const over = overRef.current;
    const orbCanvas = orbRef.current;
    if (!box || !under || !over || !orbCanvas) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const slot: OrbSlot = { canvas: orbCanvas, width: 0, height: 0, visible: false, orbs: [] };
    orbSlots.add(slot);
    let s = 1;
    const resize = () => {
      s = box.clientWidth / FRAME.w;
      setScale(s);
      const dpr = Math.min(devicePixelRatio, 2);
      for (const canvas of [under, over]) {
        canvas.width = Math.round(FRAME.w * s * dpr);
        canvas.height = Math.round(FRAME.h * s * dpr);
      }
      slot.width = ORB.r * 2 * 1.4 * s;
      slot.height = slot.width;
    };
    resize();
    const sizer = new ResizeObserver(resize);
    sizer.observe(box);
    let shown = activeRef.current;
    let start = performance.now();
    // Each time it comes into view, the beat starts again from the top.
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !slot.visible) start = performance.now();
        slot.visible = entry.isIntersecting;
      },
      { rootMargin: "120px" },
    );
    seen.observe(box);
    let last = start;
    let pulse = { at: -10, dir: 0 };
    let particles: Particle[] = [];
    let spawned = 0;
    const flashes: { at: number; angle: number }[] = [];
    let head = 0;
    let rolledAt = -1e9;
    // At rest the rings lie flat, facing you; on an event the orb spins once (its rings fanning out, then closing flat again).
    let spinEvent = { at: -10, axis: [0.35, 1, 0.2] as [number, number, number] };
    const SPIN = 1.1;
    const spinNow = (at: number) => {
      if (at - spinEvent.at < SPIN) return;
      spinEvent = { at, axis: [Math.random() * 2 - 1, 0.6 + Math.random(), Math.random() * 2 - 1] };
    };
    /** It takes something in (its dots swell toward it), once any spin is over. */
    const take = (at: number, dir: number) => {
      const when = Math.max(at, spinEvent.at + SPIN);
      if (when - pulse.at > 0.35) pulse = { at: when, dir };
    };
    let lastBeat = { active: -1, t: -1 };
    let frame = 0;

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (!slot.visible) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      // A new point, or the same one played again: from the top, the gradient in the glass rolling once round as it changes.
      if (activeRef.current !== shown || now - start > BEAT_SECONDS * 1000) {
        shown = activeRef.current;
        start = now;
        rolledAt = now;
        particles = [];
        spawned = 0;
        flashes.length = 0;
      }
      const t = reduced ? BEAT_SECONDS * 0.8 : (now - start) / 1000;
      const out = 1 - clamp01((t - (BEAT_SECONDS - 0.5)) / 0.45);
      const dpr = under.width / (FRAME.w * s);
      const k = s * dpr;
      const time = now / 1000;

      // Which way the read head points: it steps to each point in turn, else drifts round.
      if (shown === 0) {
        let to = 0;
        let from = 0;
        let move = 1;
        TRAILS.forEach((trail, j) => {
          const at = 0.4 + j * 2.2;
          if (t >= at) {
            from = j === 0 ? 0 : TRAILS[j - 1].angle;
            to = trail.angle;
            move = ease((t - at) / 0.6);
          }
        });
        head = from + (to - from) * move;
      } else head += dt * (shown === 1 ? 24 : 9);

      // Underneath: the dial, the pool of light, and what streams in.
      const g = under.getContext("2d")!;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, under.width, under.height);
      g.setTransform(k, 0, 0, k, 0, 0);
      const ring = (r: number, stroke: string, fill?: string, width = 1) => {
        g.beginPath();
        for (let a = 0; a <= 96; a++) {
          const p = onDial((a / 96) * 360, r);
          if (a) g.lineTo(p.x, p.y);
          else g.moveTo(p.x, p.y);
        }
        g.closePath();
        if (fill) {
          g.fillStyle = fill;
          g.fill();
        }
        g.strokeStyle = stroke;
        g.lineWidth = width / s;
        g.stroke();
      };
      // The pool of light under the orb, brighter as it takes things in.
      const pulseAge = Math.max(0, time - pulse.at);
      const lit = 0.55 + 0.45 * Math.exp(-pulseAge * 2.2);
      const pool = project(0, 0);
      const grad = g.createRadialGradient(pool.x, pool.y, 0, pool.x, pool.y, 260);
      grad.addColorStop(0, `rgba(${BLUE}, ${0.16 * lit})`);
      grad.addColorStop(1, `rgba(${BLUE}, 0)`);
      g.save();
      g.translate(pool.x, pool.y);
      g.scale(1, Math.cos(TILT));
      g.translate(-pool.x, -pool.y);
      g.fillStyle = grad;
      g.beginPath();
      g.arc(pool.x, pool.y, 260, 0, Math.PI * 2);
      g.fill();
      g.restore();
      // The bezel, the knob and its ring as hairlines only (no fill); no outer hairline.
      ring(300, `rgba(${INK}, 0.07)`);
      ring(220, `rgba(${INK}, 0.08)`);
      ring(196, `rgba(${INK}, 0.12)`);
      // Ticks: 120, every fifth longer; brighter near the read head.
      g.lineCap = "round";
      for (let i = 0; i < 120; i++) {
        const deg = i * 3;
        const long = i % 5 === 0;
        const near = Math.exp(-Math.pow(((((deg - head) % 360) + 540) % 360 - 180) / 10, 2));
        const a = project(Math.sin((deg * Math.PI) / 180) * 356, -Math.cos((deg * Math.PI) / 180) * 356);
        const b = onDial(deg, long ? 376 : 368);
        g.strokeStyle = `rgba(${INK}, ${(long ? 0.5 : 0.24) + 0.4 * near})`;
        g.lineWidth = (long ? 2.2 : 1.6) / s;
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
        g.stroke();
      }
      // Where things crossed the ring: a short blue arc on the hairline, fading.
      for (let f = flashes.length - 1; f >= 0; f--) {
        const age = time - flashes[f].at;
        if (age > 0.8) {
          flashes.splice(f, 1);
          continue;
        }
        g.strokeStyle = `rgba(${BLUE}, ${0.9 * (1 - age / 0.8)})`;
        g.lineWidth = 2.4 / s;
        g.beginPath();
        for (let a = -7; a <= 7; a++) {
          const p = onDial(flashes[f].angle + a, 380);
          if (a > -7) g.lineTo(p.x, p.y);
          else g.moveTo(p.x, p.y);
        }
        g.stroke();
      }
      // The read head: the lens ticks either side, and the indicator in blue.
      [-9, -6, -3, 3, 6, 9].forEach((off, j) => {
        const len = [22, 30, 40, 40, 30, 22][j];
        const a = onDial(head + off, 352);
        const b = onDial(head + off, 352 + len);
        g.strokeStyle = `rgba(${INK}, ${[0.3, 0.45, 0.65, 0.65, 0.45, 0.3][j] * (shown === 0 ? 1 : 0.6)})`;
        g.lineWidth = 2.4 / s;
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
        g.stroke();
      });
      {
        const a = onDial(head, 346);
        const b = onDial(head, 400);
        g.strokeStyle = `rgba(${BLUE}, 1)`;
        g.lineWidth = 3.4 / s;
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
        g.stroke();
      }

      // Research: findings stream in from beyond the dial, under the orb.
      // The research beat opens with a spin.
      if (shown === 1 && t >= 0.15 && t < 0.15 + dt + 0.02) spinNow(time);
      if (shown === 1 && !reduced) {
        while (spawned * 0.3 + 0.3 < Math.min(t, BEAT_SECONDS - 1.6)) {
          particles.push({ born: spawned * 0.3 + 0.3, angle: Math.random() * 360, from: 560 + Math.random() * 90, find: spawned % 4 === 1 ? FINDS[Math.floor(spawned / 4) % FINDS.length] : undefined, crossed: false });
          spawned += 1;
        }
        for (const p of particles) {
          const age = t - p.born;
          const r = p.from - age * 250;
          if (r < 40) continue;
          if (!p.crossed && r < 380) {
            p.crossed = true;
            flashes.push({ at: time, angle: p.angle });
            const at = onDial(p.angle, 380);
            take(time, Math.atan2(at.y - ORB.y, at.x - ORB.x));
          }
          const head_ = onDial(p.angle, r);
          const tail = onDial(p.angle, r + 70);
          const inside = r < 380;
          const fade = clamp01((r - 40) / 160) * clamp01(age / 0.3);
          const trail = g.createLinearGradient(tail.x, tail.y, head_.x, head_.y);
          trail.addColorStop(0, `rgba(${inside ? BLUE : INK}, 0)`);
          trail.addColorStop(1, `rgba(${inside ? BLUE : INK}, ${0.55 * fade})`);
          g.strokeStyle = trail;
          g.lineWidth = 1.4 / s;
          g.beginPath();
          g.moveTo(tail.x, tail.y);
          g.lineTo(head_.x, head_.y);
          g.stroke();
          g.fillStyle = `rgba(${inside ? BLUE : INK}, ${0.9 * fade})`;
          g.beginPath();
          g.arc(head_.x, head_.y, 3.2 * head_.k, 0, Math.PI * 2);
          g.fill();
        }
      }

      // Over the orb: the points on the ring and the lines from them into it; the leaders to the questions; the tags.
      const o = over.getContext("2d")!;
      o.setTransform(1, 0, 0, 1, 0, 0);
      o.clearRect(0, 0, over.width, over.height);
      o.setTransform(k, 0, 0, k, 0, 0);
      o.lineCap = "round";
      const tag = (x: number, y: number, text: string, alpha: number, align: "left" | "right" | "center") => {
        if (alpha <= 0) return;
        o.font = `500 ${13 / Math.max(0.6, s) * Math.min(1, s * 1.15)}px "ABC Diatype", Helvetica, Arial, sans-serif`;
        const w = o.measureText(text).width + 18;
        const h = 22 / Math.max(0.6, s) * Math.min(1, s * 1.15);
        const left = align === "left" ? x : align === "right" ? x - w : x - w / 2;
        o.globalAlpha = alpha;
        o.fillStyle = "#16181d";
        o.beginPath();
        o.roundRect(left, y - h / 2, w, h, h / 2);
        o.fill();
        o.fillStyle = "#fff";
        o.textBaseline = "middle";
        o.fillText(text, left + 9, y + 0.5);
        o.globalAlpha = 1;
      };
      if (shown === 0) {
        TRAILS.forEach((trail, j) => {
          const at = 0.4 + j * 2.2;
          const pop = t - (at + 0.5);
          if (pop < 0) return;
          // Each point lights up with a spin of the orb.
          if (pop < dt + 0.02) spinNow(time);
          const p = onDial(trail.angle, 404);
          const grow = pop < 0.12 ? 1 + 1.2 * (pop / 0.12) : 2.2 - 1.2 * ease((pop - 0.12) / 0.4);
          // The line into the orb, then the orb takes it in.
          const draw_ = ease((pop - 0.1) / 0.6);
          const toward = Math.atan2(p.y - ORB.y, p.x - ORB.x);
          const end = { x: ORB.x + Math.cos(toward) * ORB.r * 0.52, y: ORB.y + Math.sin(toward) * ORB.r * 0.52 };
          const ex = p.x + (end.x - p.x) * draw_;
          const ey = p.y + (end.y - p.y) * draw_;
          const line = o.createLinearGradient(p.x, p.y, end.x, end.y);
          line.addColorStop(0, `rgba(${INK}, ${0.7 * out})`);
          line.addColorStop(0.7, `rgba(${INK}, ${0.55 * out})`);
          line.addColorStop(1, `rgba(${BLUE}, 0)`);
          o.strokeStyle = line;
          o.lineWidth = 1.3 / s;
          o.beginPath();
          o.moveTo(p.x, p.y);
          o.lineTo(ex, ey);
          o.stroke();
          if (draw_ >= 1 && time - pulse.at > 1 && pop < 1.4) take(time, toward);
          o.fillStyle = `rgba(${BLUE}, ${out})`;
          o.beginPath();
          o.arc(p.x, p.y, 4.5 * grow * p.k, 0, Math.PI * 2);
          o.fill();
          const right = p.x >= CENTER.x;
          tag(p.x + (right ? 16 : -16), p.y, trail.label, ease((pop - 0.35) / 0.3) * out, right ? "left" : "right");
        });
      }
      if (shown === 1) {
        for (const p of particles) {
          if (!p.find || p.crossed) continue;
          const r = p.from - (t - p.born) * 250;
          const at = onDial(p.angle, r);
          const right = at.x >= CENTER.x;
          tag(at.x + (right ? 12 : -12), at.y - 14, p.find, clamp01((t - p.born) / 0.3) * clamp01((r - 380) / 60), right ? "left" : "right");
        }
      }
      if (shown === 2) {
        QUESTIONS.forEach((q, j) => {
          // A spin first, then the question comes out of the ring.
          const spinAt = 0.4 + j * 2.1;
          if (t >= spinAt && t - spinAt < dt + 0.02) spinNow(time);
          const pop = t - (spinAt + SPIN);
          if (pop < 0) return;
          const toward = Math.atan2(q.y - ORB.y, q.x - ORB.x);
          // From the ring of dots inside the glass, which swells toward it as it pops.
          const from = { x: ORB.x + Math.cos(toward) * ORB.r * 0.86, y: ORB.y + Math.sin(toward) * ORB.r * 0.86 };
          const drawn = ease(pop / 0.35);
          o.strokeStyle = `rgba(${INK}, ${0.45 * out})`;
          o.lineWidth = 1.2 / s;
          o.beginPath();
          o.moveTo(from.x, from.y);
          o.lineTo(from.x + (q.x - from.x) * drawn, from.y + (q.y - from.y) * drawn);
          o.stroke();
          o.fillStyle = `rgba(${BLUE}, ${out})`;
          o.beginPath();
          o.arc(from.x, from.y, 3, 0, Math.PI * 2);
          o.fill();
          if (pop < 0.08 && time - pulse.at > 0.5) take(time - 0.15, toward);
        });
      }

      // The orb, at the middle of its own canvas; its dots swell toward whatever it takes in.
      const pulseT = (time - pulse.at) / 0.8;
      // Flat at rest; on an event, one full turn, eased in and out, the rings fanned out midway.
      const spinP = clamp01((time - spinEvent.at) / SPIN);
      const spinning = spinP > 0 && spinP < 1 && !reduced;
      const eased = spinP < 0.5 ? 4 * spinP ** 3 : 1 - Math.pow(-2 * spinP + 2, 3) / 2;
      const orb: Placed = { x: slot.width / 2, y: slot.height / 2, z: ORB.r * s * 2, radius: ORB.r * s, arcs: 0, spin: turn(spinEvent.axis, spinning ? eased * Math.PI * 2 : 0), look: 0, seek: 0, found: 0, blue: 0, spread: spinning ? Math.pow(Math.sin(Math.PI * spinP), 0.7) : 0, pulse: pulseT > 0 && pulseT < 1 ? pulseT : 0, pulseDir: pulse.dir };
      slot.orbs = [orb];
      // Between beats, one full repeat of the gradient, eased in and out (so it ends as it began).
      const roll = clamp01((now - rolledAt) / 1400);
      slot.cycle = reduced ? 0 : roll < 1 ? (roll < 0.5 ? 4 * roll ** 3 : 1 - Math.pow(-2 * roll + 2, 3) / 2) : 0;

      // The HTML (questions, caption) only needs to know the beat and the time, coarsely.
      const coarse = Math.floor(t * 10) / 10;
      if (shown !== lastBeat.active || coarse !== lastBeat.t) {
        lastBeat = { active: shown, t: coarse };
        setBeat(lastBeat);
      }
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      sizer.disconnect();
      seen.disconnect();
      orbSlots.delete(slot);
    };
  }, []);

  const out = beat.t < BEAT_SECONDS - 0.5;
  return (
    <div ref={boxRef} className={styles.dial} style={{ aspectRatio: `${FRAME.w} / ${FRAME.h}` }} aria-hidden="true">
      <canvas ref={underRef} className={styles.layer} />
      <canvas
        ref={orbRef}
        className={styles.orb}
        style={{ left: `${(ORB.x / FRAME.w) * 100}%`, top: `${(ORB.y / FRAME.h) * 100}%`, width: `${((ORB.r * 2 * 1.4) / FRAME.w) * 100}%` }}
      />
      <canvas ref={overRef} className={styles.layer} />
      {/* Guidance: the questions, popping out of the orb in turn. */}
      {QUESTIONS.map((q, j) => (
        <p
          key={q.text}
          className={styles.question}
          data-side={q.side > 0 ? "right" : "left"}
          data-in={(beat.active === 2 && beat.t >= 0.4 + j * 2.1 + 1.1 + 0.2 && out) || undefined}
          style={{ left: `${(q.x / FRAME.w) * 100}%`, top: `${(q.y / FRAME.h) * 100}%`, fontSize: scale ? Math.max(12, 15 * Math.min(1, scale * 1.1)) : undefined }}
        >
          <i>?</i>
          <span>{q.text}</span>
        </p>
      ))}
      {/* What it is doing, under the dial. */}
      <p className={styles.caption} data-in={out || undefined} style={{ ["--caption-top" as string]: `${(ORB.y / FRAME.h) * 100}%`, ["--caption-width" as string]: `${((ORB.r * 1.3) / FRAME.w) * 100}%` }}>
        <span key={`${beat.active}-${thinking(beat.active, beat.t).replace(/[\d,]/g, "")}`}>{thinking(beat.active, beat.t)}…</span>
      </p>
    </div>
  );
}
