import { CENTERS, MOVES, SHEETS, type Settings, TRAVELS, inMode } from "./settings";

function any<T>(list: readonly T[]) {
  return list[Math.floor(Math.random() * list.length)];
}
const between = (low: number, high: number, step = 0.01) => Math.round((low + Math.random() * (high - low)) / step) * step;

export function shuffleMotion(s: Settings): Settings {
  return { ...s, motion: {
    ...s.motion,
    arcs: any(MOVES.arcs), arcSeconds: between(3, 24, 0.5), arcAmount: between(0.3, 0.9),
    ticks: any(MOVES.ticks), tickSeconds: between(2, 16, 0.5), tickAmount: between(0.3, 0.9),
    bars: any(MOVES.bars), barSeconds: between(0.8, 5, 0.1), barAmount: between(0.4, 1),
    reverse: Math.random() < 0.5,
  } };
}

export function shuffleShape(s: Settings): Settings {
  const arcCount = any([0, 1, 2, 2, 3, 4, 6]);
  const tickTo = between(0.6, 0.95, 0.005);
  return { ...s, shape: {
    ...s.shape,
    weight: any([0.006, 0.0085, 0.0115, 0.0115, 0.016, 0.024]),
    arcCount, arcSweep: arcCount ? between(18, (360 / arcCount) * 0.8, 0.5) : s.shape.arcSweep,
    arcRadius: between(0.6, 0.92, 0.005), rings: any([1, 1, 2, 3]), ringGap: between(0.04, 0.14, 0.005), dashes: any([1, 1, 1, 5, 9, 16]),
    tickCount: any([0, 2, 4, 4, 4, 8, 12, 36]), tickTo, tickFrom: between(0.2, tickTo - 0.06, 0.005),
    barCount: any([0, 3, 5, 5, 8, 12]), barFrom: between(0.1, 0.42, 0.005), barGap: between(0.028, 0.05, 0.0005), barHeight: between(0.04, 0.16, 0.001),
    center: any(CENTERS), centerSize: between(0.03, 0.16, 0.005),
  } };
}

/** Sets that hold together: glass, its light, lines, and what they turn to over type. */
const PALETTES = [
  { light: false, body: "#a3906c", lamp: "#fff1da", lines: ["#000000", "#000000", "#000000"], over: "#ff5a1f" },
  { light: false, body: "#5f7f93", lamp: "#e4f2ff", lines: ["#03101c", "#03101c", "#03101c"], over: "#ffd23d" },
  { light: false, body: "#8a3b2a", lamp: "#ffe1c4", lines: ["#140300", "#ffd9b0", "#140300"], over: "#ffffff" },
  { light: false, body: "#6f8a63", lamp: "#f4ffdc", lines: ["#06120a", "#06120a", "#e8ff7a"], over: "#e8ff7a" },
  { light: false, body: "#39393b", lamp: "#ffffff", lines: ["#f2f2ee", "#f2f2ee", "#ff4d1a"], over: "#ff4d1a" },
  { light: false, body: "#7d6aa0", lamp: "#ffe6f4", lines: ["#0d0420", "#0d0420", "#ffd0ee"], over: "#b8ff5c" },
  { light: true, body: "#b09c78", lamp: "#fffaf0", lines: ["#000000", "#000000", "#000000"], over: "#e0380b" },
  { light: true, body: "#9db4bf", lamp: "#f6fbff", lines: ["#0a1a26", "#0a1a26", "#0038d1"], over: "#0038d1" },
  { light: true, body: "#d99a7c", lamp: "#fff3e6", lines: ["#2a0a00", "#2a0a00", "#b3003a"], over: "#b3003a" },
];

export function shuffleColor(s: Settings): Settings {
  const p = any(PALETTES);
  const next = inMode(s, p.light);
  return {
    ...next,
    colors: { ...s.colors, arcs: p.lines[0], ticks: p.lines[1], bars: p.lines[2], center: p.lines[0], overType: p.over, overTypeAmount: any([0, 0, 0.7, 1]), blend: any(["solid", "solid", "solid", "contrast"]) },
    glass: { ...next.glass, body: p.body },
    lamp: { ...next.lamp, color: p.lamp },
  };
}

/** How it bends and gathers light; its color is the colors' affair. */
export function shuffleGlass(s: Settings): Settings {
  return {
    ...s,
    glass: { ...s.glass, glass: any([1, 1, 1, 1, 0]), solid: between(0.45, 0.9), poolHeight: between(-0.3, 0.35), poolBow: between(-0.1, 0.6), poolSoftness: between(0.8, 2.8), poolGather: between(0.2, 0.9), fringe: between(0.3, 2.2), band: between(0.2, 1) },
    lamp: { ...s.lamp, x: between(-600, 600, 5), y: -between(300, 800, 5), z: between(150, 500, 5), strength: between(0.95, 1.5) },
    type: { ...s.type, magnify: between(0.9, 3, 0.05), bend: between(1.15, 1.6), dispersion: any([0.003, 0.003, 0.01, 0.03]) },
  };
}

export function shuffleMovement(s: Settings): Settings {
  return { ...s, travel: { ...s.travel, path: any(TRAVELS.filter((path) => path !== "pointer" && path !== "still")), seconds: between(14, 50, 1), count: any([1, 1, 2, 3]), size: between(110, 260, 1) } };
}

export function shuffleBackground(s: Settings): Settings {
  return { ...s, type: { ...s.type, sheet: any(SHEETS), strength: between(0.35, 0.8), vignette: between(0.3, 1) } };
}

export const SHUFFLES: [name: string, how: (s: Settings) => Settings][] = [
  ["Motion", shuffleMotion], ["Lines", shuffleShape], ["Color", shuffleColor], ["Glass", shuffleGlass], ["Movement", shuffleMovement], ["Background", shuffleBackground],
  ["Everything", (s) => shuffleGlass(shuffleColor(shuffleShape(shuffleMotion(shuffleMovement(shuffleBackground(s))))))],
];
