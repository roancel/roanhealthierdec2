import { createSettingsKit } from "../settings-kit";

type Dial = [number, number, number, number];

/** Lengths are for a window 1728 wide, and follow its size. */
export function mountControls(onReplay: () => void = () => {}) {
  /** First in the panel: light or dark, for the whole page. */
  const mode = createSettingsKit("Mode", {
    dark: false,
  }, "reticle-flat-mode-1");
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
  }, "reticle-flat-reticles-5");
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
  }, "reticle-flat-dial-5");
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
  return { mode, accent, reticles, lens, dial, page, dark, entrance };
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
