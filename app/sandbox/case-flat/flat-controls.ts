import { createSettingsKit } from "../settings-kit";

type Dial = [number, number, number, number];

export function mountFlatControls() {
  return createSettingsKit("Motion", {
    playing: !matchMedia("(prefers-reduced-motion: reduce)").matches,
    /** How quickly things on the page change. */
    changes: [1, 0, 4, 0.05] as Dial,
  }, "case-flat-motion");
}
