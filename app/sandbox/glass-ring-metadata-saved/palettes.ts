import * as THREE from "three";
import { mixHue } from "./palette";

export type PaletteName = "warm" | "cool";

/** The two ends of each palette; the circles step evenly from one to the other. */
export const PALETTES: Record<PaletteName, [string, string]> = {
  warm: ["#f5301f", "#ff7d1a"],
  cool: ["#2f5bff", "#12c79b"],
};

/** A circle's color on its way from one end of the palette to the other; display sRGB throughout. */
export function stepHue(from: THREE.Color, to: THREE.Color, circle: number, count: number) {
  return mixHue(from, to, count > 1 ? Math.min(1, circle / (count - 1)) : 0);
}

/** Which way a circle's hue turns on hover: toward the far end, so it never leaves its palette. */
export function hoverDirection(name: PaletteName, circle: number, count: number) {
  const early = circle < count / 2;
  return (name === "warm") === early ? 1 : -1;
}
