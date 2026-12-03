import { createSettingsKit } from "../settings-kit";

type Dial = [number, number, number, number];

/** Lengths are for a window 1728 wide, and follow its size. */
export function mountControls(onReplay: () => void = () => {}) {
  /** First in the panel: light or dark, for the whole page. */
  const mode = createSettingsKit("Mode", {
    dark: false,
  }, "reticle-flat-mode-1");
  /** Each reticle a frosted globe, mirroring one landscape all round the page (frosted sky going pink at the horizon, a sun, water lit by the sunset, dark ground) as seen from where it is, on a slate sky. Off, the flat look as it was. */
  const glass = createSettingsKit("Glass", {
    on: true,
    /** The sky, at its top and its bottom. */
    skyTop: "#0f1339",
    skyBottom: "#7782b0",
    phone: "#fdfdfb",
    /** The research outside the globes, and the ticks and words. */
    research: "#eceae4",
    tick: "#ffffff",
    words: "#f2f2f0",
    /** What passes through the inside of each globe: added on as light, so it is bright against anything. */
    through: "#ffffff",
    throughOpacity: [1, 0, 1, 0.01] as Dial,
    frost: "#6a7699",
    /** How much the frost hides what is behind it. */
    frosting: [0.6, 0, 1, 0.01] as Dial,
    /** The dark ground. */
    pool: "#0d0e17",
    glow: "#f2dfe6",
    glowing: [0.9, 0, 1.5, 0.01] as Dial,
    /** How far the pink haze reaches up the sky from the horizon, the smaller the further. */
    reach: [3.2, 0.5, 15, 0.1] as Dial,
    /** The water lit by the sunset, just below the horizon: from far down up to the horizon, inner to outer. Its depth in degrees. */
    edgeInner: "#d62a2a",
    edgeMiddle: "#ff8a1e",
    edgeOuter: "#ffd76a",
    edgeWidth: [38, 5, 90, 1] as Dial,
    edgeStrength: [0.9, 0, 1, 0.01] as Dial,
    /** The bright line at its edge. */
    rim: [0.24, 0, 1, 0.01] as Dial,
    /** How much the glass magnifies what is behind it in the middle; it squeezes it toward the rim. */
    magnify: [1.5, 1, 3, 0.01] as Dial,
    /** The landscape: how high the horizon sits, in degrees, and how uneven the land along it is. */
    horizon: [-30, -60, 30, 0.5] as Dial,
    ridge: [0, 0, 1, 0.01] as Dial,
    /** The sun: which way round from straight into the page, in degrees, how high, and how big. */
    sunAngle: [36, -180, 180, 1] as Dial,
    sunHeight: [-1, -10, 80, 0.5] as Dial,
    sunSize: [14, 2, 60, 0.5] as Dial,
    /** How far the viewer stands from the page, in window heights: nearer, the more each globe shows it from its own angle as it moves. */
    viewer: [1.6, 0.5, 6, 0.05] as Dial,
    /** How far off the landscape is, in window heights: nearer, the more it slides by as a globe goes. */
    distance: [6, 1, 40, 0.5] as Dial,
  }, "reticle-flat-glass-4");
  /** The one accent, as hue, saturation and lightness: the reticles, the data, logos, phones and lines. Lightness in dark mode is its own. */
  const accent = createSettingsKit("Accent", {
    hue: [212, 0, 360, 1] as Dial,
    saturation: [100, 0, 100, 1] as Dial,
    lightness: [55, 0, 100, 1] as Dial,
    darkLightness: [62, 0, 100, 1] as Dial,
  }, "reticle-flat-accent-1");
  const reticles = createSettingsKit("Reticles", {
    count: [2, 1, 4, 1] as Dial,
    /** Across, at 1728 wide: each move it takes a new size between these. */
    smallest: [240, 100, 600, 1] as Dial,
    largest: [420, 150, 700, 1] as Dial,
    /** Seconds a move takes, for a move of about four of its sizes. */
    seconds: [1.5, 0.3, 4, 0.05] as Dial,
    /** How slowly it gathers pace, and how sharply it comes in. */
    easeIn: [0.75, 0, 1, 0.01] as Dial,
    easeOut: [0.05, 0, 1, 0.01] as Dial,
    /** Seconds between one setting off and the next, when they all go. */
    stagger: [0.12, 0, 1, 0.01] as Dial,
    /** Whole extra turns the needle sweeps on a move, beyond the way round to where it rests. */
    spin: [0, 0, 3, 1] as Dial,
    /** How far the ticks draw in while it moves. */
    contract: [0.7, 0, 1, 0.01] as Dial,
    /** Two of them: one each side of the phone, one from the big end of the sizes and one from the small. */
    pair: true,
    /** How much of the size range each end takes: smaller, the more they differ. */
    contrast: [0.3, 0.05, 0.5, 0.01] as Dial,
  }, "reticle-flat-reticles-6");
  /** What shows through: the research, clear in the middle and fading toward its edge. */
  const lens = createSettingsKit("Lens", {
    ink: "#000000",
    opacity: [0.8, 0, 1, 0.01] as Dial,
    /** How far out it shows, as a share of the disc. */
    reveal: [1, 0.3, 1.4, 0.01] as Dial,
    /** Where it starts to fade, as a share of that. */
    sharp: [0.5, 0, 1, 0.01] as Dial,
  }, "reticle-flat-lens-2");
  const dial = createSettingsKit("Dial", {
    ticks: [120, 24, 240, 1] as Dial,
    tick: "#000000",
    strength: [0.45, 0, 1, 0.01] as Dial,
    /** How much the ticks reach out toward the needle, and over how many degrees either side. */
    swell: [1, 0, 2, 0.01] as Dial,
    spread: [9, 2, 30, 0.5] as Dial,
    labels: true,
    /** The clear gap between the glass and where the ticks start: they reach outward from there. */
    gap: [10, 0, 40, 0.5] as Dial,
  }, "reticle-flat-dial-6");
  const page = createSettingsKit("Page", {
    page: "#f8f8f7",
    phone: "#ffffff",
    /** How big the phone is, against how it was drawn. */
    phoneSize: [0.86, 0.6, 1.1, 0.01] as Dial,
    /** How big the research is set, against the window. */
    size: [1.2, 1, 2.2, 0.01] as Dial,
  }, "reticle-flat-page-6");
  /** The colours in dark mode. */
  const dark = createSettingsKit("Dark", {
    page: "#0b0b0c",
    phone: "#161617",
    research: "#ecebe6",
    tick: "#ffffff",
    words: "#f2f2f0",
  }, "reticle-flat-dark-4", true);
  /** How the research comes in on load, as on Reticles · Phone (saved): straight toward the reader, very quickly, then the last of the way very slowly. */
  const entrance = createSettingsKit("Entrance", {
    replay: { type: "action" as const, label: "Replay" },
    startSize: [0.6, 0.1, 1.5, 0.01] as Dial,
    hold: [0, 0, 6, 0.05] as Dial,
    seconds: [3, 0.3, 8, 0.05] as Dial,
    quick: [26, 1, 40, 0.5] as Dial,
    slow: [0.22, 0, 1, 0.01] as Dial,
    fadeIn: [0.15, 0.05, 6, 0.05] as Dial,
  }, "reticle-flat-entrance-1", true, (action) => {
    if (action === "replay") onReplay();
  });
  return { mode, glass, accent, reticles, lens, dial, page, dark, entrance };
}

export type Dials = ReturnType<typeof mountControls>;

/** The accent as hex, from the Accent panel, for the mode the page is in. */
export function accentHex(dials: Dials) {
  const a = dials.accent.values;
  const h = a.hue / 360, s = a.saturation / 100, l = (dials.mode.values.dark ? a.darkLightness : a.lightness) / 100;
  const k = (n: number) => (n + h * 12) % 12;
  const f = (n: number) => l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return "#" + [0, 8, 4].map((n) => Math.round(f(n) * 255).toString(16).padStart(2, "0")).join("");
}
