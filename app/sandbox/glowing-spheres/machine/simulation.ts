import * as THREE from "three";
import { BOTTOM, createPieces, LIFT, TOP, type Piece } from "./track";

export const COUNT = 5;

export interface Balance {
  lineTilt: number;
  circleTilt: number;
  spring: number;
  damping: number;
}

const STEP = 1 / 120;
const GRAVITY = 5;
const BRAKE = 2.5;
const LAUNCH = 2;
const CRUISE = 1.9;
/** Where Spheros balance, measured in from each end of a line. */
const INSET = 1.7;
const RIDE = 3;
const LAST = 6;

export interface Rider {
  /** Index of the piece being travelled, or -1 on the lift. */
  stage: number;
  s: number;
  speed: number;
  falling: boolean;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  /** Leftover landing error, eased away so nothing snaps. */
  offset: THREE.Vector3;
  grip: number;
}

export function createSimulation() {
  const pieces = createPieces();
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const rider = (stage: number, s: number): Rider => ({
    stage, s, speed: 0, falling: false, grip: 0,
    position: new THREE.Vector3(), velocity: new THREE.Vector3(), offset: new THREE.Vector3(),
  });
  const exitHold = (piece: Piece) => piece.length - INSET;
  const riders = [
    rider(-1, 0),
    rider(1, exitHold(pieces[1])),
    rider(3, exitHold(pieces[3])),
    rider(5, exitHold(pieces[5])),
    rider(2, 6),
  ];
  const lift = { height: BOTTOM, clock: 0, phase: "rise" as "rise" | "unload" | "lower" | "ready", owner: 0 };
  const on = (stage: number) => riders.filter((r) => r.stage === stage);
  const level = pieces.map(() => 0);

  /** Whether a Sphero may tip onto a piece yet. */
  function hasRoom(stage: number) {
    const here = on(stage);
    if (!here.length) return true;
    const piece = pieces[stage];
    if (here.length > 1 || piece.kind === "pane") return false;
    return !here[0].falling && here[0].s > piece.length / 2 + 1;
  }

  function stepPiece(piece: Piece, stage: number, balance: Balance) {
    if (piece.kind === "pane") return;
    const riding = on(stage).filter((r) => !r.falling);
    let x = 0;
    let z = 0;
    if (piece.kind === "line") {
      // One Sphero on an end is enough to tip a line fully; equal and opposite weights level it.
      for (const r of riding) x += (r.s - piece.length / 2) / (piece.length / 2 - INSET);
      x = THREE.MathUtils.clamp(x, -1, 1) * THREE.MathUtils.degToRad(balance.lineTilt);
    } else {
      for (const r of riding) {
        piece.local(r.s, point, tangent);
        x += point.x / piece.radius;
        z += point.z / piece.radius;
      }
      const weight = THREE.MathUtils.degToRad(balance.circleTilt) / Math.max(1, Math.hypot(x, z));
      x *= weight;
      z *= weight;
    }
    const k = balance.spring * balance.spring;
    const c = 2 * balance.damping * balance.spring;
    piece.tiltSpeed.x += ((x - piece.tilt.x) * k - piece.tiltSpeed.x * c) * STEP;
    piece.tiltSpeed.y += ((z - piece.tilt.y) * k - piece.tiltSpeed.y * c) * STEP;
    piece.tilt.addScaledVector(piece.tiltSpeed, STEP);
    // Soft stop, so a hard landing cannot swing a track into its neighbor.
    const limit = THREE.MathUtils.degToRad(piece.kind === "line" ? balance.lineTilt : balance.circleTilt) * 1.12;
    if (piece.tilt.length() > limit) {
      piece.tilt.setLength(limit);
      piece.tiltSpeed.multiplyScalar(0.6);
    }
    piece.updatePose();
  }

  /** The next place this Sphero has to stop, as a distance along its piece. */
  function stopFor(r: Rider) {
    const piece = pieces[r.stage];
    let stop = Infinity;
    if (r.stage === LAST) {
      const edge = piece.length - LIFT.half - 1.2;
      if (lift.phase !== "ready" && r.s <= edge) stop = edge;
      else stop = piece.length;
    } else if (!hasRoom(r.stage + 1)) {
      stop = piece.length - (piece.kind === "line" ? INSET : 0.35);
    }
    if (piece.kind === "line") {
      const other = on(r.stage).find((o) => o !== r);
      const leading = !other || other.falling || r.s > other.s;
      // The leader waits for a partner; the pair then rests level before it rolls off.
      const pairReady = other && level[r.stage] > 0.7;
      if (leading && !pairReady && r.s <= exitHold(piece) + 0.01) stop = Math.min(stop, exitHold(piece));
      // The newcomer holds the near end until the leader has gone.
      if (!leading) stop = Math.min(stop, Math.max(INSET, r.s));
    }
    for (const o of on(r.stage)) {
      if (o !== r && !o.falling && o.s > r.s) stop = Math.min(stop, o.s - 3.4);
    }
    return stop;
  }

  function stepRider(r: Rider) {
    if (r.stage === -1) {
      r.position.set(LIFT.x, lift.height, LIFT.z);
      r.grip = 0;
      return;
    }
    const piece = pieces[r.stage];
    if (r.falling) {
      r.velocity.y -= GRAVITY * STEP;
      r.position.addScaledVector(r.velocity, STEP);
      r.grip = 1;
      const { s, height } = piece.project(r.position);
      if (height > 0) return;
      piece.at(s, point, tangent);
      r.falling = false;
      r.s = s;
      r.speed = Math.max(0, r.velocity.dot(tangent));
      r.offset.copy(r.position).sub(point);
      // The landing knocks the track.
      const hit = THREE.MathUtils.clamp(-r.velocity.y, 0, 5) * 0.035;
      if (piece.kind === "line") piece.tiltSpeed.x += hit * Math.sign(s - piece.length / 2);
      else if (piece.kind === "circle") {
        piece.local(s, point, tangent);
        piece.tiltSpeed.x += (point.x / piece.radius) * hit;
        piece.tiltSpeed.y += (point.z / piece.radius) * hit;
      }
      return;
    }

    const stop = stopFor(r);
    piece.at(r.s, point, tangent);
    // Gravity helps or hinders; each Sphero drives itself gently to keep moving.
    r.speed += ((CRUISE - r.speed) * 1.6 - GRAVITY * 0.7 * tangent.y) * STEP;
    r.speed = THREE.MathUtils.clamp(r.speed, 0.5, 3.6);
    const toEnd = Math.max(0, piece.length - r.s);
    if (r.stage !== LAST) r.speed = Math.min(r.speed, Math.sqrt(LAUNCH * LAUNCH + 2 * BRAKE * toEnd));
    r.speed = Math.min(r.speed, Math.sqrt(2 * BRAKE * Math.max(0, stop - r.s)));
    r.s += r.speed * STEP;
    piece.at(r.s, point, tangent);
    r.offset.multiplyScalar(Math.exp(-STEP * 7));
    r.position.copy(point).add(r.offset);
    r.grip = piece.grip;

    if (r.stage === LAST) {
      if (piece.length - r.s < 0.01) {
        r.stage = -1;
        lift.owner = riders.indexOf(r);
        lift.phase = "rise";
        lift.clock = 0;
      }
    } else if (r.s >= piece.length) {
      r.velocity.copy(tangent).multiplyScalar(Math.max(r.speed, 1));
      r.falling = true;
      r.stage += 1;
    }
  }

  function stepLift() {
    lift.clock += STEP;
    const ride = (seconds: number) => THREE.MathUtils.smootherstep(lift.clock, 0.3, 0.3 + seconds);
    if (lift.phase === "rise") {
      lift.height = THREE.MathUtils.lerp(BOTTOM, TOP, ride(RIDE));
      if (lift.clock > RIDE + 0.6 && !on(0).length) {
        const r = riders[lift.owner];
        Object.assign(r, { stage: 0, s: 0, speed: 0 });
        lift.phase = "unload";
      }
    } else if (lift.phase === "unload") {
      const r = riders[lift.owner];
      if (r.stage !== 0 || r.s > 2.4) {
        lift.phase = "lower";
        lift.clock = 0;
      }
    } else if (lift.phase === "lower") {
      lift.height = THREE.MathUtils.lerp(TOP, BOTTOM, ride(1.5));
      if (lift.clock > 1.8) lift.phase = "ready";
    }
  }

  let remainder = 0;
  return {
    pieces,
    riders,
    lift,
    advance(seconds: number, balance: Balance) {
      remainder += seconds;
      while (remainder >= STEP) {
        remainder -= STEP;
        pieces.forEach((piece, stage) => {
          stepPiece(piece, stage, balance);
          if (piece.kind !== "line") return;
          const here = on(stage);
          const still = here.length === 2 && here.every((r) => !r.falling && r.speed < 0.15);
          const balancedFor = still && Math.abs(piece.tiltSpeed.x) < 0.05 ? level[stage] + STEP : 0;
          // Once released, stay released until the leader is gone.
          if (here.length < 2) level[stage] = 0;
          else if (level[stage] <= 0.7) level[stage] = balancedFor;
        });
        for (const r of riders) stepRider(r);
        stepLift();
      }
    },
  };
}

export type Simulation = ReturnType<typeof createSimulation>;
