/** Share of full resolution to trace at while the ring moves. */
const STEPS = [1, 0.8, 0.65, 0.5, 0.4, 0.3];
const SLOW = 1 / 50;

/** Steps the traced resolution down until frames keep up, and only rarely tries a higher one again. */
export function createAdaptiveResolution() {
  let level = 2;
  let best = 0;
  let pace = 1 / 60;
  let settled = 0;
  return {
    get scale() {
      return STEPS[level];
    },
    frame(dt: number) {
      pace += (dt - pace) * 0.12;
      settled += dt;
      if (settled < 0.5) return;
      if (pace > SLOW && level < STEPS.length - 1) {
        level++;
        // What was too slow stays too slow: do not flicker between the two.
        best = level;
      } else if (pace < 1 / 57 && level > best && settled > 2) {
        level--;
      } else return;
      settled = 0;
      pace = 1 / 60;
    },
    /** A new size or a new scene deserves a fresh try. */
    reset() {
      best = 0;
      settled = 0;
      pace = 1 / 60;
    },
  };
}
