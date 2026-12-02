import { createSettingsKit } from "../settings-kit";
import { MAX_COUNT } from "./glass-shader";

type Dial = [number, number, number, number];

export function mountRingControls(onRecenter: () => void, onReplay: () => void, onClear: () => void) {
  const entrance = createSettingsKit("Entrance", {
    replay: { type: "action" as const, label: "Replay" },
    /** Seconds each sphere takes to appear, color and all. */
    seconds: [1.6, 0.3, 6, 0.05] as Dial,
    stagger: [0.05, 0, 1, 0.01] as Dial,
    startScale: [0.05, 0, 1, 0.01] as Dial,
    /** How front-loaded the burst is. */
    snap: [7, 1, 14, 0.5] as Dial,
    /** Degrees the ring whips around before settling into its own speed. */
    spinIn: [300, 0, 720, 5] as Dial,
    colorSoftness: [0.5, 0.05, 1.5, 0.05] as Dial,
  }, "glass-ring-threads-entrance", false, (action) => {
    if (action === "replay") onReplay();
  });
  const spin = createSettingsKit("Ring motion", {
    spinning: !matchMedia("(prefers-reduced-motion: reduce)").matches,
    speed: [0.2, 0, 5, 0.05] as Dial,
    /** Degrees either way. */
    tiltRange: [5, 0, 180, 1] as Dial,
    turnRange: [0, 0, 180, 1] as Dial,
    recenter: { type: "action" as const, label: "Recenter" },
  }, "glass-ring-threads-spin", false, (action) => {
    if (action === "recenter") onRecenter();
  });
  const hover = createSettingsKit("Hover", {
    /** Degrees the circle under the pointer turns in hue, and the ring tips toward the viewer there. */
    hueShift: [28, -180, 180, 1] as Dial,
    tilt: [3, -15, 15, 0.5] as Dial,
    /** Seconds to settle in, and to let go. */
    easeIn: [0.6, 0.05, 3, 0.05] as Dial,
    easeOut: [1.2, 0.05, 4, 0.05] as Dial,
  }, "glass-ring-threads-hover");
  const center = createSettingsKit("Center glow", {
    /** Both in Figma pixels. */
    size: [520, 0, 1600, 5] as Dial,
    blur: [80, 0, 300, 1] as Dial,
    opacity: [1, 0, 1, 0.01] as Dial,
  }, "glass-ring-threads-center");
  const threads = createSettingsKit("Threads", {
    /** Modules in a thread before it goes looking for others, and how many may lie between it and one. */
    modules: [2, 1, 6, 1] as Dial,
    reach: [4, 1, 9, 1] as Dial,
    /** Chance that a module sends out a branch of its own. */
    branching: [0, 0, 1, 0.05] as Dial,
    /** Seconds the pointer rests on a circle before it begins. */
    dwell: [0.15, 0, 1, 0.01] as Dial,
    drawSpeed: [150, 20, 2000, 10] as Dial,
    charactersPerSecond: [15, 2, 150, 1] as Dial,
    /** Seconds it all stays after the last circle was visited. */
    linger: [18, 2, 60, 1] as Dial,
    most: [10, 1, 16, 1] as Dial,
    size: [9.5, 6, 18, 0.5] as Dial,
    weight: [1, 0.5, 3, 0.25] as Dial,
    /** How far the circles' colors are paled in the modules, and how long they take to spread. */
    pale: [0.35, 0, 1, 0.01] as Dial,
    spread: [2.6, 0.05, 6, 0.05] as Dial,
    ink: "#000000",
    clear: { type: "action" as const, label: "Clear" },
  }, "glass-ring-threads-slow", false, (action) => {
    if (action === "clear") onClear();
  });
  const motion = createSettingsKit("Color motion", {
    playing: !matchMedia("(prefers-reduced-motion: reduce)").matches,
    /** Turns around the ring per minute. */
    flow: [0.5, -6, 6, 0.1] as Dial,
    sway: [0.5, 0, 1, 0.01] as Dial,
    swaySeconds: [12, 2, 40, 1] as Dial,
    /** Degrees either way. */
    hueShift: [18, 0, 180, 1] as Dial,
    hueSeconds: [16, 2, 60, 1] as Dial,
  }, "glass-ring-threads-motion");
  const color = createSettingsKit("Color", {
    color: [1, 0, 1, 0.01] as Dial,
    blend: [0.35, 0, 1, 0.01] as Dial,
    color1: "#ff5a1f",
    color2: "#ff3fa4",
    color3: "#2f5bff",
    color4: "#19c8ff",
  }, "glass-ring-threads-color");
  const glass = createSettingsKit("Glass ring", {
    circles: [16, 3, MAX_COUNT, 1] as Dial,
    gap: [8, 0, 40, 0.5] as Dial,
    ringSize: [1051, 700, 1300, 1] as Dial,
    rotation: [32.5, 0, 45, 0.5] as Dial,
    tilt: [0, -80, 80, 1] as Dial,
    turn: [0, -80, 80, 1] as Dial,
    refraction: [1.35, 1.05, 1.9, 0.01] as Dial,
    ripple: [0, 0, 1, 0.01] as Dial,
    backlight: [0.5, 0.5, 3, 0.05] as Dial,
  }, "glass-ring-threads-3d");
  return { threads, hover, center, entrance, spin, motion, color, glass };
}
