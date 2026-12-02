/** Everything there is to a variation. The panel shows only some of it; the rest goes along. */
export const DEFAULTS = {
  motion: { arcs: "spin", arcSeconds: 32, arcAmount: 0.5, ticks: "still", tickSeconds: 8, tickAmount: 0.5, bars: "still", barSeconds: 2.5, barAmount: 0.7, reverse: false, speed: 1 },
  colors: { arcs: "#000000", ticks: "#000000", bars: "#000000", center: "#000000", blend: "solid", opacity: 1, overType: "#ff5a1f", overTypeAmount: 0 },
  // Lengths within a reticle are shares of its radius.
  shape: { weight: 0.0115, size: 1, arcCount: 2, arcSweep: 52.4, arcRadius: 0.885, rings: 1, ringGap: 0.06, dashes: 1, tickCount: 4, tickFrom: 0.659, tickTo: 0.905, barCount: 5, barFrom: 0.419, barGap: 0.0447, barHeight: 0.067, center: "none", centerSize: 0.08 },
  travel: { path: "drift", seconds: 26, reach: 0.6, count: 1, size: 210 },
  type: { sheet: "charts", words: "The entire world of clinical research.", size: 1, strength: 0.62, vignette: 0.75, magnify: 1.5, bend: 1.32, dispersion: 0.003, ink: 0.66 },
  page: { lightMode: false, page: "#0d0d0d", type: "#eceae4", accent: "#f0a81c" },
  glass: { glass: 1, body: "#a3906c", typeInside: "#16140d", solid: 0.72, ambient: 0.27, reflection: 1, poolHeight: 0.1, poolBow: 0.3, poolReach: 0.95, poolSoftness: 1.8, poolGather: 0.6, fringe: 1.05, band: 0.7 },
  lamp: { color: "#fff1da", x: 110, y: -640, z: 330, strength: 1.25, falloff: 1, haze: 0.05, spill: 0.5, bounce: 0.7, shadow: 0.5 },
};
export type Settings = typeof DEFAULTS;

/** What the lines may do, the first being what they do to begin with. */
export const MOVES = {
  arcs: ["spin", "still", "sway", "step", "breathe", "heading", "read type"],
  ticks: ["still", "spin", "sway", "step", "pulse", "heading", "read type"],
  bars: ["still", "wave", "equalizer", "scan", "breathe", "read type"],
};
export const BLENDS = ["solid", "contrast", "difference", "multiply", "screen"];
export const CENTERS = ["none", "dot", "cross", "ring", "brackets"];
export const TRAVELS = ["drift", "reading", "orbit", "figure eight", "pointer", "still"];
export const SHEETS = ["charts", "headline", "paragraphs", "numbers", "big letters", "plain"];

/** What goes with a light page, and with a dark one. */
export const MODES = {
  light: {
    page: { page: "#eef0ea", type: "#22221e", accent: "#b96d00" },
    type: { strength: 0.6 },
    glass: { body: "#b09c78", solid: 0.7, ambient: 0.46, reflection: 0.8, poolGather: 0.3, poolSoftness: 1.6, fringe: 0.85, band: 0.6 },
    lamp: { color: "#fffaf0", strength: 1.2, haze: 0.03, spill: 0.55, shadow: 0.36, bounce: 0.5 },
  },
  dark: {
    page: { page: "#0d0d0d", type: "#eceae4", accent: "#f0a81c" },
    type: { strength: 0.62 },
    glass: { body: "#a3906c", solid: 0.72, ambient: 0.27, reflection: 1, poolGather: 0.6, poolSoftness: 1.8, fringe: 1.05, band: 0.7 },
    lamp: { color: "#fff1da", strength: 1.25, haze: 0.05, spill: 0.5, shadow: 0.5, bounce: 0.7 },
  },
};

export const inMode = (s: Settings, light: boolean): Settings => {
  const mode = MODES[light ? "light" : "dark"];
  return { ...s, page: { ...mode.page, lightMode: light }, type: { ...s.type, ...mode.type }, glass: { ...s.glass, ...mode.glass }, lamp: { ...s.lamp, ...mode.lamp } };
};
