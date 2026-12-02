import * as T from "three";
import { createInkMaterial } from "./blueprint/ink";
import { terracedLiftWidth, terracedBayCount, terracedLifts, terracedRoof, terraceSlabThickness } from "./blueprint/terraced";
import { buildGrounds } from "./grounds";

export const stories = 6;
export const pitch = 3.45;
export const floorY = (level: number) => 0.52 + level * pitch;
const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const steel = "#a6bfbe",
  white = "#e2e8df",
  iron = "#394f54",
  red = "#ce391f";
const rampZ = 5.25;
const columnRadius = 0.115;

export const promenade = [V(-30, floorY(0), rampZ)];
for (let level = 0; level < stories - 1; level++) {
  const x = -30 + level * 12;
  promenade.push(
    V(x + 3.6, floorY(level), rampZ),
    V(x + 10.6, floorY(level + 1), rampZ),
    V(x + 12, floorY(level + 1), rampZ),
  );
}

const groundGallery = [V(-30, floorY(0), rampZ), V(30, floorY(0), rampZ)];

export function buildHospital(scene: T.Scene, blueprint = false, terraced = false) {
  const walkway = terraced ? groundGallery : promenade;
  const lifts = terraced ? terracedLifts : [{ x: 32.19, z: 3, floors: stories }];
  const cube = new T.BoxGeometry();
  const cylinder = new T.CylinderGeometry(1, 1, 1, 10);
  const solid = new T.MeshStandardMaterial({
    roughness: 0.68,
    metalness: 0.08,
  });
  const glass = new T.MeshStandardMaterial({
    color: "#b9eced",
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    side: T.DoubleSide,
    roughness: 0.28,
  });
  const inkFaces = blueprint ? createInkMaterial() : undefined;
  const inkBars = blueprint ? new T.MeshBasicMaterial() : undefined;
  const scannerEdges: number[] = [];
  const canopyVertices: number[] = [];
  const batches = new Map<
    T.BufferGeometry,
    Map<T.Material, { matrix: T.Matrix4; color: T.Color }[]>
  >();
  const labels: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = [];
  const up = V(0, 1, 0);
  const rotation = new T.Quaternion();
  const transform = new T.Object3D();

  function add(
    geo: T.BufferGeometry,
    pos: T.Vector3,
    scale: T.Vector3,
    color: string,
    material: T.Material = solid,
    quaternion?: T.Quaternion,
  ) {
    if (blueprint && material === glass) return;
    if (inkFaces && inkBars) {
      // Isolate the main block and the cut grade line from the surrounding campus.
      if (pos.z < -10 || pos.z > 7) return;
      if (geo === cylinder) {
        material = inkBars;
        color = "#000000";
      } else {
        material = inkFaces;
        const isSlab = scale.x > (terraced ? 20 : 50) && scale.y < 0.5 && scale.z > 1;
        const cut = isSlab || color === red;
        color = cut ? "#000000" : "#ffffff";
      }
    }
    transform.position.copy(pos);
    transform.scale.copy(scale);
    if (quaternion) transform.quaternion.copy(quaternion);
    else transform.quaternion.identity();
    transform.updateMatrix();
    let byMaterial = batches.get(geo);
    if (!byMaterial) batches.set(geo, (byMaterial = new Map()));
    let entries = byMaterial.get(material);
    if (!entries) byMaterial.set(material, (entries = []));
    entries.push({
      matrix: transform.matrix.clone(),
      color: new T.Color(color),
    });
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    m?: T.Material,
  ) {
    add(cube, V(x, y, z), V(w, h, d), c, m);
  }
  function bar(a: T.Vector3, b: T.Vector3, r: number, c: string) {
    const delta = b.clone().sub(a);
    const length = delta.length();
    rotation.setFromUnitVectors(up, delta.normalize());
    add(cylinder, a.clone().lerp(b, 0.5), V(r, length, r), c, solid, rotation);
  }
  function sign(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    background: string,
    ink: string,
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = Math.round((1024 * h) / w);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = blueprint ? "#ffffff" : background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = blueprint ? "#000000" : ink;
    ctx.font =
      "600 " +
      Math.round(canvas.height * 0.64) +
      "px Helvetica, Arial, sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText(
      text,
      canvas.height * 0.3,
      canvas.height * 0.52,
      canvas.width - canvas.height * 0.6,
    );
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const label = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map }),
    );
    label.position.set(x, y, z);
    scene.add(label);
    labels.push(label);
  }

  // Recessed clinical rooms sit behind an open gallery on every level.
  const rooms = [
    "ADMISSIONS",
    "IMAGING",
    "SURGERY",
    "ACUTE CARE",
    "RECOVERY",
    "RESEARCH",
  ];
  const wallColors = ["#759c9e", "#d0b98f", "#a2c1b7", "#5f878e", "#c6c7b8"];
  for (let l = 0; l < stories; l++) {
    const y = floorY(l);
    const bays = terraced ? terracedBayCount(l) : 12;
    const span = 5 * bays;
    const center = (span - 60) / 2;
    box(center, y - 0.17, 0, span + 2.5, 0.32, 7.8, "#afb9b4");
    box(center, y - 0.1, 3.94, span + 2.5, 0.13, 0.16, white);
    const wallInset = bays < 12 ? 1 : 0;
    box(center - wallInset / 2, y + 1.55, -3.1, span + 2 - wallInset, 3.15, 0.22, "#8da5a4");
    for (let bay = 0; bay < bays; bay++) {
      const x = -27.5 + bay * 5;
      const shade = wallColors[(bay * 3 + l * 7) % wallColors.length];
      box(x, y + 1.4, -2.85, 4.84, 2.8, 0.16, shade);
      box(x - 2.36, y + 1.46, -0.9, 0.13, 2.93, 4.15, white);
      box(x, y + 2.96, -0.3, 3.9, 0.085, 0.3, "#fff4cd");
      // Transom glazing, door frame and alternating beds, benches and scan gantries.
      box(x, y + 2.69, 1.25, 4.65, 0.075, 0.1, steel);
      box(x + 1.5, y + 1.34, 1.25, 0.065, 2.7, 0.1, iron);
      box(x - 0.46, y + 1.34, 1.25, 3.75, 2.64, 0.035, "#dffffc", glass);
      const scanner = (l === 1 && bay % 3 === 0) || (l === 2 && bay === 6);
      if (scanner) {
        const centerY = y + 0.95;
        if (blueprint) {
          for (const radius of [0.93, 0.56]) {
            const rim = new T.EllipseCurve(x, centerY, radius, radius).getPoints(64);
            for (let i = 1; i < rim.length; i++) {
              scannerEdges.push(rim[i - 1].x, rim[i - 1].y, -0.06, rim[i].x, rim[i].y, -0.06);
            }
          }
        } else {
          add(
            cylinder,
            V(x, centerY, -0.4),
            V(0.93, 0.59, 0.93),
            "#d9e5db",
            solid,
            new T.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2),
          );
          add(
            cylinder,
            V(x, centerY, -0.06),
            V(0.56, 0.1, 0.56),
            "#58767a",
            solid,
            new T.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2),
          );
        }
        box(x, y + 0.52, 0.35, 0.72, 0.13, 1.5, white);
      } else if ((bay + 2 * l) % 5 === 1 || l === 0) {
        // Glazed consultation pods and reception islands.
        box(x - 0.5, y + 0.56, -0.3, 2.1, 1.1, 0.74, "#698985");
        box(x - 0.5, y + 1.18, -0.3, 2.24, 0.13, 0.87, white);
        box(x + 0.06, y + 1.5, -0.25, 0.5, 0.4, 0.08, iron);
        for (let j = 0; j < 6; j++)
          box(
            x - 1.35 + j * 0.22,
            y + 0.96,
            -2.55,
            0.12,
            1.84,
            0.16,
            "#b9956d",
          );
      } else if ((bay + l) % 4 === 0 || l === 5) {
        box(x - 0.1, y + 0.95, -1.15, 3.3, 0.14, 0.72, white);
        for (const xx of [x - 1.35, x + 1.15]) {
          box(xx, y + 0.45, -1.15, 0.55, 0.89, 0.69, "#718b86");
          box(xx, y + 1.3, -1.12, 0.7, 0.47, 0.08, iron);
          box(xx, y + 1.31, -1.06, 0.57, 0.32, 0.05, "#91bac0");
        }
        for (let j = 0; j < 9; j++)
          box(x - 1.9 + j * 0.45, y + 2.15, -2.62, 0.37, 0.78, 0.29, "#c5d4c7");
      } else {
        box(x - 0.35, y + 0.34, -0.47, 1.9, 0.55, 0.58, "#798e8e");
        box(x - 0.35, y + 0.67, -0.44, 2.05, 0.18, 0.78, white);
        box(x - 0.94, y + 0.8, -0.45, 0.45, 0.14, 0.64, "#d1e2d7");
        box(x + 1.0, y + 1.48, -1.48, 0.72, 0.48, 0.09, iron);
        box(x + 1.0, y + 1.49, -1.42, 0.56, 0.32, 0.05, "#8dd2cb");
      }
      box(x, y + 2.9, 1.42, 4.9, 0.11, 0.2, "#6d8080");
      for (const divider of [-1.6, -0.66, 0.28, 1.22]) {
        box(x + divider, y + 2.47, 1.27, 0.038, 0.41, 0.07, iron);
      }
      if ((bay + l) % 4 === 2) {
        for (let j = 0; j < 9; j++)
          box(x - 1.95 + j * 0.23, y + 1.51, 0.98, 0.11, 2.14, 0.14, "#799a96");
      }
      for (const xx of [x - 2.5, x]) {
        box(xx, y + 0.46, 3.63, 0.055, 0.9, 0.055, iron);
      }
    }
    for (const dy of [-0.28, -0.4])
      bar(V(-31, y + dy, 3.63), V(span - 29, y + dy, 3.63), 0.039, "#53676d");
    box(center, y + 0.89, 3.63, span + 2, 0.07, 0.08, steel);
    box(center, y + 0.4, 3.63, span + 2, 0.034, 0.045, steel);
    sign(
      rooms[l],
      Math.min(-18 + (l % 3) * 15, span - 33),
      y + 2.38,
      1.48,
      3.9,
      0.45,
      "#244648",
      "#e3efdd",
    );
    sign("0" + (l + 1), span - 29.63 - wallInset, y + 1.6, 3.72, 0.96, 0.78, "#253e41", "#e5ede0");
  }
  const roof = floorY(stories);
  if (terraced) {
    const profile = terracedRoof(floorY);
    for (let i = 1; i < profile.length; i++) {
      const [x1, y1] = profile[i - 1], [x2, y2] = profile[i];
      const angle = Math.atan2(y2 - y1, x2 - x1);
      add(cube, V((x1 + x2) / 2, (y1 + y2) / 2, 0),
        V(Math.hypot(x2 - x1, y2 - y1) + 0.04, terraceSlabThickness, 8.2), red, solid,
        new T.Quaternion().setFromAxisAngle(V(0, 0, 1), angle));
      if (y1 === y2 && i > 1) {
        bar(V(x1, y1 + 0.93, 3.85), V(x2, y2 + 0.93, 3.85), 0.037, steel);
        const posts = Math.ceil((x2 - x1) / 3.4);
        for (let j = 1; j <= posts; j++) {
          const x = x1 + (x2 - x1) * j / posts - 0.12;
          bar(V(x, y1, 3.85), V(x, y1 + 0.93, 3.85), 0.03, steel);
        }
      }
    }
    box(-18.45, roof - 0.12, 0, 26.1, 0.24, 8, white);
    box(-31.4, roof + 0.84, 0, 0.18, 1.78, 8, steel);
  } else {
    box(0, roof - 0.2, 0, 63, 0.33, 8.2, "#dce2d6");
    box(0, roof + 0.12, 3.85, 63, 0.32, 0.12, white);
  }
  for (let bay = 0; bay <= 12; bay++) {
    const x = -30 + bay * 5;
    const levels = terraced ? (x <= 0 ? 6 : x <= 5 ? 5 : 4) : stories;
    const columnTop = terraced ? floorY(levels) : roof + 1;
    for (const z of [-3.6, 3.9]) {
      bar(V(x, 0, z), V(x, columnTop, z), columnRadius, steel);
      if (!terraced || x < -5.8) bar(V(x, roof + 0.75, z), V(x, roof + 0.15, -z), 0.065, steel);
    }
    if (bay === 12) break;
    const braced = terraced ? terracedLifts.some(lift => lift.bay === bay) : bay % 3 === 0 || bay === 11;
    for (let l = 0; l < levels; l++) {
      if (terraced && bay >= terracedBayCount(l)) continue;
      const y = floorY(l);
      // Exposed diagonal bracing in selected bays leaves the wards visible.
      if (braced) {
        bar(V(x + 0.08, y, 4), V(x + 4.92, y + pitch - 0.22, 4), 0.062, steel);
        bar(V(x + 4.92, y, 4), V(x + 0.08, y + pitch - 0.22, 4), 0.052, steel);
      }
    }
    if (terraced && x >= -10) continue;
    bar(V(x, roof + 0.12, 3.9), V(x + 2.5, roof + 1.05, 3.9), 0.082, steel);
    bar(V(x + 2.5, roof + 1.05, 3.9), V(x + 5, roof + 0.12, 3.9), 0.082, steel);
  }
  bar(V(-31, roof + 1.02, 3.9), V(terraced ? -6 : 31, roof + 1.02, 3.9), 0.075, white);
  // Rooftop plant, louvres, twin risers and the hospital's illuminated cross.
  for (const x of (terraced ? [-24, -17] : [-24, -17, 2, 11, 22])) {
    box(x, roof + 0.72, -0.7, 4.2, 1.4, 2.8, "#b5c5c0");
    for (let j = 0; j < 7; j++)
      box(x, roof + 0.22 + j * 0.16, 0.74, 3.65, 0.057, 0.08, iron);
    add(cylinder, V(x, roof + 1.54, -0.7), V(0.9, 0.21, 0.9), iron);
  }
  for (let i = 0; i < 3; i++) {
    const x = -31.1 - i * 0.38;
    bar(
      V(x, 0.25, 2.0),
      V(x, roof + 0.8 + i * 0.27, 2),
      0.14,
      i === 0 ? "#387eaa" : "#72949c",
    );
    bar(
      V(x, roof + 0.8 + i * 0.27, 2),
      V(-27 + i, roof + 0.8 + i * 0.27, 2),
      0.14,
      i === 0 ? "#387eaa" : "#72949c",
    );
  }
  const crossX = terraced ? -20 : -9;
  const signY = roof + (terraced ? 2.91 : 1.55);
  box(crossX, signY, 3.9, 1.8, 0.55, 0.34, red);
  box(crossX, signY, 3.9, 0.55, 1.8, 0.34, red);
  sign(
    "Healthier Hospital",
    crossX + 6,
    signY + 0.05,
    4.14,
    8.8,
    1.25,
    "#e0e6db",
    "#344b4c",
  );

  // The red promenade is one continuous path. Each landing meets its ward.
  for (let i = 1; i < walkway.length; i++) {
    const a = walkway[i - 1],
      b = walkway[i],
      delta = b.clone().sub(a);
    const mid = a.clone().lerp(b, 0.5),
      angle = Math.atan2(delta.y, delta.x);
    const q = new T.Quaternion().setFromAxisAngle(V(0, 0, 1), angle);
    add(
      cube,
      V(mid.x, mid.y - 0.12, rampZ),
      V(delta.length() + 0.04, 0.24, 1.75),
      red,
      solid,
      q,
    );
    for (const side of [-0.86, 0.86]) {
      bar(
        V(a.x, a.y + 0.56, rampZ + side),
        V(b.x, b.y + 0.56, rampZ + side),
        0.037,
        iron,
      );
      bar(
        V(a.x, a.y - 0.22, rampZ + side),
        V(b.x, b.y - 0.22, rampZ + side),
        0.078,
        red,
      );
    }
    bar(V(a.x, a.y + 1.57, rampZ), V(b.x, b.y + 1.57, rampZ), 0.045, white);
    const rings = Math.ceil(delta.length() / 1.15);
    for (let n = 0; n < rings; n++) {
      const p = a.clone().lerp(b, n / rings);
      for (let k = 0; k < 8; k++) {
        const t = (k * Math.PI) / 8,
          u = ((k + 1) * Math.PI) / 8;
        bar(
          V(p.x, p.y + 0.55 + Math.sin(t) * 1.02, rampZ + Math.cos(t) * 0.9),
          V(p.x, p.y + 0.55 + Math.sin(u) * 1.02, rampZ + Math.cos(u) * 0.9),
          0.027,
          steel,
        );
      }
      for (const dz of [-0.9, 0.9])
        bar(
          V(p.x, p.y, rampZ + dz),
          V(p.x, p.y + 0.56, rampZ + dz),
          0.028,
          steel,
        );
    }
    if (Math.abs(delta.y) < 0.01) {
      box(mid.x, mid.y - 0.12, 4.22, Math.min(1.8, delta.x), 0.24, 1.4, white);
      bar(
        V(mid.x, mid.y - 0.18, rampZ + 0.65),
        V(mid.x, Math.max(0.02, mid.y - 1.65), 3.88),
        0.085,
        iron,
      );
    }
  }
  // Clear glazing follows the barrel vault on both the level and inclined spans.
  for (let i = 1; i < walkway.length; i++) {
    const a = walkway[i - 1],
      b = walkway[i];
    for (let k = 0; k < 10; k++) {
      const corner = (p: T.Vector3, n: number) => [
        p.x,
        p.y + 0.55 + Math.sin((n * Math.PI) / 10) * 1.03,
        rampZ + Math.cos((n * Math.PI) / 10) * 0.91,
      ];
      const a0 = corner(a, k),
        a1 = corner(a, k + 1),
        b0 = corner(b, k),
        b1 = corner(b, k + 1);
      canopyVertices.push(...a0, ...a1, ...b0, ...a1, ...b1, ...b0);
    }
  }
  const canopyGeometry = new T.BufferGeometry();
  canopyGeometry.setAttribute(
    "position",
    new T.Float32BufferAttribute(canopyVertices, 3),
  );
  canopyGeometry.computeVertexNormals();
  const canopyMaterial = new T.MeshStandardMaterial({
    color: "#9fcbd1",
    metalness: 0.16,
    roughness: 0.25,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    side: T.DoubleSide,
  });
  if (!blueprint) scene.add(new T.Mesh(canopyGeometry, canopyMaterial));
  const shaftWidth = terraced ? terracedLiftWidth : 1.66;
  for (const lift of lifts) {
    const top = floorY(lift.floors) - 0.1;
    // The terraced elevation uses the existing structural column as its left rail.
    const rails = terraced ? [shaftWidth / 2] : [-shaftWidth / 2, shaftWidth / 2];
    for (const offset of rails) {
      const x = lift.x + offset;
      bar(V(x, 0, lift.z - 0.1), V(x, top, lift.z - 0.1), terraced ? columnRadius : 0.075, iron);
    }
    box(lift.x, top, lift.z - 0.1, shaftWidth + 0.32, 0.37, 1.52, iron);
    for (let level = 0; level < lift.floors; level++) {
      box(lift.x, floorY(level) - 0.15, lift.z - 0.82, shaftWidth + 0.3, 0.2, terraced ? 0.6 : 0.15, steel);
    }
  }
  const disposeGrounds = blueprint ? undefined : buildGrounds(scene);
  if (blueprint) {
    box(0, -0.06, 0, 75, 0.055, 0.1, iron);
    for (let x = -30; x <= 30; x += 5) {
      box(x, -0.23, 0, 0.33, 0.46, 1.1, white);
      box(x, -0.57, 0, 1.23, 0.23, 1.5, white);
    }
  }
  box(-15.5, floorY(0) + 2.5, 3.78, 8.4, 0.3, 2.4, "#52746f");
  sign(
    "Emergency",
    -15.5,
    floorY(0) + 2.46,
    5.02,
    4.22,
    0.53,
    "#ae432f",
    "#ffffff",
  );
  // Distant service wings flank the main section and give the plaza a horizon.
  for (const [x, y, z, w] of [
    [-43, 2.8, -24, 18],
    [41, 3.75, -28, 22],
    [-39, 2.1, -32, 31],
    [48, 2.3, -39, 25],
  ]) {
    box(x, y, z, w, y * 2, 5, "#aebbb8");
    for (let row = 1; row < 2 * y; row += 1.3)
      box(x, row, z + 2.51, w - 0.6, 0.25, 0.13, "#90a4a4");
  }
  // Slatted seats occupy the edge of the paths, leaving a clear route past each one.
  for (const [x, z] of [
    [-25, 7.9],
    [-6, 17.4],
    [23, 7.9],
    [11, 19.4],
  ]) {
    for (const dx of [-0.95, 0.95])
      box(x + dx, 0.19, z, 0.16, 0.38, 0.52, iron);
    for (let slat = 0; slat < 4; slat++) {
      box(x, 0.43, z - 0.25 + slat * 0.16, 2.85, 0.1, 0.13, "#ab8262");
    }
  }
  let scannerOutlines: T.LineSegments<T.BufferGeometry, T.LineBasicMaterial> | undefined;
  if (scannerEdges.length) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(scannerEdges, 3));
    scannerOutlines = new T.LineSegments(geometry, new T.LineBasicMaterial({ color: "#000000" }));
    scene.add(scannerOutlines);
  }
  for (const [geo, materials] of batches)
    for (const [mat, entries] of materials) {
      const mesh = new T.InstancedMesh(geo, mat, entries.length);
      entries.forEach((entry, i) => {
        mesh.setMatrixAt(i, entry.matrix);
        mesh.setColorAt(i, entry.color);
      });
      mesh.castShadow = mesh.receiveShadow = mat === solid;
      scene.add(mesh);
    }
  return () => {
    for (const object of scene.children)
      if (object instanceof T.InstancedMesh) object.dispose();
    for (const label of labels) {
      label.material.map?.dispose();
      label.material.dispose();
      label.geometry.dispose();
    }
    if (scannerOutlines) {
      scannerOutlines.removeFromParent();
      scannerOutlines.geometry.dispose();
      scannerOutlines.material.dispose();
    }
    canopyGeometry.dispose();
    canopyMaterial.dispose();
    cube.dispose();
    cylinder.dispose();
    disposeGrounds?.();
    inkFaces?.dispose();
    inkBars?.dispose();
    solid.dispose();
    glass.dispose();
  };
}
