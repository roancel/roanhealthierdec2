export interface EntranceSettings {
  seconds: number;
  stagger: number;
  startScale: number;
  snap: number;
  spinIn: number;
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Bursts away and brakes; the higher the snap, the more of it happens at once. */
const burst = (t: number, snap: number) => (1 - 2 ** (-snap * clamp(t))) / (1 - 2 ** -snap);

/** How far sphere `i` has appeared, `time` seconds in. Its scale, opacity and color all are this one number. */
export function appear(time: number, i: number, s: EntranceSettings) {
  return burst((time - i * s.stagger) / s.seconds, s.snap);
}

/**
 * Turns the ring still has to make before it is down to its ordinary motion. The whole ring moves as
 * one, so circles keep their spacing however fast it goes.
 */
export function spinLeft(time: number, count: number, s: EntranceSettings) {
  const whole = s.seconds + (count - 1) * s.stagger;
  // Softer than the circles' own burst, so the late ones are still swept along.
  return (s.spinIn / 360) * (1 - clamp(time / whole)) ** 4;
}
