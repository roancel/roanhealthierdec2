import * as THREE from "three";

export const LANES = 8;
export const PITCH = 2;
/** Where the nearest lane sits. Lanes run back from here. */
export const FRONT = ((LANES - 1) / 2) * PITCH;
export const SIZE = 0.53;
export const HALF_GAUGE = 0.56;
export const RAIL_RADIUS = 0.05;
/** Half the straight run. A ball at either end nests against the rounded cap. */
export const HALF_RUN = 4.6;
/** Distance from a body's center down to the rail centerline. */
export const RAIL_DROP = Math.sqrt((SIZE + RAIL_RADIUS) ** 2 - HALF_GAUGE ** 2);

/** One continuous rail: two straights joined by half circles. */
export class LaneCurve extends THREE.Curve<THREE.Vector3> {
  getPoint(t: number, out = new THREE.Vector3()) {
    const run = HALF_RUN * 2;
    const cap = Math.PI * HALF_GAUGE;
    let d = (((t % 1) + 1) % 1) * 2 * (run + cap);
    // The second half of the loop is the first, turned about the middle.
    const side = d >= run + cap ? -1 : 1;
    if (side < 0) d -= run + cap;
    if (d < run) return out.set((d - HALF_RUN) * side, 0, HALF_GAUGE * side);
    const a = ((d - run) / cap) * Math.PI;
    return out.set((HALF_RUN + HALF_GAUGE * Math.sin(a)) * side, 0, HALF_GAUGE * Math.cos(a) * side);
  }
}

/** The furthest a lane can swing, a little past 45 degrees. */
export const MAX_TILT = THREE.MathUtils.degToRad(50);
