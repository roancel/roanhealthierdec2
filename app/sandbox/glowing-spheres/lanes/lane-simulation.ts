import * as THREE from "three";
import { HALF_RUN, LANES, MAX_TILT, PITCH, SIZE } from "./lane-track";

export interface LaneSettings {
  travelSeconds: number;
  pauseSeconds: number;
  stagger: number;
  spins: number;
  tilt: number;
  spring: number;
  damping: number;
}

const STEP = 1 / 120;
const smooth = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);

/** Eight parallel tracks. Each Sphero runs end to end and back, a beat behind its neighbor. */
export function createLanes() {
  const lanes = Array.from({ length: LANES }, (_, index) => ({
    offset: (index - (LANES - 1) / 2) * PITCH,
    s: 0,
    speed: 0,
    thinking: false,
    tilt: 0,
    tiltSpeed: 0,
    center: new THREE.Vector3(),
    pose: new THREE.Quaternion(),
    ride: {
      position: new THREE.Vector3(),
      // Rolls on its full radius. Seated this deep, a strictly physical roll would be a blur.
      grip: SIZE, spin: 0, hop: 0, glance: new THREE.Vector3(),
    },
  }));
  const SIDE = new THREE.Vector3(0, 0, 1);
  let phase = 0;
  let remainder = 0;

  function step(settings: LaneSettings) {
    const { travelSeconds, pauseSeconds } = settings;
    const leg = travelSeconds + pauseSeconds;
    phase += STEP / (2 * leg);
    lanes.forEach((lane, index) => {
      const turn = (((phase - index * settings.stagger) % 1) + 1) % 1;
      const back = turn >= 0.5;
      const t = (turn % 0.5) * 2 * leg;
      const way = back ? -1 : 1;
      const u = Math.min(1, t / travelSeconds);
      const before = lane.s;
      // Sets off slowly, gathers speed, then settles into the far cap.
      lane.s = HALF_RUN * way * (smooth(Math.pow(u, 1.25)) * 2 - 1);
      const speed = (lane.s - before) / STEP;
      const braking = lane.speed - speed;
      lane.speed = speed;
      lane.thinking = u >= 1;

      const { ride } = lane;
      ride.spin = 0;
      ride.hop = 0;
      if (lane.thinking && pauseSeconds > 0.05) {
        const p = Math.min(1, (t - travelSeconds) / pauseSeconds);
        ride.spin = (30 * p * p * (1 - p) ** 2 * settings.spins * Math.PI * 2 * -way) / pauseSeconds;
        ride.hop = Math.sin(p * Math.PI) ** 2 * 0.16;
      }

      const target = THREE.MathUtils.degToRad(settings.tilt) * (lane.s / HALF_RUN);
      const k = settings.spring ** 2;
      const c = 2 * settings.damping * settings.spring;
      lane.tiltSpeed += ((target - lane.tilt) * k - lane.tiltSpeed * c) * STEP;
      // Braking leans on the track ahead, within reason if a slider makes the ball jump.
      lane.tiltSpeed += THREE.MathUtils.clamp(braking, -0.5, 0.5) * 0.02;
      lane.tilt = THREE.MathUtils.clamp(lane.tilt + lane.tiltSpeed * STEP, -MAX_TILT, MAX_TILT);
    });
  }

  function place() {
    for (const lane of lanes) {
      lane.center.set(0, 0, lane.offset);
      lane.pose.setFromAxisAngle(SIDE, -lane.tilt);
      lane.ride.position.set(lane.s, 0, 0).applyQuaternion(lane.pose).add(lane.center);
    }
  }

  return {
    lanes,
    advance(seconds: number, settings: LaneSettings) {
      remainder += seconds;
      while (remainder >= STEP) {
        remainder -= STEP;
        step(settings);
      }
      place();
    },
  };
}

export type Lanes = ReturnType<typeof createLanes>;
