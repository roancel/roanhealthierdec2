import { createSettingsKit } from "../../settings-kit";

type Dial = [number, number, number, number];

export function mountOrbitControls() {
  const orbit = createSettingsKit("Orbit & balance", {
    playing: !matchMedia("(prefers-reduced-motion: reduce)").matches,
    dashSpeed: [9.5, 2, 18, 0.5] as Dial,
    backtrackSpeed: [1.6, 0.3, 6, 0.1] as Dial,
    rampSeconds: [2.4, 0.5, 6, 0.1] as Dial,
    spins: [2, 0, 5, 1] as Dial,
    weight: [7.5, 0, 14, 0.5] as Dial,
    spring: [3, 1, 8, 0.1] as Dial,
    damping: [0.35, 0.15, 1, 0.05] as Dial,
    showTrails: true,
  }, "sphero-orbits-balance");
  const look = createSettingsKit("Materials & light", {
    chromeColor: "#f1f3f5",
    chromeRoughness: [0.05, 0, 0.6, 0.01] as Dial,
    studioLight: [0.9, 0, 2, 0.05] as Dial,
    keyLight: [1.6, 0, 5, 0.1] as Dial,
    sphereGlow: [1.12, 0.35, 1.9, 0.02] as Dial,
    centerGlow: [1, 0, 1.6, 0.05] as Dial,
    backgroundColor: "#e6e8eb",
  }, "sphero-orbits-look");
  return { orbit, look };
}
