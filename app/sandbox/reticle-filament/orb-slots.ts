import type { Placed } from "./orbit";

/**
 * Other places on the page that show the hero's orb: a canvas, the orbs on it (in its own CSS
 * pixels), and whether it is on screen. The orb loop draws each one that is in view with the very
 * same glass, light and reticle as the hero's, so the illustrations below it use our orb.
 */
export interface OrbSlot {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  visible: boolean;
  orbs: Placed[];
  /** How far the backdrop under the glass has rolled on, in whole repeats of its gradient (1, once round and back where it began). */
  cycle?: number;
  /** How long one repeat of the backdrop's gradient is, in pixels: set from the orb's size, so a larger orb shows the same bands, not more of them. */
  stripe?: number;
}

export const orbSlots = new Set<OrbSlot>();
