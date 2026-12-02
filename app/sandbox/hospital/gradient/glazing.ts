import * as T from "three";
import { capsulePlan, curtainWallInset } from "./footprint";
import { TowerFabric } from "../tower-fabric";

// Round joints present the same fine profile on flat glass and around the bends.
export const windowJointDiameter = 0.018;
export function windowJoint(f: TowerFabric, jointMaterial: T.Material, x: number, y: number, z: number, height: number) {
  f.put(f.cylinder, jointMaterial, [x, y, z], [windowJointDiameter, height, windowJointDiameter]);
}

// One bent sheet per end with radial normals for continuous specular reflections.
export function makeCurtainWall(f: TowerFabric, jointMaterial: T.Material, glass: T.Material) {
  const end = new T.PlaneGeometry(1, 1, 64, 1);
  const position = end.getAttribute("position");
  const normal = end.getAttribute("normal");
  const uv = end.getAttribute("uv");
  for (let i = 0; i < position.count; i++) {
    const angle = Math.PI * uv.getX(i);
    const x = Math.sin(angle), z = Math.cos(angle);
    position.setXYZ(i, x, position.getY(i), z);
    normal.setXYZ(i, x, 0, z);
  }

  return function enclose(left: number, right: number, back: number, front: number,
    y: number, height: number, entrance: boolean) {
    const { leftCenter: x0, rightCenter: x1, centerZ, radius } = capsulePlan(left, right, back, front);
    const glassRadius = radius - curtainWallInset;
    const z = centerZ + glassRadius;
    const rear = centerZ - glassRadius;
    const mid = y + height / 2;
    for (const [cx, rotation] of [[x0, Math.PI], [x1, 0]]) {
      f.put(end, glass, [cx, mid, centerZ], [glassRadius, height, glassRadius], "#fff", [0, rotation, 0]);
      for (let joint = 1; joint < 4; joint++) {
        const angle = rotation + joint * Math.PI / 4;
        const x = cx + glassRadius * Math.sin(angle);
        const depth = centerZ + glassRadius * Math.cos(angle);
        windowJoint(f, jointMaterial, x, mid, depth, height);
      }
    }

    function frontPanes(start: number, end: number, sill = y) {
      const count = Math.max(1, Math.round((end - start) / 3.5));
      const w = (end - start) / count;
      const h = y + height - sill;
      for (let i = 0; i < count; i++) {
        f.put(f.plane, glass, [start + (i + 0.5) * w, sill + h / 2, z], [w, h, 1]);
        windowJoint(f, jointMaterial, start + i * w, sill + h / 2, z, h);
      }
    }
    if (entrance) {
      frontPanes(x0, doorLeft);
      frontPanes(doorLeft, doorRight, y + doorHeight);
      frontPanes(doorRight, x1);
    } else frontPanes(x0, x1);
    windowJoint(f, jointMaterial, x1, mid, z, height);
    const rearBays = 3;
    const bayWidth = (x1 - x0) / rearBays;
    for (let bay = 0; bay < rearBays; bay++) {
      const jamb = x0 + bay * bayWidth;
      f.put(f.plane, glass, [jamb + bayWidth / 2, mid, rear], [bayWidth, height, 1]);
      windowJoint(f, jointMaterial, jamb, mid, rear, height);
    }
    windowJoint(f, jointMaterial, x1, mid, rear, height);
  };
}

export const doorLeft = -3.995;
export const doorRight = 0.525;
export const doorHeight = 2.45;
