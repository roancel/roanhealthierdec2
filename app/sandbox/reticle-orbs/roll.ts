import * as THREE from "three";

export interface Spot { x: number; y: number }

interface Trip {
  from: Spot;
  to: Spot;
  seconds: number;
  t: number;
  axis: THREE.Vector3;
  angle: number;
  start: THREE.Quaternion;
  /** What turns where it would come to rest into where the star lies square to the reader. */
  fix: THREE.Quaternion;
}

/** look: 0 is glass, 1 the outline of a reticle. since: seconds at rest; from and turns: where its dial starts looking, and how far round it goes before it finds. */
export interface Roller { x: number; y: number; turn: THREE.Quaternion; trip: Trip | null; rest: number; look: number; since: number; from: number; turns: number }

const SAME = new THREE.Quaternion();

/** The nearest way of lying with each point of the star along an edge of the page or straight at the reader: seen from above, a plus. */
export function square(q: THREE.Quaternion) {
  const axes = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  new THREE.Matrix4().makeRotationFromQuaternion(q).extractBasis(axes[0], axes[1], axes[2]);
  const used: number[] = [];
  const snapped = axes.slice(0, 2).map((v) => {
    let best = -1;
    let at = 0;
    for (let k = 0; k < 3; k++) {
      if (used.includes(k)) continue;
      if (Math.abs(v.getComponent(k)) > best) [best, at] = [Math.abs(v.getComponent(k)), k];
    }
    used.push(at);
    const out = new THREE.Vector3();
    out.setComponent(at, Math.sign(v.getComponent(at)) || 1);
    return out;
  });
  const third = snapped[0].clone().cross(snapped[1]);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(snapped[0], snapped[1], third));
}

/** Gathers pace, then comes to rest slowly. */
const ease = (u: number) => (1 - (1 - u) ** 3) * (u < 0.3 ? (u / 0.3) ** 2 * (3 - (2 * u) / 0.3) : 1);
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Rolls it toward a place across the page: turning as a ball does on a table, the page lying under it and the reader above. */
export function setOff(roller: Roller, to: Spot, radius: number, speed: number, lock: boolean) {
  const dx = to.x - roller.x;
  const dy = to.y - roller.y;
  const far = Math.hypot(dx, dy);
  // Turning about what is square to its way and to the reader: its top goes the way it goes.
  const axis = new THREE.Vector3(-dy, dx, 0).normalize();
  const angle = far / radius;
  const start = roller.turn.clone();
  const end = new THREE.Quaternion().setFromAxisAngle(axis, angle).multiply(start);
  const fix = lock ? square(end).multiply(end.clone().invert()) : SAME.clone();
  roller.trip = { from: { x: roller.x, y: roller.y }, to, seconds: 0.8 + far / speed, t: 0, axis, angle, start, fix };
}

/** Moves it along; true once it is at rest. */
export function rollOn(roller: Roller, dt: number) {
  const trip = roller.trip;
  if (!trip) return true;
  trip.t += dt;
  const u = Math.min(1, trip.t / trip.seconds);
  const e = ease(u);
  roller.x = trip.from.x + (trip.to.x - trip.from.x) * e;
  roller.y = trip.from.y + (trip.to.y - trip.from.y) * e;
  const rolled = new THREE.Quaternion().setFromAxisAngle(trip.axis, trip.angle * e).multiply(trip.start);
  // Over the last of the way it settles into the plus.
  roller.turn = SAME.clone().slerp(trip.fix, smooth(0.35, 1, e)).multiply(rolled);
  if (u < 1) return false;
  roller.trip = null;
  return true;
}

function segment(p: Spot, a: Spot, b: Spot) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

/** Somewhere to go next: in sight, clear of the phone, and out of the others' way. */
export function nextSpot(i: number, rollers: Roller[], spots: Spot[], radius: number, apart: number, bounds: (s: Spot) => boolean, clear: (a: Spot, b: Spot) => boolean, first = false) {
  const me = rollers[i];
  const others = rollers.filter((_, j) => j !== i).flatMap((r) => (r.trip ? [r, r.trip.to] : [r]));
  const near = spots.filter((s) => bounds(s) && (first || clear(me, s)) && others.every((o) => Math.hypot(o.x - s.x, o.y - s.y) > apart * radius));
  const far = (s: Spot) => Math.hypot(s.x - me.x, s.y - me.y);
  // Somewhere not too near and not too far, out of the others' way; failing that, anywhere free.
  const tries = first ? [near] : [
    near.filter((s) => far(s) > radius * 2.5 && far(s) < radius * 9 && others.every((o) => segment(o, me, s) > radius * 2.1)),
    near.filter((s) => far(s) > radius * 2 && others.every((o) => segment(o, me, s) > radius * 1.6)),
    near.filter((s) => far(s) > radius * 1.5),
  ];
  const open = tries.find((list) => list.length) ?? [];
  return open.length ? open[Math.floor(Math.random() * open.length)] : null;
}
