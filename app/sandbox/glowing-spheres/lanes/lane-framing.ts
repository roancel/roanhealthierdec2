import * as THREE from "three";
import { FRONT, HALF_GAUGE, HALF_RUN, LANES, PITCH, SIZE } from "./lane-track";

interface View {
  /** Degrees around and above the front lane. */
  turn: number;
  height: number;
  /** The most a lane swings, in degrees. */
  tilt: number;
  fov: number;
}

/**
 * Centers the front lane and stands as close as possible while it stays whole, and while no lane's
 * raised tip reaches above `top`. Lanes behind are free to run off to the side.
 */
export function frameLanes({ turn, height: elevation, tilt, fov }: View, width: number, height: number, top: number, bottom: number) {
  const half = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const aspect = width / height;
  const room = Math.max(120, bottom - top) / height;
  const azimuth = THREE.MathUtils.degToRad(turn);
  const polar = THREE.MathUtils.degToRad(elevation);
  const toward = new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - polar, azimuth);
  const right = new THREE.Vector3(Math.cos(azimuth), 0, -Math.sin(azimuth));
  const up = toward.clone().cross(right);

  const points: { point: THREE.Vector3; front: boolean }[] = [];
  for (let lane = 0; lane < LANES; lane++) {
    const z = -lane * PITCH;
    for (let angle = -tilt; angle <= tilt + 0.01; angle += Math.max(1, tilt / 4)) {
      const a = THREE.MathUtils.degToRad(angle);
      for (const side of [-1, 1]) {
        const reach = (HALF_RUN + HALF_GAUGE + 0.1) * side;
        const tip = new THREE.Vector3(reach * Math.cos(a), -reach * Math.sin(a), z);
        // The furthest lane has all but faded, so it needs no room of their own.
        if (lane > 6) continue;
        points.push({ point: tip, front: lane === 0 });
        // The Sphero rides the lowered end, so only there does its head add height.
        if (tip.y <= 0.01) points.push({ point: tip.clone().setY(tip.y + SIZE * 2.9), front: lane === 0 });
      }
    }
  }
  const measure = (distance: number) => {
    let above = -Infinity;
    let below = Infinity;
    let side = 0;
    for (const { point, front } of points) {
      const depth = distance - point.dot(toward);
      if (depth < 1) return null;
      const y = point.dot(up) / (depth * half * 2);
      above = Math.max(above, y);
      if (!front) continue;
      below = Math.min(below, y);
      side = Math.max(side, Math.abs(point.dot(right)) / (depth * half * aspect));
    }
    return { above, span: above - below, side };
  };
  let near = 4;
  let far = 300;
  for (let i = 0; i < 30; i++) {
    const distance = (near + far) / 2;
    const fit = measure(distance);
    if (fit && fit.span <= room && fit.side <= 0.92) far = distance;
    else near = distance;
  }
  const { above, span } = measure(far)!;
  return {
    distance: far,
    position: toward.multiplyScalar(far).add(new THREE.Vector3(0, 0, FRONT)),
    middle: top + (above + (room - span) / 2) * height,
  };
}
