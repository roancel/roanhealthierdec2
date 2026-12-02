interface Entrance {
  startSize: number;
  hold: number;
  seconds: number;
  quick: number;
  slow: number;
}

const STEPS = 200;

/** Straight in toward the reader: very quickly, then the last of the way very slowly, never past its place. */
export function entranceFrames(e: Entrance): Keyframe[] {
  const total = e.hold + e.seconds;
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS;
    const part = Math.min(1, Math.max(0, (t * total - e.hold) / e.seconds));
    const rush = (1 - 2 ** (-e.quick * part)) / (1 - 2 ** -e.quick);
    const arrived = rush * (1 - e.slow) + (1 - (1 - part) ** 3) * e.slow;
    return { offset: t, transform: `scale(${(e.startSize + (1 - e.startSize) * arrived).toFixed(5)})` };
  });
}
