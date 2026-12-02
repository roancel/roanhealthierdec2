import { createSettingsKit } from "../settings-kit";

type Dial = [number, number, number, number];

export function mountRingControls() {
  return createSettingsKit("Glass ring", {
    gap: [3.5, 0, 40, 0.5] as Dial,
    ringSize: [1051, 700, 1300, 1] as Dial,
    rotation: [15, 0, 45, 0.5] as Dial,
    unevenness: [0, 0, 0.9, 0.01] as Dial,
    refraction: [1.35, 1.05, 1.9, 0.01] as Dial,
    textDepth: [0, 0, 2, 0.05] as Dial,
    shading: [0, 0, 2, 0.05] as Dial,
    edgeInk: [1, 0, 1, 0.05] as Dial,
  }, "glass-ring-flat");
}
