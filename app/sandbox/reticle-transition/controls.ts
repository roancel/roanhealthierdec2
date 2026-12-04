import { createSettingsKit } from "../settings-kit";

type Dial = [number, number, number, number];

/** The colours a line runs through after the ink, toward where it fades out: neighbours, so it shades rather than spots. */
export const PALETTES: Record<string, string[]> = {
  "Healthier orange": ["#6b3a00", "#b96d00", "#f0a81c", "#fbdca0"],
  "Healthier blue": ["#003f93", "#1479ff", "#94c2ff"],
  "Blue to violet": ["#1a2f8a", "#2f5bea", "#5a6cf0", "#b3b9ff"],
  "Violet": ["#2a1a6e", "#4b3bd6", "#7d6cf2", "#d2caff"],
  "Deep sea": ["#06305c", "#1265d8", "#3a9fd8", "#c2e6f0"],
  "Graphite": ["#2e2e2e", "#7a7a7a", "#d6d6d6"],
};
const NAMES = [...Object.keys(PALETTES), "Custom"];

/** Lengths are in screen heights unless said otherwise. */
export function mountTransitionControls() {
  const lines = createSettingsKit("Lines", {
    /** Gap between lines, at 1728 wide. Every line is drawn the same width throughout. */
    spacing: [16, 6, 40, 1] as Dial,
    weight: [1, 0.5, 2, 0.1] as Dial,
    palette: { type: "select", options: NAMES, default: "Healthier blue" },
    ink: "#000000",
    /** The ink in dark mode, which the hero above sets. */
    darkInk: "#ffffff",
    /** Under a glass hero: one colour, white, shading out by opacity alone. */
    glassInk: "#ffffff",
    /** Used when the palette is Custom: from the ink outward, and up to four. */
    first: "#003f93",
    second: "#1479ff",
    third: "#5a6cf0",
    fourth: "#c4ccff",
  }, "reticle-transition-lines-7");
  const motion = createSettingsKit("Slide", {
    /** How many screens of scrolling the sweep takes, from when the lines first show. */
    length: [1.7, 1.2, 4, 0.05] as Dial,
    /** The most of the screen the colour ever covers, top to bottom. */
    cover: [0.55, 0.2, 0.85, 0.01] as Dial,
    /** How far the middle lags the edges. Negative and the middle leads. */
    arc: [0.3, -0.6, 0.8, 0.01] as Dial,
    /** How much the sweep gathers and settles. */
    ease: [0.5, 0, 1, 0.01] as Dial,
    /** How far the colours run along each line, as a share of the screen. */
    gradient: [0.45, 0.1, 0.85, 0.01] as Dial,
    /** A slow ripple across the lines, moving as you scroll. */
    wave: [0.03, 0, 0.15, 0.005] as Dial,
    waves: [1.2, 0.5, 4, 0.1] as Dial,
    /** How softly the next section shows above the colour, in px. */
    soft: [120, 0, 300, 1] as Dial,
    /** How much it trails the scroll: 1 is none. */
    follow: [0.14, 0.03, 1, 0.01] as Dial,
  }, "reticle-transition-slide-3");
  return { lines, motion };
}

export type TransitionDials = ReturnType<typeof mountTransitionControls>;
