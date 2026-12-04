import * as THREE from "three";

export interface Spot { x: number; y: number }

export interface Trip {
  from: Spot;
  to: Spot;
  /** The places it turns aside through on the way, looking. */
  via: Spot[];
  seconds: number;
  t: number;
  /** The way it goes, finely, with how far along each point is, and how it lies at each. */
  path: Spot[];
  along: number[];
  turns: THREE.Quaternion[];
  /** What turns where it would come to rest into where the star lies square to the reader. */
  fix: THREE.Quaternion;
}

/** look: 0 is glass, 1 the outline of a reticle. since: seconds at rest; from and turns: where its dial starts looking, and how far round it goes before it finds. */
export interface Roller { x: number; y: number; turn: THREE.Quaternion; trip: Trip | null; rest: number; look: number; since: number; from: number; turns: number; blue?: number; /** Sent on: no longer blue, though not yet gone. */ leaving?: boolean; /** Off the page, waiting for the next question. */ away?: boolean; /** Sent off, and not yet gone. */ waiting?: boolean; /** The one it goes after, and how long it has waited for it. */ after?: Roller; held?: number; /** How far its rings of dots have fanned apart, while it rolls. */ spread?: number; /** How far it has settled its band, at rest (0 to 1). */ band?: number; /** Flocking, behind the one it follows: how fast it is going (0 to 1). */ moving?: number; /** How far its middle has cleared to the field (0 to 1). */ clear?: number }

const SAME = new THREE.Quaternion();

/** The nearest way of lying with each point of the star along an edge of the page or straight at the reader: seen from above, a plus. */
export function square(q: THREE.Quaternion, faceOn = false) {
  q = q.clone().normalize();
  const axes = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  new THREE.Matrix4().makeRotationFromQuaternion(q).extractBasis(axes[0], axes[1], axes[2]);
  // Facing the reader, its own z (square to the reticle) goes to the reader's first.
  const used: number[] = faceOn ? [2] : [];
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
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(snapped[0], snapped[1], third)).normalize();
}

/** Seconds it takes to gather pace, and to come to rest. */
const START = 0.6;
const STOP = 0.9;
/** How far along it is: gathering pace gently, rolling on at one even pace, and coming gently to rest. */
function steady(t: number, seconds: number, total: number) {
  const [a, d] = [Math.min(START, seconds / 2), Math.min(STOP, seconds / 2)];
  const pace = total / Math.max(1e-6, seconds - (a + d) / 2);
  if (t < a) return (pace / 2) * (t - (a / Math.PI) * Math.sin((Math.PI * t) / a));
  const left = seconds - t;
  if (left < d) return total - (pace / 2) * (left - (d / Math.PI) * Math.sin((Math.PI * left) / d));
  return pace * (a / 2) + pace * (t - a);
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A smooth way through each place in turn. */
function curve(points: Spot[], each = 20) {
  const out: Spot[] = [points[0]];
  for (let k = 0; k < points.length - 1; k++) {
    const [p0, p1, p2, p3] = [points[Math.max(0, k - 1)], points[k], points[k + 1], points[Math.min(points.length - 1, k + 2)]];
    for (let s = 1; s <= each; s++) {
      const t = s / each;
      const [t2, t3] = [t * t, t * t * t];
      const at = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: at(p0.x, p1.x, p2.x, p3.x), y: at(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  return out;
}

/** Rolls it toward a place across the page, by way of the places given, turning as a ball does on a table, the page lying under it and the reader above. */
/** A small turn off square, so a reticle at rest is never quite flat to the reader: tipped this many degrees (some way between two thirds and all of it) about a line across the page in any direction, and twisted a little in its own plane. */
function askew(degrees: number) {
  const a = Math.random() * Math.PI * 2;
  const tip = THREE.MathUtils.degToRad(degrees * (0.65 + Math.random() * 0.35));
  const twist = THREE.MathUtils.degToRad(degrees * 0.4 * (Math.random() * 2 - 1));
  return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(a), Math.sin(a), 0), tip).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), twist));
}

/** faceOn: rest facing the reader, tipped this many degrees off square (false: square on any face). */
export function setOff(roller: Roller, to: Spot, radius: number, speed: number, lock: boolean, via: Spot[] = [], faceOn: number | false = false) {
  const from = { x: roller.x, y: roller.y };
  // Nowhere to go: a turn about no axis at all would undo it.
  if (Math.hypot(to.x - from.x, to.y - from.y) < 0.5) return;
  const path = curve([from, ...via, to]);
  const along = [0];
  const turns = [roller.turn.clone().normalize()];
  for (let k = 1; k < path.length; k++) {
    const [dx, dy] = [path[k].x - path[k - 1].x, path[k].y - path[k - 1].y];
    const step = Math.hypot(dx, dy);
    along.push(along[k - 1] + step);
    // Turning about what is square to its way and to the reader: its top goes the way it goes.
    const turn = step > 1e-6 ? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-dy, dx, 0).normalize(), step / radius).multiply(turns[k - 1]).normalize() : turns[k - 1].clone();
    turns.push(turn);
  }
  const end = turns[turns.length - 1];
  // Rolling the way it goes, it eases as it nears into lying square: a plus.
  const fix = lock ? (faceOn === false ? square(end) : askew(faceOn).multiply(square(end, true))).multiply(end.clone().invert()) : SAME.clone();
  roller.trip = { from, to, via, seconds: along[along.length - 1] / speed + (START + STOP) / 2, t: 0, path, along, turns, fix };
}

/** Moves it along; true once it is at rest. */
export function rollOn(roller: Roller, dt: number) {
  const trip = roller.trip;
  if (!trip) return true;
  trip.t += dt;
  const u = Math.min(1, trip.t / trip.seconds);
  const total = trip.along[trip.along.length - 1];
  const s = steady(Math.min(trip.t, trip.seconds), trip.seconds, total);
  const e = s / total;
  let k = 1;
  while (k < trip.along.length - 1 && trip.along[k] < s) k++;
  const f = Math.min(1, Math.max(0, (s - trip.along[k - 1]) / (trip.along[k] - trip.along[k - 1] || 1)));
  roller.x = trip.path[k - 1].x + (trip.path[k].x - trip.path[k - 1].x) * f;
  roller.y = trip.path[k - 1].y + (trip.path[k].y - trip.path[k - 1].y) * f;
  const rolled = trip.turns[k - 1].clone().slerp(trip.turns[k], f);
  // Kept a pure turn: what creeps in, turn after turn, would grow the star and in the end lose the ball.
  roller.turn = SAME.clone().slerp(trip.fix, smooth(0.35, 1, e)).multiply(rolled).normalize();
  if (!Number.isFinite(roller.turn.x + roller.turn.y + roller.turn.z + roller.turn.w)) roller.turn = new THREE.Quaternion();
  if (u < 1) return false;
  roller.trip = null;
  return true;
}

function segment(p: Spot, a: Spot, b: Spot) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

/** The least distance between two ways across the page. */
function between(a: Spot, b: Spot, c: Spot, d: Spot) {
  let least = Infinity;
  for (let i = 0; i <= 16; i++) least = Math.min(least, segment({ x: a.x + ((b.x - a.x) * i) / 16, y: a.y + ((b.y - a.y) * i) / 16 }, c, d));
  return Math.min(least, segment(c, a, b), segment(d, a, b));
}

/** Whether a way from here to there, by any places given, keeps off every other: where each lies, and every way it may go. */
export function wayClear(i: number, rollers: Roller[], from: Spot, to: Spot, radius: number, via: Spot[] = []) {
  const mine = [from, ...via, to];
  return rollers.every((o, j) => {
    if (j === i) return true;
    const theirs = o.trip ? [o, ...o.trip.via, o.trip.to] : [o];
    for (let a = 0; a < mine.length - 1; a++) {
      if (theirs.length === 1) {
        if (segment(o, mine[a], mine[a + 1]) <= radius * 2.1) return false;
      } else for (let b = 0; b < theirs.length - 1; b++) if (between(mine[a], mine[a + 1], theirs[b], theirs[b + 1]) <= radius * 2.1) return false;
    }
    return true;
  });
}

/** Somewhere to go next: in sight, clear of the phone, and out of the others' way, never over one of them. */
export function nextSpot(i: number, rollers: Roller[], spots: Spot[], radius: number, apart: number, bounds: (s: Spot) => boolean, clear: (a: Spot, b: Spot) => boolean, first = false, paths = true) {
  const me = rollers[i];
  const others = rollers.filter((_, j) => j !== i).flatMap((r) => (r.trip ? [r, r.trip.to] : [r]));
  const near = spots.filter((s) => bounds(s) && (first || clear(me, s)) && others.every((o) => Math.hypot(o.x - s.x, o.y - s.y) > apart * radius) && (!paths || wayClear(i, rollers, me, s, radius)));
  const far = (s: Spot) => Math.hypot(s.x - me.x, s.y - me.y);
  // Coming on, or lost, the nearest third; otherwise not too near and not too far, failing that anywhere free.
  const tries = first ? [near.sort((a, b) => far(a) - far(b)).slice(0, Math.max(1, Math.ceil(near.length / 3)))] : [
    near.filter((s) => far(s) > radius * 2.5 && far(s) < radius * 9),
    near.filter((s) => far(s) > radius * 2),
    near.filter((s) => far(s) > radius * 1.5),
  ];
  const open = tries.find((list) => list.length) ?? [];
  return open.length ? open[Math.floor(Math.random() * open.length)] : null;
}
