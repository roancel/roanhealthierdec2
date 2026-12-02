import * as THREE from "three";
import { bodyRadius } from "../sphero-model";

export interface SphereTrack {
  /** Role: slot 0 is the main patient Sphero; slots 1..4 are arriving helper agents */
  role: "patient" | "helper";
  /** Final resting position on the shelf */
  restX: number;
  restZ: number;
  /** Off-screen arrival origin for helpers */
  startX: number;
  startZ: number;
  /** Arc bow in Z while rolling in */
  arcBowZ: number;
  /** Seconds after load when this helper starts rolling in */
  enterStart: number;
  /** Duration of arrival roll in seconds */
  enterDuration: number;
  /** Timestamps when this helper's 3 stacked thought chips appear (used to sync thinking gestures) */
  thoughtTimes: [number, number, number];
  /** Thinking cycle cadence and phase offset when continuous playback is active */
  paceAmp: number;
  cyclePeriod: number;
  phase: number;
  direction: 1 | -1;
  initialTiltX: number;
  initialTiltZ: number;
  initialYaw: number;
}

/** Total duration of the page-load hero entrance before settling quietly to idle */
export const ENTRANCE_SETTLE_SECONDS = 8.4;

/**
 * Choreography for the homepage hero story:
 * - Slot 0 (main patient): starts alone at center-front, slowly looks up ponderingly while
 *   the headline types in above, then calmly glances toward arriving helpers (never nods).
 * - Slots 1..4 (helper agents): roll in from left & right off-screen along the deep shelf,
 *   performing calm, smooth, unhurried thinking gestures (gentle pacing glide, slow futuristic
 *   spin, deliberate head nod, contemplative tilt) synced to their thought chips and continuing
 *   serenely when Playing is active.
 */
export const SPHERE_TRACKS: SphereTrack[] = [
  {
    role: "patient",
    restX: 0.0,
    restZ: 2.15,
    startX: 0.0,
    startZ: 2.15,
    arcBowZ: 0,
    enterStart: 0,
    enterDuration: 0,
    thoughtTimes: [0, 0, 0],
    paceAmp: 0.24,
    cyclePeriod: 16.4,
    phase: 2.8,
    direction: 1,
    initialTiltX: 0.14,
    initialTiltZ: -0.1,
    initialYaw: 0.15,
  },
  {
    role: "helper",
    restX: -5.75,
    restZ: -2.3,
    startX: -20.5,
    startZ: -1.4,
    arcBowZ: 0.65,
    enterStart: 1.45,
    enterDuration: 1.85,
    thoughtTimes: [2.85, 3.55, 4.35],
    paceAmp: 0.3,
    cyclePeriod: 14.2,
    phase: 0.9,
    direction: 1,
    initialTiltX: 0.22,
    initialTiltZ: -0.16,
    initialYaw: 0.35,
  },
  {
    role: "helper",
    restX: -3.35,
    restZ: -6.2,
    startX: -21.5,
    startZ: -7.1,
    arcBowZ: -0.55,
    enterStart: 1.8,
    enterDuration: 1.9,
    thoughtTimes: [3.4, 4.18, 5.02],
    paceAmp: 0.28,
    cyclePeriod: 15.6,
    phase: 5.4,
    direction: -1,
    initialTiltX: -0.18,
    initialTiltZ: 0.18,
    initialYaw: 0.85,
  },
  {
    role: "helper",
    restX: 3.5,
    restZ: -4.9,
    startX: 21.0,
    startZ: -5.8,
    arcBowZ: -0.55,
    enterStart: 2.05,
    enterDuration: 1.9,
    thoughtTimes: [4.65, 5.39, 6.21],
    paceAmp: 0.28,
    cyclePeriod: 14.8,
    phase: 9.2,
    direction: 1,
    initialTiltX: 0.2,
    initialTiltZ: -0.2,
    initialYaw: -0.9,
  },
  {
    role: "helper",
    restX: 5.55,
    restZ: -1.2,
    startX: 20.0,
    startZ: -0.4,
    arcBowZ: 0.65,
    enterStart: 2.3,
    enterDuration: 1.85,
    thoughtTimes: [3.95, 4.77, 5.63],
    paceAmp: 0.3,
    cyclePeriod: 16.0,
    phase: 12.1,
    direction: -1,
    initialTiltX: 0.18,
    initialTiltZ: 0.22,
    initialYaw: -0.45,
  },
];

export interface RollingActor {
  body: THREE.Mesh;
  head: THREE.Mesh;
  light: THREE.PointLight;
  floorGlow: THREE.Mesh;
  contactShadow: THREE.Mesh;
  track: SphereTrack;
  headReach: number;
  prevPos: THREE.Vector3;
  prevSpin: number;
  baseQuat: THREE.Quaternion;
  rollQuat: THREE.Quaternion;
}

const UP = new THREE.Vector3(0, 1, 0);
const RIGHT = new THREE.Vector3(1, 0, 0);
const FORWARD = new THREE.Vector3(0, 0, 1);
const tmpPos = new THREE.Vector3();
const tmpAhead = new THREE.Vector3();
const tmpDelta = new THREE.Vector3();
const tmpAxis = new THREE.Vector3();
const tmpStepQuat = new THREE.Quaternion();
const tmpSpinQuat = new THREE.Quaternion();
const tmpHeadQuat = new THREE.Quaternion();
const tmpYawQuat = new THREE.Quaternion();
const tmpPitchQuat = new THREE.Quaternion();
const tmpTiltQuat = new THREE.Quaternion();

function easeOutQuint(u: number): number {
  const c = Math.max(0, Math.min(1, u));
  return 1 - (1 - c) ** 5;
}

function easeInOutQuint(u: number): number {
  const c = Math.max(0, Math.min(1, u));
  return c < 0.5 ? 16 * c * c * c * c * c : 1 - (-2 * c + 2) ** 5 / 2;
}

function smoothBell(u: number): number {
  if (u <= 0 || u >= 1) return 0;
  const s = Math.sin(Math.PI * u);
  return s * s;
}

/** Smooth rise, calm hold, smooth return envelope for pondering gazes */
function plateauEnvelope(u: number, riseFrac = 0.26, fallFrac = 0.28): number {
  if (u <= 0 || u >= 1) return 0;
  if (u < riseFrac) return THREE.MathUtils.smootherstep(u / riseFrac, 0, 1);
  if (u > 1 - fallFrac) return 1 - THREE.MathUtils.smootherstep((u - (1 - fallFrac)) / fallFrac, 0, 1);
  return 1;
}

/** Normalized window u in [0, 1] while t is inside [start, start + dur], else -1 */
function windowU(t: number, start: number, dur: number): number {
  if (t <= start || t >= start + dur) return -1;
  return (t - start) / dur;
}

/** Slow, serene single back-and-forth glide (zero velocity & acceleration at endpoints) */
function evalCalmGlide(u: number): number {
  if (u <= 0 || u >= 1) return 0;
  return Math.sin(u * Math.PI * 2) * smoothBell(u);
}

/** Continuous slow futuristic 360-deg spin at time `s` within repeating period `period` */
function evalCycleSpin(s: number, period: number, dir: 1 | -1): number {
  const cycleIdx = Math.floor(s / period);
  const localT = s - cycleIdx * period;
  const fullTurns = cycleIdx * Math.PI * 2;
  let inCycle = 0;
  if (localT >= 11.0) {
    inCycle = Math.PI * 2;
  } else if (localT > 8.2) {
    inCycle = easeInOutQuint((localT - 8.2) / 2.8) * Math.PI * 2;
  }
  return (fullTurns + inCycle) * dir;
}

/** Calm, unhurried, reassuring downward-and-back head nod */
function evalCalmNod(u: number): number {
  if (u <= 0 || u >= 1) return 0;
  const n1 = u < 0.56 ? smoothBell(u / 0.56) : 0;
  const n2 = u > 0.44 ? smoothBell((u - 0.44) / 0.56) * 0.65 : 0;
  return Math.max(n1, n2);
}

interface ThinkingMotionSample {
  dx: number;
  dz: number;
  spinAngle: number;
  nodPitch: number;
  tiltRoll: number;
  yawOffset: number;
  headBob: number;
}

function sampleThinkingGestures(
  track: SphereTrack,
  t: number,
  continuousAmbient: boolean,
): ThinkingMotionSample {
  let dx = 0;
  let dz = 0;
  let spinAngle = 0;
  let nodPitch = 0;
  let tiltRoll = 0;
  let yawOffset = 0;
  let headBob = 0;

  if (track.role === "patient") {
    // While the two-line headline is typing in (0.15s..3.6s):
    // Slowly, ponderingly looks UP toward the headline (negative pitch tilts head upward)
    // and gently tracks across the text with a calm, serene poise — never nodding.
    const uPonder = windowU(t, 0.15, 3.65);
    if (uPonder >= 0) {
      const env = plateauEnvelope(uPonder, 0.28, 0.3);
      nodPitch -= env * 0.44;
      headBob += env * 0.036;
      // Gentle slow gaze sweep left -> right following the typing words above.
      yawOffset += Math.sin((uPonder - 0.35) * Math.PI * 1.15) * 0.24 * env;
      tiltRoll += Math.sin(uPonder * Math.PI * 1.4) * 0.11 * env;
      // Whisper-calm micro-glide on the glass shelf while pondering.
      dx += evalCalmGlide(uPonder) * 0.18;
    }

    // As the helper Spheros gather in Act 2, calmly glances left then right to acknowledge them (no nod).
    const uLeft = windowU(t, 3.65, 1.55);
    if (uLeft >= 0) {
      const b = smoothBell(uLeft);
      yawOffset -= b * 0.36;
      tiltRoll -= b * 0.1;
    }
    const uRight = windowU(t, 5.1, 1.65);
    if (uRight >= 0) {
      const b = smoothBell(uRight);
      yawOffset += b * 0.36;
      tiltRoll += b * 0.1;
    }
  } else {
    // Helper Act 2 thinking gestures synced to their 3 thought chips — calm, smooth, and unhurried:
    const [t1, t2, t3] = track.thoughtTimes;
    const arriveEnd = track.enterStart + track.enterDuration;

    // Chip 1: Gentle, unhurried back-and-forth thinking glide once arrived.
    const glideStart = Math.max(t1, arriveEnd - 0.15);
    const uGlide = windowU(t, glideStart, 1.9);
    if (uGlide >= 0) {
      dx += evalCalmGlide(uGlide) * 0.24 * track.direction;
      nodPitch += smoothBell(uGlide) * 0.1;
    }

    // Chip 2: Smooth, hypnotic 360-deg futuristic spin over 2.2s.
    const uSpin = windowU(t, t2, 2.2);
    if (uSpin >= 0) {
      spinAngle += easeInOutQuint(uSpin) * Math.PI * 2 * track.direction;
      headBob += smoothBell(uSpin) * 0.038;
      yawOffset -= Math.sin(uSpin * Math.PI) * 0.2 * track.direction;
    } else if (t >= t2 + 2.2) {
      spinAngle += Math.PI * 2 * track.direction;
    }

    // Chip 3: Calm, deliberate head nod confirming its insight.
    const uNod = windowU(t, t3, 1.75);
    if (uNod >= 0) {
      const nod = evalCalmNod(uNod);
      nodPitch += nod * 0.26;
      dz += nod * 0.03;
      headBob -= nod * 0.028;
    }
  }

  // Continuous "Playing" thinking cycle: slow, futuristic, serene beats with generous pauses
  // (calm pacing glide -> gentle nod [or pondering upward gaze for patient] -> slow 360 spin -> contemplative tilt).
  // Starts cleanly at ENTRANCE_SETTLE_SECONDS with zero initial offset so toggling Playing never snaps.
  if (continuousAmbient && t > ENTRANCE_SETTLE_SECONDS) {
    const elapsed = t - ENTRANCE_SETTLE_SECONDS;
    const blend = THREE.MathUtils.smootherstep(elapsed, 0, 1.1);
    const period = track.cyclePeriod;
    const shifted = elapsed + track.phase;
    const cycleIdx = Math.floor(shifted / period);
    const localT = shifted - cycleIdx * period;
    const altDir = (cycleIdx % 2 === 0 ? 1 : -1) * track.direction;

    // Continuous slow futuristic spin starting smoothly from 0 at elapsed = 0.
    spinAngle += (evalCycleSpin(shifted, period, track.direction) - evalCycleSpin(track.phase, period, track.direction)) * blend;

    // Beat 1 (0.00..2.60s): Calm, unhurried single back-and-forth glide on the shelf.
    const u1 = windowU(localT, 0.0, 2.6);
    if (u1 >= 0) {
      dx += evalCalmGlide(u1) * track.paceAmp * altDir * blend;
      dz += Math.sin(u1 * Math.PI * 2) * 0.05 * smoothBell(u1) * blend;
      tiltRoll += Math.sin(u1 * Math.PI * 2) * 0.08 * smoothBell(u1) * blend;
    }

    // Beat 2 (4.40..6.40s):
    // - Patient: slow pondering upward gaze (never nods).
    // - Helpers: calm, reassuring head nod.
    const u2 = windowU(localT, 4.4, 2.0);
    if (u2 >= 0) {
      if (track.role === "patient") {
        const env = plateauEnvelope(u2, 0.3, 0.32) * blend;
        nodPitch -= env * 0.3;
        headBob += env * 0.028;
        tiltRoll += Math.sin(u2 * Math.PI) * 0.09 * altDir * blend;
      } else {
        const nod = evalCalmNod(u2) * blend;
        nodPitch += nod * 0.26;
        dz += nod * 0.03;
        headBob -= nod * 0.028;
      }
    }

    // Beat 3 (8.20..11.00s): Subtle calm levitation lift paired with the slow 2.8s 360-deg spin.
    const u3 = windowU(localT, 8.2, 2.8);
    if (u3 >= 0) {
      headBob += smoothBell(u3) * 0.04 * blend;
      yawOffset -= Math.sin(u3 * Math.PI) * 0.2 * track.direction * blend;
    }

    // Beat 4 (12.40..14.60s): Slow, contemplative head tilt & peer glance.
    const u4 = windowU(localT, 12.4, 2.2);
    if (u4 >= 0) {
      const b = plateauEnvelope(u4, 0.32, 0.34) * blend;
      tiltRoll += b * 0.16 * altDir;
      yawOffset += b * 0.34 * altDir;
      dx += smoothBell(u4) * 0.08 * altDir * blend;
    }
  }

  return { dx, dz, spinAngle, nodPitch, tiltRoll, yawOffset, headBob };
}

/**
 * Sample the world position of a Sphero at `t` seconds since entrance start.
 */
export function sampleActorPosition(
  track: SphereTrack,
  t: number,
  continuousAmbient: boolean,
  out: THREE.Vector3,
): THREE.Vector3 {
  const gesture = sampleThinkingGestures(track, t, continuousAmbient);

  if (track.role === "patient") {
    return out.set(track.restX + gesture.dx, bodyRadius, track.restZ + gesture.dz);
  }

  // Helper agents start off-screen left/right and roll smoothly onto the shelf.
  const u = (t - track.enterStart) / track.enterDuration;
  if (u <= 0) {
    return out.set(track.startX, bodyRadius, track.startZ);
  }

  const p = easeOutQuint(u);
  const baseX = THREE.MathUtils.lerp(track.startX, track.restX, p);
  const baseZ = THREE.MathUtils.lerp(track.startZ, track.restZ, p) + Math.sin(p * Math.PI) * track.arcBowZ;
  return out.set(baseX + gesture.dx, bodyRadius, baseZ + gesture.dz);
}

export function isActorOnStage(track: SphereTrack, t: number): boolean {
  if (track.role === "patient") return true;
  return t >= track.enterStart - 0.02;
}

export function createRollingActor(
  body: THREE.Mesh,
  head: THREE.Mesh,
  light: THREE.PointLight,
  floorGlow: THREE.Mesh,
  contactShadow: THREE.Mesh,
  track: SphereTrack,
): RollingActor {
  const headReach = head.position.y - bodyRadius;
  const baseQuat = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(track.initialTiltX, track.initialYaw, track.initialTiltZ, "YXZ"),
  );
  const rollQuat = baseQuat.clone();
  const prevPos = sampleActorPosition(track, 0, false, new THREE.Vector3());

  const actor: RollingActor = {
    body,
    head,
    light,
    floorGlow,
    contactShadow,
    track,
    headReach,
    prevPos,
    prevSpin: 0,
    baseQuat,
    rollQuat,
  };
  resetActorPose(actor, 0, false);
  return actor;
}

export type ActorMotionMode = "rolling" | "directional" | "mosaic";

export function resetActorPose(
  actor: RollingActor,
  t: number,
  continuousAmbient = false,
  motionMode: ActorMotionMode = "rolling",
) {
  sampleActorPosition(actor.track, t, continuousAmbient, actor.prevPos);
  actor.prevSpin = sampleThinkingGestures(actor.track, t, continuousAmbient).spinAngle;
  actor.rollQuat.copy(actor.baseQuat);
  applyActorTransform(actor, t, actor.prevPos, continuousAmbient, false, motionMode);
}

export function stepActor(
  actor: RollingActor,
  t: number,
  continuousAmbient: boolean,
  motionMode: ActorMotionMode = "rolling",
) {
  sampleActorPosition(actor.track, t, continuousAmbient, tmpPos);
  applyActorTransform(actor, t, tmpPos, continuousAmbient, true, motionMode);
}

/** Shortest signed angle difference from `a` to `b` in [-PI, PI] */
function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function applyActorTransform(
  actor: RollingActor,
  t: number,
  nextPos: THREE.Vector3,
  continuousAmbient: boolean,
  accumulateRoll: boolean,
  motionMode: ActorMotionMode,
) {
  const directionalBody = motionMode === "directional";
  const faceForwardHead = motionMode === "directional" || motionMode === "mosaic";
  const gesture = sampleThinkingGestures(actor.track, t, continuousAmbient);

  // Sample upcoming position for smooth velocity / heading lookahead.
  sampleActorPosition(actor.track, t + 0.14, continuousAmbient, tmpAhead);
  const velX = (tmpAhead.x - nextPos.x) / 0.14;
  const velZ = (tmpAhead.z - nextPos.z) / 0.14;
  const speed = Math.hypot(velX, velZ);

  if (accumulateRoll && !directionalBody) {
    tmpDelta.subVectors(nextPos, actor.prevPos);
    tmpDelta.y = 0;
    const dist = tmpDelta.length();
    if (dist > 1e-6) {
      // Exact no-slip rolling on the XZ plane: axis = up x displacement, angle = dist / R.
      tmpAxis.set(tmpDelta.z, 0, -tmpDelta.x).normalize();
      tmpStepQuat.setFromAxisAngle(tmpAxis, dist / bodyRadius);
      actor.rollQuat.premultiply(tmpStepQuat).normalize();
    }

    const spinDelta = gesture.spinAngle - actor.prevSpin;
    if (Math.abs(spinDelta) > 1e-6) {
      tmpSpinQuat.setFromAxisAngle(UP, spinDelta);
      actor.rollQuat.premultiply(tmpSpinQuat).normalize();
    }
  }

  actor.prevPos.copy(nextPos);
  actor.prevSpin = gesture.spinAngle;
  actor.body.position.copy(nextPos);

  let restYaw = 0;
  if (actor.track.role === "helper") {
    const toPatientX = SPHERE_TRACKS[0].restX - nextPos.x;
    const toPatientZ = SPHERE_TRACKS[0].restZ - nextPos.z;
    restYaw = Math.atan2(toPatientX, toPatientZ) * 0.42;
  }
  const travelYaw = speed > 0.04 ? Math.atan2(velX, velZ) : restYaw;
  const moveBlend = THREE.MathUtils.smoothstep(speed, 0.12, 2.2);

  if (directionalBody) {
    // Directional vertical-stripe motion: body stays upright and steers its center meridian
    // into travel direction while arriving/pacing, angling inward toward the patient at rest.
    const bodyBaseYaw = lerpAngle(restYaw, travelYaw, moveBlend * 0.92);
    const bodyYaw = bodyBaseYaw + gesture.spinAngle + gesture.yawOffset * 0.55;
    const leanAmt = Math.min(0.24, speed * 0.045);
    tmpYawQuat.setFromAxisAngle(UP, bodyYaw);
    tmpPitchQuat.setFromAxisAngle(RIGHT, leanAmt + gesture.nodPitch * 0.18);
    tmpTiltQuat.setFromAxisAngle(FORWARD, -gesture.tiltRoll * 0.35);
    actor.body.quaternion.copy(tmpYawQuat).multiply(tmpPitchQuat).multiply(tmpTiltQuat);
  } else {
    actor.body.quaternion.copy(actor.rollQuat);
  }

  // Head lean & gaze orientation:
  // - In "directional" & "mosaic" modes, head +Z actively leads travel & faces forward/inward
  //   so the vertical center stripe or little face circle clearly shows gaze direction.
  tmpAhead.sub(nextPos).multiplyScalar(faceForwardHead ? 1.45 : 1.35);
  let extraYaw = gesture.yawOffset;
  if (actor.track.role === "helper") {
    const arrived = THREE.MathUtils.smootherstep(
      t,
      actor.track.enterStart + actor.track.enterDuration * 0.75,
      actor.track.enterStart + actor.track.enterDuration + 0.4,
    );
    const toPatientX = SPHERE_TRACKS[0].restX - nextPos.x;
    const toPatientZ = SPHERE_TRACKS[0].restZ - nextPos.z;
    const toLen = Math.hypot(toPatientX, toPatientZ) || 1;
    tmpAhead.x += (toPatientX / toLen) * 0.15 * arrived;
    tmpAhead.z += (toPatientZ / toLen) * 0.15 * arrived;
    if (!faceForwardHead) {
      extraYaw += Math.atan2(toPatientX, toPatientZ) * 0.35 * arrived;
    }
  }
  tmpAhead.z += gesture.nodPitch * 0.32;
  tmpAhead.x += gesture.tiltRoll * 0.28;
  tmpAhead.y = actor.headReach;
  tmpAhead.normalize();

  const headYaw = faceForwardHead
    ? lerpAngle(restYaw, travelYaw, Math.min(1, moveBlend * 1.15)) + gesture.yawOffset * 1.15
    : actor.track.initialYaw + extraYaw;

  actor.head.position.copy(nextPos).addScaledVector(tmpAhead, actor.headReach + gesture.headBob);
  tmpHeadQuat.setFromUnitVectors(UP, tmpAhead);
  tmpYawQuat.setFromAxisAngle(UP, headYaw);
  tmpPitchQuat.setFromAxisAngle(RIGHT, gesture.nodPitch);
  tmpTiltQuat.setFromAxisAngle(FORWARD, -gesture.tiltRoll);
  actor.head.quaternion.copy(tmpHeadQuat).multiply(tmpYawQuat).multiply(tmpPitchQuat).multiply(tmpTiltQuat);

  actor.light.position.set(nextPos.x, bodyRadius * 0.92, nextPos.z);
  actor.floorGlow.position.set(nextPos.x, 0.005, nextPos.z);
  actor.contactShadow.position.set(nextPos.x, 0.002, nextPos.z);
}
