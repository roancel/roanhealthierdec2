import type { Camera } from "./camera";

/** The middle fades as the page does: how much white, at which share of the way out. */
export const FADE_STOPS = [[0, 1], [0.15, 0.965], [0.35, 0.8], [0.55, 0.53], [0.75, 0.24], [0.9, 0.06], [1, 0]];

export interface Look {
  width: number;
  height: number;
  /** Page pixels to one of the sheet's. */
  scale: number;
  fade: { rx: number; ry: number; from: number };
  ink: number;
  refraction: number;
  dispersion: number;
  reflections: number;
  edge: number;
  shadow: number;
  magnify: number;
  reveal: number;
  camera: Camera;
  /** How strongly the glass is colored, none to fully. */
  color: number;
  /** How strong the sheet itself is, how far the clearing has opened, and how deep the edges fade. */
  density: number;
  /** How far type under a ball takes its label's color. */
  colorText: number;
  paperInk: number;
  veil: number;
  edges: number;
}

/** How far down each column of sheets stands from the one before it, as a share of one. */
export const SHIFT = 0.37;
