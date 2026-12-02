import { createSettingsKit } from "../settings-kit";
import { MAX_COUNT } from "./glass-shader";

type Dial = [number, number, number, number];

export function mountRingControls() {
  return createSettingsKit("Glass ring", {
    circles: [8, 3, MAX_COUNT, 1] as Dial,
    gap: [6, 0, 40, 0.5] as Dial,
    ringSize: [1051, 700, 1300, 1] as Dial,
    rotation: [32.5, 0, 45, 0.5] as Dial,
    tilt: [0, -80, 80, 1] as Dial,
    turn: [0, -80, 80, 1] as Dial,
    refraction: [1.35, 1.05, 1.9, 0.01] as Dial,
    ripple: [0, 0, 1, 0.01] as Dial,
    textDepth: [0, 0, 2, 0.05] as Dial,
    backlight: [2.5, 0.5, 3, 0.05] as Dial,
  }, "glass-ring-mono");
}
