import type { Settings } from "./settings";
import { MAX_BARS } from "./limits";

const TAU = Math.PI * 2;
const smooth = (t: number) => t * t * (3 - 2 * t);
const ease = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-dt * rate));
/** A different, steady wander for every number. */
const wander = (i: number, t: number) => 0.5 + 0.5 * Math.sin(t * (1.1 + ((i * 7) % 5) * 0.27) + i * 2.4) * Math.sin(t * (0.7 + ((i * 3) % 4) * 0.21) + i);

export interface LineState {
  heading: number;
  under: number;
  bars: number[];
}
export const newLines = (): LineState => ({ heading: 0, under: 0, bars: new Array(MAX_BARS * 2).fill(0) });

/** What a part that turns has turned to. */
function turning(move: string, time: number, seconds: number, amount: number, way: number, heading: number) {
  const t = time / seconds;
  if (move === "spin") return t * TAU * way;
  if (move === "sway") return Math.sin(t * TAU) * amount * Math.PI * 0.5 * way;
  if (move === "heading") return heading;
  // A quarter at most, held, and then the next.
  if (move === "step") return (Math.floor(t) + smooth(Math.min(1, (t - Math.floor(t)) / 0.35))) * amount * Math.PI * 0.5 * way;
  return 0;
}

/** Moves the lines of one reticle on. `ink` is how much type lies under a place in it, in radii. */
export function moveLines(state: LineState, time: number, dt: number, velocity: { x: number; y: number }, s: Settings, ink: (x: number, y: number) => number) {
  const { motion, shape } = s;
  const m = { ...motion, arcSeconds: motion.arcSeconds / motion.speed, tickSeconds: motion.tickSeconds / motion.speed, barSeconds: motion.barSeconds / motion.speed };
  const way = m.reverse ? -1 : 1;
  if (Math.hypot(velocity.x, velocity.y) > 4) {
    const to = Math.atan2(velocity.y, velocity.x);
    const turn = ((((to - state.heading + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
    state.heading += turn * (1 - Math.exp(-dt * 4));
  }
  if (m.arcs === "read type" || m.ticks === "read type") {
    let sum = 0;
    for (let i = 0; i < 24; i++) sum += ink(Math.cos(i * 2.4) * Math.sqrt((i + 0.5) / 24) * 0.8, Math.sin(i * 2.4) * Math.sqrt((i + 0.5) / 24) * 0.8);
    state.under = ease(state.under, Math.min(1, (sum / 24) * 3.2), 7, dt);
  }

  const beat = (seconds: number) => 0.5 - 0.5 * Math.cos((time / seconds) * TAU);
  let sweep = (shape.arcSweep * Math.PI) / 360;
  if (m.arcs === "breathe") sweep *= 1 - m.arcAmount * beat(m.arcSeconds);
  if (m.arcs === "read type") sweep *= 1 - m.arcAmount + m.arcAmount * 2.2 * state.under;
  // The upper right one leads, so that is what points.
  const arc = turning(m.arcs, time, m.arcSeconds, m.arcAmount, way, state.heading + Math.PI / 4);

  let [from, to] = [Math.min(shape.tickFrom, shape.tickTo), Math.max(shape.tickFrom, shape.tickTo)];
  const tick = turning(m.ticks, time, m.tickSeconds, m.tickAmount, way, state.heading + Math.PI / 2);
  if (m.ticks === "pulse") {
    const shift = (to - from) * m.tickAmount * beat(m.tickSeconds);
    [from, to] = [Math.max(0, from - shift), to - shift];
  }
  if (m.ticks === "read type") from = Math.max(0.05, to - (to - from) * (1 - m.tickAmount + m.tickAmount * 2.4 * state.under));

  const count = Math.round(shape.barCount);
  const t = time / m.barSeconds;
  for (let side = 0; side < 2; side++) for (let i = 0; i < count; i++) {
    const at = side * MAX_BARS + i;
    let tall = 1;
    if (m.bars === "wave") tall = 1 + m.barAmount * Math.sin((t * way - i / Math.max(4, count)) * TAU);
    if (m.bars === "equalizer") tall = 1 - m.barAmount + m.barAmount * 2.6 * wander(at, t * TAU);
    if (m.bars === "breathe") tall = 1 - m.barAmount * beat(m.barSeconds);
    if (m.bars === "scan") {
      const head = ((((t * way) % 1) + 1) % 1) * (count + 2) - 1;
      tall = 1 - m.barAmount * 0.5 + m.barAmount * 2.4 * Math.exp(-((i - head) ** 2) * 1.3);
    }
    if (m.bars === "read type") tall = 1 - m.barAmount * 0.8 + m.barAmount * 3.4 * ink((side ? -1 : 1) * (shape.barFrom + shape.barGap * i), 0);
    // What reads is quick to rise and slow to fall, as a needle is.
    const target = Math.max(0.02, tall) * shape.barHeight;
    const rate = m.bars === "read type" ? (target > state.bars[at] ? 16 : 6) : 24;
    state.bars[at] = state.bars[at] ? ease(state.bars[at], target, rate, dt) : target;
  }
  return { arcs: [arc, sweep, shape.arcRadius, shape.ringGap], ticks: [tick, from, to, shape.centerSize] };
}
