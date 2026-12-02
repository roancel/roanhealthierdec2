import { createSettingsKit } from "../settings-kit";
import { PALETTES } from "./palettes";
import { MAX_COUNT } from "./glass-shader";

type Dial = [number, number, number, number];

export function mountRingControls(onRecenter: () => void, onReplay: () => void) {
  const entrance = createSettingsKit("Entrance", {
    replay: { type: "action" as const, label: "Replay" },
    /** Seconds each sphere takes to appear, color and all. */
    seconds: [1.6, 0.3, 6, 0.05] as Dial,
    stagger: [0.12, 0, 1, 0.01] as Dial,
    startScale: [0.05, 0, 1, 0.01] as Dial,
    /** How front-loaded the burst is. */
    snap: [7, 1, 14, 0.5] as Dial,
    /** Degrees the ring whips around before settling into its own speed. */
    spinIn: [300, 0, 720, 5] as Dial,
    colorSoftness: [0.5, 0.05, 1.5, 0.05] as Dial,
  }, "glass-ring-metadata-saved-entrance", false, (action) => {
    if (action === "replay") onReplay();
  });
  const spin = createSettingsKit("Ring motion", {
    spinning: !matchMedia("(prefers-reduced-motion: reduce)").matches,
    speed: [0.45, 0, 5, 0.05] as Dial,
    /** Degrees either way. */
    tiltRange: [16, 0, 180, 1] as Dial,
    turnRange: [0, 0, 180, 1] as Dial,
    recenter: { type: "action" as const, label: "Recenter" },
  }, "glass-ring-metadata-saved-spin", false, (action) => {
    if (action === "recenter") onRecenter();
  });
  const hover = createSettingsKit("Hover", {
    /** Degrees the circle under the pointer turns in hue, and the ring tips toward the viewer there. */
    hueShift: [12, -180, 180, 1] as Dial,
    tilt: [4, -15, 15, 0.5] as Dial,
    /** Seconds to settle in, and to let go. */
    easeIn: [0.6, 0.05, 3, 0.05] as Dial,
    easeOut: [1.2, 0.05, 4, 0.05] as Dial,
  }, "glass-ring-metadata-saved-hover");
  const center = createSettingsKit("Center glow", {
    /** Both in Figma pixels. */
    size: [720, 0, 1600, 5] as Dial,
    blur: [80, 0, 300, 1] as Dial,
    opacity: [1, 0, 1, 0.01] as Dial,
  }, "glass-ring-metadata-saved-center");
  const type = createSettingsKit("Metadata", {
    showType: true,
    size: [10.5, 6, 24, 0.5] as Dial,
    /** Pixels from the rim out to the middle of the letters. */
    offset: [11, 4, 80, 1] as Dial,
    /** Share of the circumference a line takes up. */
    share: [0.4, 0.1, 1, 0.01] as Dial,
    charactersPerSecond: [16, 1, 80, 0.5] as Dial,
    /** Letters over which the back end fades away. */
    fade: [14, 1, 40, 1] as Dial,
    opacity: [0.4, 0, 1, 0.01] as Dial,
  }, "glass-ring-metadata-saved-type");
  const motion = createSettingsKit("Color motion", {
    playing: !matchMedia("(prefers-reduced-motion: reduce)").matches,
    /** Turns around the ring per minute. */
    flow: [1.5, -6, 6, 0.1] as Dial,
    sway: [0.7, 0, 1, 0.01] as Dial,
    swaySeconds: [10, 2, 40, 1] as Dial,
  }, "glass-ring-metadata-saved-motion");
  const color = createSettingsKit("Color", {
    palette: { type: "select" as const, options: ["warm", "cool"], default: "cool" },
    color: [1, 0, 1, 0.01] as Dial,
    blend: [0.35, 0, 1, 0.01] as Dial,
    /** Degrees of neighboring hue within one circle. */
    variety: [3, 0, 90, 1] as Dial,
    /** The two ends each palette runs between. */
    warmFrom: PALETTES.warm[0],
    warmTo: PALETTES.warm[1],
    coolFrom: PALETTES.cool[0],
    coolTo: PALETTES.cool[1],
  }, "glass-ring-metadata-saved-color");
  const glass = createSettingsKit("Glass ring", {
    circles: [7, 3, MAX_COUNT, 1] as Dial,
    gap: [24, 0, 40, 0.5] as Dial,
    ringSize: [1300, 700, 1300, 1] as Dial,
    rotation: [32.5, 0, 45, 0.5] as Dial,
    tilt: [0, -80, 80, 1] as Dial,
    turn: [0, -80, 80, 1] as Dial,
    refraction: [1.35, 1.05, 1.9, 0.01] as Dial,
    ripple: [0, 0, 1, 0.01] as Dial,
    backlight: [0.5, 0.5, 3, 0.05] as Dial,
  }, "glass-ring-metadata-saved-3d");
  return { type, hover, center, entrance, spin, motion, color, glass };
}
