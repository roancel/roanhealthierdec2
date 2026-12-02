/**
 * The motion from the Figma frame "12 Dial · read → search → pinpoint (logo in/out)",
 * played back exactly: its keyframes, times and easing curves, on its 12.6 second loop.
 * The logo shrinks away, the dial comes in, its read head steps round reading the case,
 * spins searching, three trails appear, it pinpoints one, a check pops out, and the
 * dial goes as the logo returns.
 */

type Ease = "linear" | "easeInOut" | [number, number, number, number];
interface Track {
  values: number[];
  times: number[];
  ease: Ease[];
}

export const DIAL_SECONDS = 12.6;

/** A CSS-style cubic bezier, as a function of x. */
function bezier([x1, y1, x2, y2]: [number, number, number, number]) {
  const at = (a: number, b: number, t: number) => 3 * a * (1 - t) ** 2 * t + 3 * b * (1 - t) * t * t + t ** 3;
  return (x: number) => {
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < x) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}
const EASES = new Map<string, (x: number) => number>();
function easeFn(e: Ease) {
  if (e === "linear") return (x: number) => x;
  const curve: [number, number, number, number] = e === "easeInOut" ? [0.42, 0, 0.58, 1] : e;
  const key = curve.join(",");
  if (!EASES.has(key)) EASES.set(key, bezier(curve));
  return EASES.get(key)!;
}

function sample({ values, times, ease }: Track, u: number) {
  if (u <= times[0]) return values[0];
  for (let k = 1; k < times.length; k++) {
    if (u <= times[k]) {
      const span = times[k] - times[k - 1];
      const x = span > 0 ? (u - times[k - 1]) / span : 1;
      return values[k - 1] + (values[k] - values[k - 1]) * easeFn(ease[k - 1] ?? "linear")(x);
    }
  }
  return values[values.length - 1];
}

const E: Ease = [0.16, 1, 0.3, 1]; // out, quick
const IN: Ease = [0.7, 0, 0.84, 0]; // in, quick
const POP: Ease = [0.45, 1.45, 0.8, 1]; // a little past, and back
const L: Ease = "linear";
const IO: Ease = "easeInOut";

const track = (values: number[], times: number[], ease: Ease[]): Track => ({ values, times, ease });
const label = (inAt: number, shown: number, scaled: number, outFrom: number, outAt: number) => ({
  opacity: track([0, 0, 1, 1, 0, 0], [0, inAt, shown, outFrom, outAt, 1], [L, E, L, IN, L]),
  scale: track([0.94, 0.94, 1, 1, 0.97, 0.97], [0, inAt, scaled, outFrom, outAt, 1], [L, E, L, IN, L]),
});
const trail = (inAt: number, shown: number, scaled: number, settled: number) => ({
  opacity: track([0, 0, 1, 1, 0.25, 0.25, 0, 0], [0, inAt, shown, 0.6349, 0.6667, 0.8175, 0.8413, 1], [L, E, L, IO, L, IO, L]),
  scale: track([1, 1, 2.2, 1, 1, 0.5, 0.5], [0, inAt, scaled, settled, 0.8175, 0.8413, 1], [L, E, IO, L, IN, L]),
});

const TRACKS = {
  dialOpacity: track([0, 0, 1, 1, 0, 0], [0, 0.119, 0.1667, 0.8532, 0.8968, 1], [L, IO, L, IN, L]),
  dialScale: track([0.96, 0.96, 1, 1, 0.96, 0.96], [0, 0.119, 0.1825, 0.8532, 0.8968, 1], [L, E, L, IN, L]),
  emblem: track([0, 0, 1, 1, 0, 0, 1, 1], [0, 0.1349, 0.1548, 0.1706, 0.1905, 0.8333, 0.8532, 1], [L, IO, L, IN, L, E, L]),
  head: track(
    [0, 0, 45, 45, 90, 90, 135, 135, 180, 180, 225, 225, 270, 270, 315, 315, 360, 360, 1080, 1140, 1140, 1440, 1440],
    [0, 0.1587, 0.1762, 0.1845, 0.202, 0.2103, 0.2278, 0.2361, 0.2536, 0.2619, 0.2794, 0.2877, 0.3052, 0.3135, 0.331, 0.3393, 0.3567, 0.3651, 0.5556, 0.6508, 0.8571, 0.9524, 1],
    [L, E, L, E, L, E, L, E, L, E, L, E, L, E, L, E, L, L, E, L, IN, L],
  ),
  radiusOpacity: track([0, 0, 1, 1, 0, 0], [0, 0.5556, 0.5833, 0.8175, 0.8413, 1], [L, IO, L, IO, L]),
  radiusAngle: track([0, 0, 60, 60, 0, 0], [0, 0.5556, 0.6508, 0.857, 0.8571, 1], [L, E, L, L, L]),
  trail60: {
    opacity: track([0, 0, 1, 1, 0, 0], [0, 0.3794, 0.3905, 0.8175, 0.8413, 1], [L, E, L, IO, L]),
    scale: track([1, 1, 2.2, 1, 1, 1.6, 1.6, 0.5, 0.5], [0, 0.3794, 0.3889, 0.4286, 0.6508, 0.6746, 0.8175, 0.8413, 1], [L, E, IO, L, E, L, IN, L]),
  },
  trail150: trail(0.4032, 0.4143, 0.4127, 0.4524),
  trail250: trail(0.4296, 0.4407, 0.4391, 0.4788),
  checkOpacity: track([0, 0, 1, 1, 0, 0], [0, 0.6508, 0.6627, 0.8095, 0.8333, 1], [L, E, L, IN, L]),
  checkScale: track([0.3, 0.3, 1, 1, 0.7, 0.7], [0, 0.6508, 0.6905, 0.8095, 0.8333, 1], [L, POP, L, IN, L]),
  markOpacity: track([0, 0, 1, 1], [0, 0.6667, 0.6825, 1], [L, E, L]),
  markRotate: track([-12, -12, 0, 0], [0, 0.6667, 0.7024, 1], [L, E, L]),
  markScale: track([0.4, 0.4, 1, 1], [0, 0.6667, 0.7024, 1], [L, POP, L]),
  logoOpacity: track([1, 1, 0, 0, 1, 1], [0, 0.1429, 0.1587, 0.873, 0.8849, 1], [L, IO, L, IO, L]),
  logoScale: track([1, 1, 0.36, 0.36, 1, 1], [0, 0.0635, 0.119, 0.9008, 0.9563, 1], [L, E, L, E, L]),
  labels: [
    { title: "Reading the case", note: "Pathology · genomics · imaging", ...label(0.1865, 0.2143, 0.2222, 0.3532, 0.3675) },
    { title: "Searching oncology", note: "48,210 papers · 2,936 trials", ...label(0.369, 0.3968, 0.4048, 0.5476, 0.5619) },
    { title: "Pinpointing", note: "3 trails → 1 match", ...label(0.5635, 0.5913, 0.5992, 0.6508, 0.6651) },
    { title: "EGFR-targeted therapy", note: "2 matched clinical trials", ...label(0.6706, 0.6984, 0.7063, 0.8175, 0.8317) },
  ],
};

export const DIAL_LABELS = TRACKS.labels.map(({ title, note }) => ({ title, note }));

/** Everything about the dial at a moment, t in seconds. */
export function dialAt(t: number) {
  const u = (((t % DIAL_SECONDS) + DIAL_SECONDS) % DIAL_SECONDS) / DIAL_SECONDS;
  const s = (tr: Track) => sample(tr, u);
  return {
    dialOpacity: s(TRACKS.dialOpacity),
    dialScale: s(TRACKS.dialScale),
    emblem: s(TRACKS.emblem),
    head: s(TRACKS.head),
    radiusOpacity: s(TRACKS.radiusOpacity),
    radiusAngle: s(TRACKS.radiusAngle),
    trailOpacity: [s(TRACKS.trail60.opacity), s(TRACKS.trail150.opacity), s(TRACKS.trail250.opacity)],
    trailScale: [s(TRACKS.trail60.scale), s(TRACKS.trail150.scale), s(TRACKS.trail250.scale)],
    checkOpacity: s(TRACKS.checkOpacity),
    checkScale: s(TRACKS.checkScale),
    markOpacity: s(TRACKS.markOpacity),
    markRotate: s(TRACKS.markRotate),
    markScale: s(TRACKS.markScale),
    logoOpacity: s(TRACKS.logoOpacity),
    logoScale: s(TRACKS.logoScale),
    labels: TRACKS.labels.map((l) => ({ opacity: s(l.opacity), scale: s(l.scale) })),
  };
}
