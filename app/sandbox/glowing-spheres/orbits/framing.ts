import * as THREE from "three";
import { HALF_GAUGE, RAIL_RADIUS, SIZE } from "./orbit-simulation";

const { degToRad } = THREE.MathUtils;
const STEEPEST = 38;
const SHALLOWEST = 9;
/** A Sphero's height from its center to the top of its lifted head, and how far it hangs below. */
const ABOVE = SIZE * 2.9;
const BELOW = SIZE;

/**
 * Finds the steepest view in which the outer ring stays between `top` and `bottom` (in pixels),
 * however it tips. Steps back only if even the shallowest view is too tall.
 */
export function frameRing(radius: number, weight: number, half: number, width: number, height: number, top: number, bottom: number) {
  const reach = radius + HALF_GAUGE + RAIL_RADIUS;
  // Landings and braking swing a ring past its resting tilt; the simulation stops it at 14 degrees.
  const tilt = degToRad(Math.min(14, weight * 1.15 + 1.5));
  const room = Math.max(120, bottom - top) / height;
  let distance = 11.6 / (half * (width / height));

  const extents = (elevation: number) => {
    // Fraction of the canvas height, measured from the center of the rings.
    const edge = (angle: number, side: number, extra: number) =>
      (reach * Math.sin(angle) + extra) / ((distance + side * reach * Math.cos(angle)) * 2 * half);
    return {
      above: Math.max(edge(elevation + tilt, 1, 0.1), edge(elevation - tilt, 1, ABOVE)),
      below: edge(elevation + tilt, -1, BELOW),
    };
  };
  for (;;) {
    for (let degrees = STEEPEST; degrees >= SHALLOWEST; degrees -= 0.5) {
      const { above, below } = extents(degToRad(degrees));
      if (above + below > room) continue;
      // Share any spare room evenly above and below.
      const middle = top + (above + (room - above - below) / 2) * height;
      return { elevation: degToRad(degrees), distance, middle };
    }
    distance *= 1.04;
  }
}
