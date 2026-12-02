/** Seconds. Nothing leaves the page; the graph is traced over and the trials marked, again and again. */
export const LOOP = 16;

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};

const TRACE = { start: 1, seconds: 3.6, hold: 3.4 };
/** The part of the graph picked out in black, from tail to head, in points along it. */
export function traceAt(time: number, points: number) {
  const leaves = TRACE.start + TRACE.seconds + TRACE.hold;
  return {
    head: ease((time - TRACE.start) / TRACE.seconds) * (points - 1),
    tail: ease((time - leaves) / TRACE.seconds) * (points - 1),
  };
}

export const checkTime = (trial: number) => 3 + 1.3 * trial;
/** How much of the trial marks is there. */
export const marks = (time: number) => 1 - ease((time - 13.4) / 1.4);

/** Numbers that stir: where they stand, as they read now, and what they read as the days go by. */
export const LIVE = [
  { area: "records", find: "2,481", values: ["2,481", "2,482", "2,484", "2,485"], every: 5.3 },
  { area: "genes", find: "9.2", values: ["9.2", "9.3", "9.2", "9.1"], every: 4.7 },
  { area: "labs", find: "9.8", values: ["9.8", "9.9", "9.8", "9.7"], every: 3.1 },
  { area: "labs", find: "31", values: ["31", "32", "31", "30"], every: 4.1 },
  { area: "labs", find: "0.9", values: ["0.9", "1.0", "0.9", "0.8"], every: 6.1 },
  { area: "labs", find: "12.9", values: ["12.9", "13.0", "12.9", "12.8"], every: 3.7 },
  { area: "literature", find: "312", values: ["312", "313", "314", "315"], every: 4.3 },
  { area: "trials", find: "5,721", values: ["5,721", "5,722", "5,720", "5,723"], every: 2.9 },
];
const CHANGE = 0.55;

/** What a number reads, what it read before, and how far it has come from one to the other. */
export function valueAt(index: number, time: number) {
  const { values, every } = LIVE[index];
  const turn = Math.max(0, time - 1.5 - index * 0.6) / every;
  const step = Math.floor(turn);
  const pick = (n: number) => values[((n % values.length) + values.length) % values.length];
  return { now: pick(step), before: step > 0 ? pick(step - 1) : pick(0), change: step > 0 ? ease(((turn - step) * every) / CHANGE) : 1 };
}
