/** How finely to draw and trace, best first. Outlines are cut at `display`; light inside the glass at `trace`. */
export const LEVELS = [
  { display: 1, trace: 1, samples: 4 },
  { display: 0.9, trace: 0.8, samples: 2 },
  { display: 0.75, trace: 0.65, samples: 2 },
  { display: 0.65, trace: 0.5, samples: 1 },
  { display: 0.5, trace: 0.4, samples: 1 },
];

/** Frames slower than this step the quality down. */
const SLOW = 1 / 52;
/** Frames faster than this may step it back up. */
const FAST = 1 / 57;

/** Steps quality down until the browser keeps up, and only rarely tries a higher level again. */
export function createAdaptiveQuality() {
  let level = 0;
  let best = 0;
  let pace = 1 / 60;
  let settled = 0;
  return {
    get level() {
      return LEVELS[level];
    },
    /** Reports a frame; true when the level has changed. */
    frame(dt: number) {
      pace += (dt - pace) * 0.1;
      settled += dt;
      if (settled < 0.6) return false;
      if (pace > SLOW && level < LEVELS.length - 1) {
        // Far behind, skip a level rather than stutter through it.
        level = Math.min(LEVELS.length - 1, level + (pace > SLOW * 1.6 ? 2 : 1));
        // What was too slow stays too slow: do not flicker between the two.
        best = level;
      } else if (pace < FAST && level > 0 && settled > (level > best ? 4 : 15)) {
        // A level that failed is worth another try once things have long been calm: it may have been a passing load.
        level--;
        best = Math.min(best, level);
      } else return false;
      settled = 0;
      pace = 1 / 60;
      return true;
    },
    /** A new size or a new scene deserves a fresh try. */
    reset() {
      best = 0;
      settled = 0;
      pace = 1 / 60;
    },
  };
}
