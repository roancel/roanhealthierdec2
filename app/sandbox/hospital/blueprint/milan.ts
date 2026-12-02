import * as T from "three";
import { floorY, pitch } from "../building";
import { createInkMaterial } from "./ink";

export const milanFloors = 5;
export const milanLiftX = 36;
type Point = [x: number, y: number];

// Separate pavilions meet at a recessed glazed link. These stations set the
// actual roof heights; the mullions and top-floor rooms fit beneath them.
const profiles: Point[][] = [
  [[-45, 19.5], [-33, 19.15], [-14, 15.85]],
  [[-11.7, 16.8], [12, 20], [30, 19.15], [45, 19.65]],
];

export function buildMilanHospital(scene: T.Scene) {
  const geometry = new T.BoxGeometry();
  const ink = createInkMaterial();
  const boxes: { matrix: T.Matrix4; color: T.Color }[] = [];
  const part = new T.Object3D();
  const paper = "#ffffff", steel = "#000000", cut = "#000000";

  function box(x: number, y: number, z: number, w: number, h: number, d: number,
    color = paper, angle = 0) {
    part.position.set(x, y, z);
    part.scale.set(w, h, d);
    part.rotation.z = angle;
    part.updateMatrix();
    boxes.push({ matrix: part.matrix.clone(), color: new T.Color(color) });
  }

  function beam(x1: number, y1: number, x2: number, y2: number, z: number,
    thickness: number, depth: number, color = steel) {
    box((x1 + x2) / 2, (y1 + y2) / 2, z, Math.hypot(x2 - x1, y2 - y1),
      thickness, depth, color, Math.atan2(y2 - y1, x2 - x1));
  }

  const lobbyCeiling = floorY(1);
  const backWall = new T.MeshBasicMaterial({ color: paper });
  const walls: T.Mesh<T.ExtrudeGeometry, T.MeshBasicMaterial>[] = [];
  for (const stations of profiles) {
    const start = stations[0][0], end = stations[stations.length - 1][0];
    const middle = (start + end) / 2, width = end - start;
    const outline = new T.Shape();
    outline.moveTo(start, lobbyCeiling);
    for (const [x, y] of stations) outline.lineTo(x, y);
    outline.lineTo(end, lobbyCeiling);
    outline.closePath();
    const wall = new T.Mesh(new T.ExtrudeGeometry(outline, { depth: 0.18, bevelEnabled: false }), backWall);
    wall.position.z = -4;
    scene.add(wall);
    walls.push(wall);

    for (let span = 1; span < stations.length; span++) {
      const [x1, y1] = stations[span - 1], [x2, y2] = stations[span];
      beam(x1, y1, x2, y2, 0, 0.2, 8.3, cut);
      const panes = Math.round((x2 - x1) / 1.25);
      for (let bay = 0; bay <= panes; bay++) {
        if (span > 1 && bay === 0) continue;
        const x = T.MathUtils.lerp(x1, x2, bay / panes);
        const top = T.MathUtils.lerp(y1, y2, bay / panes);
        const edge = x === start || x === end;
        box(x, (top + lobbyCeiling) / 2, 4, edge ? 0.2 : 0.056, top - lobbyCeiling, 0.14, edge ? cut : steel);
      }
    }

    for (let level = 1; level < milanFloors; level++) {
      const y = floorY(level);
      box(middle, y - 0.12, 0, width, level === 1 ? 0.35 : 0.16, 7.8, cut);
      box(middle, y + 0.64, 3.6, width, 0.035, 0.06, "#000000");
      for (let room = 0, x = start + 3; x + 2 < end; x += 6, room++) {
        const clearance = level === milanFloors - 1 ? 1.52 : pitch - 0.25;
        box(x - 2.9, y + clearance / 2, -1.1, 0.1, clearance, 4.2);
        if ((room + level) % 3 === 0) {
          // Reception desk with monitor and open shelving against the rear wall.
          box(x, y + 0.47, -1.2, 2.8, 0.94, 0.9);
          box(x, y + 1, -1.1, 2.95, 0.1, 1);
          box(x + 0.7, y + 1.28, -1.4, 0.68, 0.4, 0.08);
        } else {
          box(x, y + 0.34, -0.6, 1.85, 0.44, 0.75);
          box(x, y + 0.64, -0.6, 2.18, 0.17, 0.86);
          box(x - 0.73, y + 0.79, -0.6, 0.58, 0.13, 0.69);
          box(x + 1.5, y + 1.15, -2.8, 0.75, 0.44, 0.09);
        }
      }
    }
  }

  // A setback in the curtain wall shelters an upper-floor loggia.
  box(17, 15.87, 4.16, 10.6, 1.92, 0.24);
  box(17, 16.85, 4.33, 10.8, 0.15, 0.36, cut);
  for (let x = 11.7; x <= 22.4; x += 1.325) box(x, 15.87, 4.35, 0.07, 1.9, 0.2, steel);

  // Set-back ground-floor glazing, a covered drop-off and splayed piers.
  box(0, 0.32, 0, 86, 0.4, 6.5, cut);
  box(0, 2.05, -2.5, 79.5, 2.95, 0.15);
  for (let x = -39; x <= 39; x += 3) box(x, 2.1, -1.65, 0.09, 3.2, 0.17, steel);
  for (const x of [-38, -22, 0, 18, 38]) {
    beam(x, 0.51, x - 1.6, lobbyCeiling - 0.2, 2.6, 0.32, 0.68, cut);
    beam(x, 0.51, x + 1.6, lobbyCeiling - 0.2, 2.6, 0.32, 0.68, cut);
  }
  box(-5.5, 2.84, 3.45, 10.6, 0.19, 3, cut);
  for (const x of [-7.1, -5.85, -4.55, -3.3]) box(x, 1.6, 1.1, 0.08, 2.15, 0.14, steel);
  box(-10.3, 2.05, 3.52, 1.3, 0.4, 0.16, cut);
  box(-10.3, 2.05, 3.54, 0.4, 1.3, 0.16, cut);

  // Glazed bridges through the roof notch connect the galleries to the lift.
  for (let level = 1; level < milanFloors; level++) {
    const y = floorY(level);
    box(-12.85, y - 0.12, 0.2, 2.3, 0.24, 5.8, steel);
    box(-12.85, y + 1.1, 3.1, 2.3, 0.055, 0.08, steel);
  }
  for (const x of [milanLiftX - 0.96, milanLiftX + 0.96]) {
    box(x, 7.94, 2.8, 0.11, 15.74, 0.28, steel);
  }
  box(milanLiftX, 15.86, 2.8, 2.15, 0.22, 1.65, cut);
  box(0, -0.04, 0, 98, 0.07, 0.1, steel);
  for (let x = -38; x <= 39; x += 9.5) {
    box(x, -0.22, 0, 0.45, 0.44, 1.2);
    box(x, -0.54, 0, 1.6, 0.22, 1.7);
  }

  const model = new T.InstancedMesh(geometry, ink, boxes.length);
  boxes.forEach(({ matrix, color }, i) => {
    model.setMatrixAt(i, matrix);
    model.setColorAt(i, color);
  });
  scene.add(model);
  return () => {
    scene.remove(model, ...walls);
    model.dispose();
    geometry.dispose();
    ink.dispose();
    for (const wall of walls) wall.geometry.dispose();
    backWall.dispose();
  };
}
