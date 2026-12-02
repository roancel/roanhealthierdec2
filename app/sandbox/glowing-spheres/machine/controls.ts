import { createSettingsKit } from "../../settings-kit";

type Dial = [number, number, number, number];

export function mountMachineControls() {
  const metal = createSettingsKit("Chrome & aluminum", {
    chromeColor: "#f1f3f5",
    chromeRoughness: [0.05, 0, 0.6, 0.01] as Dial,
    aluminumColor: "#e4e6e8",
    aluminumRoughness: [0.64, 0.1, 1, 0.01] as Dial,
    aluminumGrain: [1.4, 0, 4, 0.1] as Dial,
  }, "sphero-machine-metal");
  const glass = createSettingsKit("Frosted glass", {
    tint: "#f4f9fb",
    frost: [0.42, 0, 1, 0.01] as Dial,
    transmission: [0.96, 0, 1, 0.01] as Dial,
    thickness: [0.5, 0, 3, 0.05] as Dial,
    depthColor: "#cfe3e8",
    depth: [2.5, 0.2, 10, 0.1] as Dial,
    gloss: [0.15, 0, 1, 0.01] as Dial,
  }, "sphero-machine-glass");
  const balance = createSettingsKit("Balance", {
    lineTilt: [9, 0, 10, 0.5] as Dial,
    circleTilt: [3.5, 0, 4.5, 0.25] as Dial,
    spring: [4, 1.5, 8, 0.1] as Dial,
    damping: [0.45, 0.15, 1, 0.05] as Dial,
  }, "sphero-machine-balance");
  const scene = createSettingsKit("Scene & motion", {
    playing: !matchMedia("(prefers-reduced-motion: reduce)").matches,
    speed: [1, 0.1, 2, 0.05] as Dial,
    backgroundColor: "#dfe2e6",
    studioLight: [0.9, 0, 2, 0.05] as Dial,
    keyLight: [1.6, 0, 5, 0.1] as Dial,
    shadow: [0.2, 0, 0.7, 0.01] as Dial,
    floorReflections: [0.7, 0, 2, 0.05] as Dial,
    sphereGlow: [1.12, 0.35, 1.9, 0.02] as Dial,
  }, "sphero-machine-scene");
  return {
    kits: [balance, metal, glass, scene],
    balance,
    metal,
    glass,
    scene,
  };
}
