import { createSettingsKit } from "../settings-kit";
import { MAX_LENSES } from "./lens-shader";

type Dial = [number, number, number, number];

export function mountLensControls() {
  const view = createSettingsKit("Plane", {
    /** The plane on the page: its near edge as a share of the page, its far edge and height as shares of that. */
    nearEdge: [1.06, 0.2, 2, 0.002] as Dial,
    farEdge: [0.5, 0.1, 0.98, 0.005] as Dial,
    height: [0.287, 0.05, 0.6, 0.001] as Dial,
    turn: [0, -90, 90, 0.5] as Dial,
    /** Share of the page, up from the middle. */
    rise: [-0.175, -0.5, 0.5, 0.005] as Dial,
    vignette: [1, 0, 1, 0.01] as Dial,
    softness: [0.36, 0.05, 1, 0.01] as Dial,
  }, "case-lenses-saved-clear-plane");
  const glass = createSettingsKit("Lenses", {
    count: [9, 1, MAX_LENSES, 1] as Dial,
    size: [98, 20, 200, 1] as Dial,
    /** How high the dome stands, as a share of the radius. */
    dome: [0.5, 0.05, 0.95, 0.01] as Dial,
    refraction: [1.5, 1.01, 2, 0.01] as Dial,
    dispersion: [0.004, 0, 0.08, 0.001] as Dial,
    rim: [1, 0, 1.4, 0.01] as Dial,
    shine: [1, 0, 2, 0.05] as Dial,
    shadow: [0.8, 0, 1, 0.01] as Dial,
  }, "case-lenses-saved-tall");
  const motion = createSettingsKit("Motion", {
    playing: !matchMedia("(prefers-reduced-motion: reduce)").matches,
    /** Pixels a second along the lines of type. */
    speed: [26, 0, 200, 1] as Dial,
    sway: [0.8, 0, 1, 0.01] as Dial,
    /** How quickly things on the page change. */
    changes: [1, 0, 4, 0.05] as Dial,
  }, "case-lenses-saved-tall-motion");
  return { view, glass, motion };
}
