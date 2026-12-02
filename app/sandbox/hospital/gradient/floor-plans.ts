import * as T from "three";
import { type TowerFabric, type TowerMaterials } from "../tower-fabric";

export type Room = "exam" | "scan" | "consult" | "bench" | "lab" | "therapy";
export type Ramp = { from: number; to: number; z: number };
type FloorPlan = {
  rooms: [kind: Room, x: number, depthOffset: number][];
  dividers: number[];
  ramp?: Ramp;
};

// Positions are in model metres. Keep the front gallery free for through traffic.
export const floorPlans: FloorPlan[] = [
  { rooms: [["bench", -7.25, 0.4], ["consult", 2.5, -0.35]], dividers: [-5.62, -0.77] },
  { rooms: [["consult", -7.45, 0.2], ["scan", 2.15, -0.45]], dividers: [] },
  { rooms: [["lab", -6.8, -0.45], ["exam", -1.7, -0.95], ["consult", 3.55, -0.5]], dividers: [0.5],
    ramp: { from: -7.95, to: -2.35, z: 1.24 } },
  { rooms: [["exam", -6.25, -0.7], ["bench", 0.7, -0.35]], dividers: [] },
  { rooms: [["lab", -6.95, 0.2], ["exam", -2.85, -0.2], ["bench", 3.05, 0.35]], dividers: [-4.9, 0.05] },
  { rooms: [["consult", -6.65, 0.6], ["lab", -1.9, -0.7], ["exam", 3.25, -0.5]], dividers: [-4.25],
    ramp: { from: 4.2, to: -1.4, z: 1.48 } },
  { rooms: [["scan", -5.55, 0.35], ["lab", 1.45, -0.65]], dividers: [] },
  { rooms: [["exam", -7.1, 0.1], ["consult", -3.2, -0.55], ["lab", 2.9, 0.35]], dividers: [-5.1, -0.65] },
  { rooms: [["therapy", -5.2, 0.35], ["therapy", 1.9, -0.45]], dividers: [] },
  { rooms: [["bench", -6.9, 0.1], ["exam", -2.9, -0.35], ["consult", 3.15, 0.45]], dividers: [0.2] },
  { rooms: [["consult", -6.8, 0.5], ["exam", -1.65, -1.0], ["lab", 3.05, -0.45]], dividers: [],
    ramp: { from: -4.55, to: 1.35, z: 0.88 } },
  { rooms: [["scan", -6.0, 0.15], ["lab", -2.3, -0.85], ["bench", 3.15, -0.45]], dividers: [-4.1] },
];

const halfWidth = 0.60;
const firstOpenFraction = 0.20;

export function rampOpening({ from, to, z }: Ramp) {
  const low = from + (to - from) * firstOpenFraction;
  const clearance = halfWidth + 0.06;
  const opening = new T.Path();
  opening.moveTo(low, -z - clearance);
  opening.lineTo(to, -z - clearance);
  opening.lineTo(to, -z + clearance);
  opening.lineTo(low, -z + clearance);
  opening.closePath();
  return opening;
}

export function addStairRamp(f: TowerFabric, m: TowerMaterials, { from, to, z }: Ramp, y: number, rise: number) {
  const run = to - from;
  const slab = 0.12;
  // A continuous rolling surface beside a narrow flight of steps, both flush at the landing.
  const stairWidth = 0.4;
  function deck(profile: T.Shape, width: number, back: number, name: string) {
    profile.lineTo(run, rise - slab);
    profile.lineTo(0, -slab);
    profile.closePath();
    const geometry = new T.ExtrudeGeometry(profile, { depth: width, bevelEnabled: false });
    geometry.name = name;
    f.put(geometry, m.stone, [from, y, back], [1, 1, 1]);
  }
  const slope = new T.Shape();
  slope.moveTo(0, 0);
  slope.lineTo(run, rise);
  deck(slope, 2 * halfWidth - stairWidth, z - halfWidth + stairWidth, "Inter-floor ramp");

  const stairs = new T.Shape();
  stairs.moveTo(0, 0);
  const steps = Math.ceil(rise / 0.18);
  for (let i = 1; i <= steps; i++) {
    stairs.lineTo(run * (i - 1) / steps, rise * i / steps);
    stairs.lineTo(run * i / steps, rise * i / steps);
  }
  deck(stairs, stairWidth, z - halfWidth, "Inter-floor stairs");

  const railHeight = 0.63;
  const railWidth = 0.034;
  const low = from + run * firstOpenFraction;
  for (const side of [-1, 1]) {
    const railZ = z + side * (halfWidth - 0.035);
    const angle = Math.atan2(rise, run);
    f.put(f.cylinder, m.steel, [(from + to) / 2, y + rise / 2 + railHeight, railZ],
      [railWidth, Math.hypot(run, rise), railWidth], "#fff", [0, 0, angle - Math.PI / 2]);
    for (const t of [0, 0.5, 1]) {
      f.put(f.cylinder, m.steel, [from + t * run, y + t * rise + railHeight / 2, railZ],
        [railWidth, railHeight, railWidth]);
    }
    // Guard the cutout on the receiving floor, leaving the high end open for passage.
    const guardZ = z + side * (halfWidth + 0.09);
    const guardY = y + rise + railHeight / 2;
    f.put(f.cylinder, m.steel, [(low + to) / 2, guardY + railHeight / 2, guardZ],
      [railWidth, Math.abs(to - low), railWidth], "#fff", [0, 0, Math.PI / 2]);
    for (const x of [low, to]) f.put(f.cylinder, m.steel, [x, guardY, guardZ], [railWidth, railHeight, railWidth]);
  }
  f.put(f.cylinder, m.steel, [low, y + rise + railHeight, z],
    [railWidth, 2 * (halfWidth + 0.09), railWidth], "#fff", [Math.PI / 2, 0, 0]);
}
