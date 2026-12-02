import { createSettingsKit } from "../../settings-kit";

type Dial = [number, number, number, number];

export function mountLaneControls() {
  const motion = createSettingsKit("Lanes & motion", {
    playing: !matchMedia("(prefers-reduced-motion: reduce)").matches,
    travelSeconds: [2.6, 0.6, 8, 0.1] as Dial,
    pauseSeconds: [0.7, 0, 4, 0.1] as Dial,
    stagger: [0.045, 0, 0.25, 0.005] as Dial,
    spins: [1, 0, 4, 1] as Dial,
    tilt: [45, 0, 48, 1] as Dial,
    spring: [4, 1, 8, 0.1] as Dial,
    damping: [0.6, 0.15, 1, 0.05] as Dial,
    showTrails: true,
  }, "sphero-lanes-motion");
  const look = createSettingsKit("Materials & light", {
    chromeColor: "#f1f3f5",
    chromeRoughness: [0.05, 0, 0.6, 0.01] as Dial,
    studioLight: [0.9, 0, 2, 0.05] as Dial,
    keyLight: [1.6, 0, 5, 0.1] as Dial,
    sphereGlow: [1.12, 0.35, 1.9, 0.02] as Dial,
    cameraTurn: [-28, -70, 70, 1] as Dial,
    cameraHeight: [17, 6, 50, 1] as Dial,
    fade: [0.85, 0, 1, 0.05] as Dial,
    backgroundColor: "#e6e8eb",
  }, "sphero-lanes-look");
  return { motion, look };
}
