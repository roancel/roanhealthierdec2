import * as THREE from "three";

export interface OrbitSettings {
  dashSpeed: number;
  backtrackSpeed: number;
  rampSeconds: number;
  spins: number;
  weight: number;
  spring: number;
  damping: number;
}

export const SIZE = 0.52;
export const RAIL_RADIUS = 0.06;
/** Nearly as wide as the ball, so it settles deep between its rails. */
export const HALF_GAUGE = 0.557;
/** Distance from a body's center down to the rail centerlines. */
export const RAIL_DROP = Math.sqrt((SIZE + RAIL_RADIUS) ** 2 - HALF_GAUGE ** 2);

const STEP = 1 / 120;
const MAX_TILT = THREE.MathUtils.degToRad(14);
const ACCELERATE = 11;
const BRAKE = 13;

// One round: rush ahead, stop, spin on the spot, then creep back and gather speed into a rush the other way.
const ROUTINE = ["dash", "stop", "spin", "backtrack"] as const;
const STOP_SECONDS = 0.55;
const SPIN_SECONDS = 1.35;
const CREEP_SECONDS = 1.1;

/** Two complete, concentric tracks. One Sphero works on each and tips it with its weight. */
export function createOrbits() {
  const rings = [
    { radius: 5, direction: -1, dash: 24 },
    { radius: 10, direction: 1, dash: 34 },
  ].map((ring) => ({
    ...ring,
    tilt: new THREE.Vector2(),
    tiltSpeed: new THREE.Vector2(),
    pose: new THREE.Quaternion(),
  }));
  const riders = rings.map((ring, index) => ({
    ring,
    angle: index ? 2.6 : 0.4,
    /** Which way round it is heading. Flips every round. */
    way: ring.direction,
    speed: 0,
    step: index ? 2 : 0,
    clock: 0,
    remaining: ring.dash,
    round: 0,
    /** Stopped or spinning, rather than on the move. */
    thinking: false,
    position: new THREE.Vector3(),
    // Rolls on its full radius. Seated this deep, a strictly physical roll would be a blur.
    grip: SIZE,
    spin: 0,
    hop: 0,
    glance: new THREE.Vector3(),
  }));
  const axis = new THREE.Vector3();
  let remainder = 0;

  function step(settings: OrbitSettings) {
    for (const rider of riders) {
      const { ring } = rider;
      const name = ROUTINE[rider.step];
      const tangentX = -Math.sin(rider.angle) * rider.way;
      const tangentZ = Math.cos(rider.angle) * rider.way;
      rider.clock += STEP;
      rider.spin = 0;
      rider.hop = 0;
      rider.glance.set(0, 0, 0);
      rider.thinking = name === "stop" || name === "spin";
      let done = false;

      if (rider.thinking) {
        rider.speed = 0;
        const u = Math.min(1, rider.clock / (name === "stop" ? STOP_SECONDS : SPIN_SECONDS));
        if (name === "spin") {
          // A full, eased number of turns, unwinding toward the way it will go next.
          rider.spin = (30 * u * u * (1 - u) ** 2 * settings.spins * Math.PI * 2 * rider.way) / SPIN_SECONDS;
          rider.hop = Math.sin(u * Math.PI) ** 2 * 0.2;
        }
        done = u >= 1;
      } else {
        const uphill = -(ring.tilt.x * tangentX + ring.tilt.y * tangentZ);
        const top = settings.dashSpeed * (1 - uphill * 1.2);
        const before = rider.speed;
        if (name === "backtrack") {
          const u = Math.max(0, (rider.clock - CREEP_SECONDS) / settings.rampSeconds);
          const target = THREE.MathUtils.lerp(Math.min(settings.backtrackSpeed, top), top, Math.min(1, u) ** 2);
          rider.speed = Math.min(rider.speed + ACCELERATE * STEP, target);
          done = u >= 1;
        } else {
          rider.speed = Math.min(
            rider.speed + ACCELERATE * STEP,
            Math.max(top, rider.speed - BRAKE * STEP),
            Math.sqrt(2 * BRAKE * Math.max(0, rider.remaining)) + 0.02,
          );
          rider.remaining -= rider.speed * STEP;
          done = rider.remaining <= 1e-3;
        }
        rider.angle += ((rider.speed * STEP) / ring.radius) * rider.way;
        // Pushing off and braking shove the track the other way.
        const shove = ((before - rider.speed) / ring.radius) * 0.14;
        ring.tiltSpeed.x += tangentX * shove;
        ring.tiltSpeed.y += tangentZ * shove;
      }

      if (done) {
        rider.step = (rider.step + 1) % ROUTINE.length;
        rider.clock = 0;
        const next = ROUTINE[rider.step];
        if (next === "backtrack") rider.way *= -1;
        if (next === "dash") {
          rider.round += 1;
          // Uneven distances, so the two routines never fall into step.
          rider.remaining = ring.dash * (0.75 + 0.5 * ((rider.round * 0.618) % 1));
        }
      }

      const weight = THREE.MathUtils.degToRad(settings.weight);
      const k = settings.spring ** 2;
      const c = 2 * settings.damping * settings.spring;
      ring.tiltSpeed.x += ((Math.cos(rider.angle) * weight - ring.tilt.x) * k - ring.tiltSpeed.x * c) * STEP;
      ring.tiltSpeed.y += ((Math.sin(rider.angle) * weight - ring.tilt.y) * k - ring.tiltSpeed.y * c) * STEP;
      ring.tilt.addScaledVector(ring.tiltSpeed, STEP);
      if (ring.tilt.length() > MAX_TILT) {
        ring.tilt.setLength(MAX_TILT);
        ring.tiltSpeed.multiplyScalar(0.8);
      }
      const angle = ring.tilt.length();
      if (angle < 1e-6) ring.pose.identity();
      else ring.pose.setFromAxisAngle(axis.set(ring.tilt.y, 0, -ring.tilt.x).normalize(), angle);
    }
  }

  return {
    rings,
    riders,
    advance(seconds: number, settings: OrbitSettings) {
      remainder += seconds;
      while (remainder >= STEP) {
        remainder -= STEP;
        step(settings);
      }
      for (const { ring, angle, position } of riders) {
        position.set(Math.cos(angle) * ring.radius, 0, Math.sin(angle) * ring.radius).applyQuaternion(ring.pose);
      }
    },
  };
}
