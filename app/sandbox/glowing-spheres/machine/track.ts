import * as THREE from "three";

// Every point below is the center of a Sphero body (radius 1), which is what travels the track.
export const LIFT = { x: -11.5, z: 0, half: 1.3 };
export const TOP = 12.9;
export const BOTTOM = 2;
export const RAIL = { radius: 0.11, halfGauge: 0.55 };
/** Distance from a body's center down to the rail centerlines. */
export const RAIL_DROP = Math.sqrt((1 + RAIL.radius) ** 2 - RAIL.halfGauge ** 2);
/** Straddling two rails, a ball turns on a smaller radius than its own. */
export const RAIL_GRIP = RAIL_DROP / (1 + RAIL.radius);

const UP = new THREE.Vector3(0, 1, 0);
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export type Kind = "pane" | "line" | "circle";

/** One stretch of track. Lines seesaw about their middle; circles tip in any direction about their center. */
export class Piece {
  readonly right: THREE.Vector3;
  readonly center: THREE.Vector3;
  readonly turn = THREE.MathUtils.degToRad(270);
  readonly grip: number;
  /** A line's tilt is in `x` (positive dips the exit). A circle's is a direction on the ground plane. */
  readonly tilt = new THREE.Vector2();
  readonly tiltSpeed = new THREE.Vector2();
  readonly pose = new THREE.Quaternion();
  private readonly axis = new THREE.Vector3();

  constructor(
    readonly kind: Kind,
    readonly start: THREE.Vector3,
    readonly heading: THREE.Vector3,
    readonly length: number,
    readonly radius = 0,
  ) {
    this.right = heading.clone().cross(UP).normalize();
    this.center = kind === "circle"
      ? start.clone().addScaledVector(this.right, radius)
      : start.clone().addScaledVector(heading, length / 2);
    this.grip = kind === "pane" ? 1 : RAIL_GRIP;
  }

  /** Untilted offset from the center at distance `s`, plus the direction of travel there. */
  local(s: number, point: THREE.Vector3, tangent: THREE.Vector3) {
    if (this.kind === "circle") {
      const a = s / this.radius;
      point.set(0, 0, 0).addScaledVector(this.heading, this.radius * Math.sin(a)).addScaledVector(this.right, -this.radius * Math.cos(a));
      tangent.set(0, 0, 0).addScaledVector(this.heading, Math.cos(a)).addScaledVector(this.right, Math.sin(a));
    } else {
      point.copy(this.heading).multiplyScalar(s - this.length / 2);
      tangent.copy(this.heading);
    }
  }

  at(s: number, point: THREE.Vector3, tangent: THREE.Vector3) {
    this.local(s, point, tangent);
    point.applyQuaternion(this.pose).add(this.center);
    tangent.applyQuaternion(this.pose);
  }

  /** Distance along the piece nearest a world point, and its height above the running line. */
  project(world: THREE.Vector3) {
    const q = world.clone().sub(this.center).applyQuaternion(this.pose.clone().invert());
    const along = q.dot(this.heading);
    const s = this.kind === "circle"
      ? Math.atan2(along, -q.dot(this.right)) * this.radius
      : along + this.length / 2;
    return { s, height: q.y };
  }

  updatePose() {
    if (this.kind === "line") this.pose.setFromAxisAngle(this.right, -this.tilt.x);
    else if (this.kind === "circle") {
      const angle = this.tilt.length();
      if (angle < 1e-6) this.pose.identity();
      else this.pose.setFromAxisAngle(this.axis.set(this.tilt.y, 0, -this.tilt.x).normalize(), angle);
    }
  }
}

/** Gap between the end of one piece and the start of the next; a Sphero falls across it. */
const GAP = 0.45;
export const EDGE_X = -5;
export const PAD_X = -6;
const LINE = 8.5;
const BIG = 5.5;
const SMALL = 4.5;
const arc = (radius: number) => radius * THREE.MathUtils.degToRad(270);

export function createPieces() {
  const firstX = EDGE_X + GAP;
  const bigX = firstX + LINE + GAP;
  const crossX = bigX - BIG;
  const lastX = crossX + SMALL - GAP;
  // Heights leave room for every tilt: rails never touch, and heads clear the track crossing above.
  return [
    new Piece("pane", v(LIFT.x, TOP, 0), v(1, 0, 0), EDGE_X - LIFT.x),
    new Piece("line", v(firstX, 11.7, 0), v(1, 0, 0), LINE),
    new Piece("circle", v(bigX, 10.45, 0), v(1, 0, 0), arc(BIG), BIG),
    new Piece("line", v(crossX, 7.45, BIG - GAP), v(0, 0, -1), BIG + SMALL - GAP * 2),
    new Piece("circle", v(crossX, 6.2, -SMALL), v(0, 0, -1), arc(SMALL), SMALL),
    new Piece("line", v(lastX, 3.2, 0), v(-1, 0, 0), LINE),
    new Piece("pane", v(PAD_X, BOTTOM, 0), v(-1, 0, 0), PAD_X - LIFT.x),
  ];
}
