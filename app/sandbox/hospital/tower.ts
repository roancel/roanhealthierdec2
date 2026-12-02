import * as T from "three";
import { floorY } from "./building";
import { TowerFabric, towerMaterials, shelterMaterial, interiorFloorFinish, tunableInteriorFinish } from "./tower-fabric";
import { buildGradientHorizon, buildTowerHorizon } from "./tower-horizon";
import { loadFurnishings, makeContactInk, makeRooms, type Furnishings } from "./tower-rooms";
import { createTowerGlass } from "./tower-glass";
import { capsuleOutline, capsulePlan, ceilingDiffuser, roofSlabThickness, roundSlabPerimeter, towerEnvelope, wardSlabThickness } from "./gradient/footprint";
import { createGradientSky, type SkyFactory } from "./gradient/sky";
import { makeCurtainWall } from "./gradient/glazing";
import { projectedGlass, projectedRim } from "./gradient/projected-glass";
import { rooftopMark } from "./gradient/rooftop-mark";
import { floorPlans, rampOpening, type Ramp } from "./gradient/floor-plans";
import { makeGeometricInteriors } from "./gradient/interiors";
import { buildTowerSite } from "./tower-site";

const wards = [
  "Admissions",
  "Imaging",
  "Diagnostics",
  "Acute care",
  "Day surgery",
  "Cardiology",
  "Radiology",
  "Neurology",
  "Rehabilitation",
  "Recovery",
  "Oncology",
  "Nuclear medicine",
];
export const towerFloors = wards.length;
export function towerLeftAt(level: number, gradient: boolean) {
  if (gradient) return towerEnvelope.left;
  return level >= 9 ? -8.9 : level >= 5 ? -9.85 : -10.95;
}
export const towerRoof = floorY(towerFloors);
const waterfrontLiftZ = 3.2;
const capsuleLiftZ = 0.72;
const capsuleLiftInset = 0.30;

function ribbon(
  left: number,
  right: number,
  back: number,
  front: number,
  thickness: number,
  radius: number,
  shaft: boolean,
  atrium: boolean,
  capsule: boolean,
  lift: { x: number; z: number },
  ramp?: Ramp,
) {
  const lip = thickness / 2;
  const shape = capsule ? capsuleOutline(left + lip, right - lip, back + lip, front - lip) : new T.Shape();
  if (!capsule) {
    shape.moveTo(left, -back);
    shape.lineTo(right, -back);
    shape.lineTo(right, -front + radius);
    shape.quadraticCurveTo(right, -front, right - radius, -front);
    shape.lineTo(left + radius, -front);
    shape.quadraticCurveTo(left, -front, left, -front + radius);
    shape.closePath();
  }
  if (shaft) {
    const opening = new T.Path();
    opening.moveTo(lift.x - 0.91, -(lift.z - 0.73));
    opening.lineTo(lift.x - 0.91, -(lift.z + 0.74));
    opening.lineTo(lift.x + 0.92, -(lift.z + 0.74));
    opening.lineTo(lift.x + 0.92, -(lift.z - 0.73));
    opening.closePath();
    shape.holes.push(opening);
  }
  if (ramp) shape.holes.push(rampOpening(ramp));
  if (atrium) {
    const voidPath = new T.Path();
    voidPath.moveTo(-5.62, 2.91);
    voidPath.lineTo(-5.62, -1.55);
    voidPath.lineTo(-0.77, -1.55);
    voidPath.lineTo(-0.77, 2.91);
    voidPath.closePath();
    shape.holes.push(voidPath);
  }

  const geometry = new T.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: !capsule,
    bevelSegments: 2,
    steps: capsule ? 16 : 1,
    bevelThickness: 0.014,
    bevelSize: 0.016,
    curveSegments: capsule ? 32 : 14,
  }).rotateX(-Math.PI / 2);
  if (capsule) roundSlabPerimeter(geometry, capsulePlan(left, right, back, front), thickness);
  return geometry;
}

export function buildTower(
  scene: T.Scene,
  invalidate: () => void,
  shadowChanged: () => void,
  anisotropy: number,
  manager: T.LoadingManager,
  gradient = false,
  createSky: SkyFactory = createGradientSky,
  projected = false,
) {
  const f = new TowerFabric();
  f.root.name = "Hospital tower";
  scene.add(f.root);
  const gradientSky = gradient ? createSky(manager) : null;
  const glazing = createTowerGlass(gradientSky);
  const siteMaterials = towerMaterials(f, invalidate, anisotropy, manager, gradient);
  const daylight = gradientSky?.illuminatesTower === true;
  if (daylight) siteMaterials.wood.color.set("#b97137");
  const saturation = gradientSky?.interiorSaturation;
  const m = saturation ? {
    ...siteMaterials,
    paint: tunableInteriorFinish(siteMaterials.paint, saturation),
    wood: tunableInteriorFinish(siteMaterials.wood, saturation),
  } : siteMaterials;
  const projection = projected ? projectedGlass() : null;
  const frost = projection?.interior;
  const floorFinish = gradient && !projection ? interiorFloorFinish(m.facadeStone) : null;
  const floorStone = floorFinish?.material ?? m.facadeStone;
  const contact = makeContactInk(f);
  const props: Furnishings = { chair: [], wheelchair: [], fern: [], grass: [], fig: [], succulent: [] };
  const interiors = gradient ? makeGeometricInteriors(f, m, saturation, frost) : null;
  const waterfrontRoom = gradient ? null : makeRooms(f, m, props, contact);
  const diffuser = gradient ? ceilingDiffuser() : null;
  function lightCeiling(underside: number) {
    if (diffuser) f.put(diffuser, projection?.edge ?? m.strip, [0, underside - 0.009, 0], [1, 1, 1]);
  }
  const enclose = gradient ? makeCurtainWall(f, projection?.seam ?? m.bronze, glazing.exterior) : null;
  const lift = { x: gradient ? 8.85 - capsuleLiftInset : 8.85, z: gradient ? capsuleLiftZ : waterfrontLiftZ, floors: towerFloors };
  const liftOffset = lift.z - waterfrontLiftZ;
  const slabCache = new Map<string, T.BufferGeometry>();
  const rims = new Map<string, T.BufferGeometry>();
  function slab(
    left: number,
    right: number,
    back: number,
    front: number,
    y: number,
    h: number,
    r: number,
    material: T.Material,
    shaft = false,
    atrium = false,
    ramp?: Ramp,
  ) {
    const key = [left, right, back, front, h, r, shaft, atrium, ramp?.from, ramp?.to, ramp?.z].join("/");
    let shape = slabCache.get(key);
    if (!shape) slabCache.set(key, (shape = ribbon(left, right, back, front, h, r, shaft, atrium, gradient, lift, ramp)));
    f.put(shape, projection?.plate ?? material, [0, y, 0], [1, 1, 1]);
    if (projection) {
      const rimKey = [left, right, back, front].join("/");
      let rim = rims.get(rimKey);
      if (!rim) rims.set(rimKey, (rim = projectedRim(left, right, back, front)));
      f.put(rim, projection.edge, [0, y + h / 2 - 0.0275, 0], [1, 1, 1]);
    }
  }

  // Sign faces are high-resolution type on physical plaques, including at close zoom.
  function lettering(text: string, x: number, y: number, z: number, w: number, h: number, plaque = false) {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = Math.ceil((1024 * h) / w);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = plaque ? "#efe7d8" : "#fff5de";
    ctx.font = `500 ${Math.round(c.height * (plaque ? 0.59 : 0.7))}px Helvetica, Arial, sans-serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText(text, c.width * 0.5, c.height * 0.52, c.width * 0.95);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = anisotropy;
    f.textures.add(map);
    const ink = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
    f.put(f.plane, ink, [x, y, z], [w, h, 1]);
  }
  function rail(left: number, right: number, y: number, z: number) {
    const bays = Math.ceil((right - left) / 1.48),
      step = (right - left) / bays;
    for (let i = 0; i < bays; i++) {
      const x = left + (i + 0.5) * step;
      f.put(f.plane, glazing.railing, [x, y + 0.54, z], [step - 0.025, 0.89, 1], "#d2e2de");
      for (const dx of [-0.29, 0.29]) f.box(m.bronze, [x + dx * step, y + 0.13, z + 0.008], [0.056, 0.19, 0.065]);
    }
    f.box(m.brass, [(left + right) / 2, y + 1.015, z], [right - left, 0.045, 0.058]);
    f.box(m.bronze, [(left + right) / 2, y + 0.054, z], [right - left, 0.077, 0.07]);
  }

  const { left: west, right, back, front } = towerEnvelope;
  const plan = capsulePlan(west, right, back, front);
  if (gradient) {
    slab(west, right, back, front, -0.024, 0.258, plan.radius, m.stone);
    const canopyY = floorY(0) + 2.86;
    slab(-6.37, 3.93, 2.65, 7.33, canopyY - 0.219, 0.438, 2.34, m.facadeStone);
  }
  for (let level = 0; level < towerFloors; level++) {
    const y = floorY(level),
      left = towerLeftAt(level, gradient);
    const radius = gradient ? plan.radius : 0.75;
    if (gradient) {
      // The white slab is continuous around the perimeter. Seat the light in its underside.
      slab(left, right, back, front, y - wardSlabThickness, wardSlabThickness, radius, floorStone, true, level === 1, floorPlans[level - 1]?.ramp);
      if (level > 0) lightCeiling(y - wardSlabThickness);
    } else {
      slab(left, right, back, front, y - 0.34, 0.325, radius, floorStone, true, level === 1, floorPlans[level - 1]?.ramp);
      slab(left + 0.08, right - 0.08, back, front - 0.09, y - 0.43, 0.08, radius, m.bronze, true, level === 1);
      // A narrow champagne drip edge catches the last light above the recessed soffit.
      slab(left - 0.018, right + 0.018, back, front + 0.018, y - 0.068, 0.032, radius, m.brass, true, level === 1);
      f.box(m.soffit, [(left + 7.8) / 2, y - 0.447, 2.82], [7.8 - left, 0.035, 2.12]);
      f.box(m.strip, [(left + 7.8) / 2, y - 0.471, 3.72], [7.65 - left, 0.018, 0.03]);
    }
    if (!gradient) f.box(m.plaster, [(left + right) / 2, y + 1.56, -5.04], [right - left - 0.2, 3.15, 0.24]);
    const bayWidth = (4.57 - left) / 3;
    interiors?.furnishFloor(level, y);
    for (let bay = 0; bay < 3; bay++) {
      const x = left + (bay + 0.5) * bayWidth;
      if (bay !== 1 || level > 1) waterfrontRoom?.(level, bay, x, y, bayWidth);
      else if (level === 0) {
        // The gallery passes the double-height arrivals hall on level two.
        if (!gradient) {
          f.box(m.plaster, [x - bayWidth * 0.5, y + 3.2, -0.58], [0.14, 6.4, 4.66]);
          f.box(m.plaster, [x + bayWidth * 0.5, y + 3.2, -0.58], [0.14, 6.4, 4.66]);
          f.box(m.wood, [x, y + 3.24, -3.07], [bayWidth - 0.13, 6.45, 0.3]);
        }
        for (let fin = 0; !gradient && fin < 38; fin++)
          f.box(
            m.wood,
            [x - bayWidth * 0.46 + fin * bayWidth * 0.0248, y + 3.18, -2.858],
            [0.041, 6.32, 0.15],
            "#a99788",
          );
        f.box(frost ?? m.stone, [x, y + 1.79, -2.78], [2.86, 3.58, 0.12]);
        f.box(m.brass, [x - 0.91, y + 2.15, -2.702], [0.52, 0.15, 0.072]);
        f.box(m.brass, [x - 0.91, y + 2.15, -2.7], [0.15, 0.53, 0.076]);
        f.box(m.bronze, [x + 0.34, y + 2.14, -2.703], [1.72, 0.39, 0.046]);
        lettering("Reception", x + 0.34, y + 2.14, -2.67, 1.59, 0.32, true);
        if (gradient) {
          f.roundedBox(frost ?? m.wood, [x, y + 0.54, -0.28], [3.34, 0.95, 0.9], 0.26, 0.055, frost ? undefined : "#b59b85");
          f.roundedBox(frost ?? m.stone, [x, y + 1.015, -0.28], [3.42, 0.14, 0.96], 0.295, 0.035);
        } else {
          f.put(f.cushion, m.wood, [x, y + 0.54, -0.28], [3.34, 0.95, 0.9], "#b59b85");
          f.put(f.cushion, m.stone, [x, y + 1.015, -0.28], [3.42, 0.14, 0.96]);
        }
        f.box(m.strip, [x, y + 0.087, 0.1], [3.05, 0.031, 0.026]);
        f.box(frost ?? m.bronze, [x + 0.45, y + 1.2, -0.39], [0.075, 0.22, 0.08]);
        if (gradient) f.roundedBox(frost ?? m.paint, [x + 0.45, y + 1.39, -0.39], [0.54, 0.06, 0.36], 0.04, 0.012, frost ? undefined : "#2e4244", [Math.PI / 2, 0, 0]);
        else f.put(f.cushion, m.paint, [x + 0.45, y + 1.39, -0.39], [0.54, 0.36, 0.06], "#2e4244");
        props.fig.push([x - 1.86, y + 0.03, -1.02, 1.74, -0.36]);
        for (const [dx, drop, dia] of [
          [-0.98, 0.94, 0.39],
          [-0.45, 1.43, 0.32],
          [0.02, 1.82, 0.46],
          [0.65, 1.12, 0.34],
          [1.15, 0.72, 0.26],
        ]) {
          f.put(f.cylinder, m.brass, [x + dx, y + 6.43 - drop * 0.5, -0.42], [0.014, drop, 0.014]);
          f.put(f.globe, m.globeLight, [x + dx, y + 6.43 - drop - dia * 0.44, -0.42], [dia, dia, dia]);
        }
      }
      if (gradient) continue;
      f.put(
        f.plane,
        (bay + level) % 4 === 0 ? glazing.solar : glazing.clear,
        [x, y + 1.5, 1.74],
        [bayWidth - 0.07, 2.95, 1],
      );
      for (const dx of [-0.5, 0, 0.5]) {
        if (dx === 0.5 && bay < 2) continue;
        f.box(m.bronze, [x + dx * bayWidth, y + 1.51, 1.76], [dx === 0 ? 0.052 : 0.092, 3.02, 0.15]);
      }
      f.box(m.bronze, [x, y + 2.57, 1.76], [bayWidth, 0.048, 0.13]);
      f.box(m.brass, [x, y + 0.07, 1.77], [bayWidth, 0.07, 0.13]);
    }
    if (enclose) {
      const nextThickness = level === towerFloors - 1 ? roofSlabThickness : wardSlabThickness;
      const underside = floorY(level + 1) - nextThickness;
      enclose(left, right, back, front, y, underside - y, level === 0);
    } else if (level === 0) {
      rail(left + 0.68, -4.25, y, 4.08);
      rail(-1.58, right - 0.68, y, 4.08);
    } else rail(left + 0.68, right - 0.68, y, 4.08);
    // A quieter outer frame leaves uninterrupted views of the clinical rooms.
    if (!gradient) for (const x of [left + 0.39, 4.58, 7.92, 9.95]) {
      f.box(m.bronze, [x, y + 1.57, 3.72], [0.109, 3.14, 0.17]);
      f.box(m.brass, [x + 0.044, y + 1.57, 3.817], [0.026, 3.14, 0.024]);
    }
    // Fluted bronze service spine and recessed wayfinding at the lift landing.
    const wallDepth = 0.68;
    const wallFront = 1.42 + wallDepth / 2;
    if (interiors) {
      f.roundedBox(interiors.signageWall, [6.2, y + 1.53, 1.42], [3.12, 3.1, wallDepth], wallDepth / 2, 0);
    } else {
      f.box(m.wood, [6.2, y + 1.53, 1.42], [3.12, 3.1, wallDepth]);
    }
    for (let i = 0; !gradient && i < 22; i++) f.box(m.bronze, [4.72 + i * 0.144, y + 1.54, 1.81], [0.043, 3.07, 0.14]);
    // Keep the sign within the flat face between the two rounded returns.
    const signWidth = gradient ? 3.12 - wallDepth - 0.06 : 2.85;
    const signX = gradient ? 6.2 : 6.18;
    const signZ = gradient ? wallFront + 0.085 / 2 : 1.925;
    f.box(m.bronze, [signX, y + 1.89, signZ], [signWidth, 0.48, 0.085], "#675951");
    lettering(String(level + 1).padStart(2, "0") + "   " + wards[level], signX, y + 1.89, signZ + 0.049, signWidth - 0.12, 0.395, true);
    f.box(m.strip, [signX, y + 2.15, gradient ? wallFront + 0.0125 : 1.955], [signWidth - 0.14, 0.016, 0.025]);
    f.box(interiors?.rearLiftWall ?? m.plaster, [lift.x + 0.03, y + 1.53, 0.48 + liftOffset],
      [1.94, 3.05, 0.21], interiors ? undefined : "#a89782");
    for (const x of [lift.x - 0.75, lift.x + 0.76]) {
      f.box(m.steel, [x, y + 1.55, 2.49 + liftOffset], [0.047, 3.12, 0.08]);
      f.box(m.bronze, [x, y + 1.54, 1.49 + liftOffset], [0.025, 3.08, 0.027]);
    }
    if (gradient) continue;
    f.put(f.plane, glazing.clear, [10.06, y + 1.5, -0.54], [8.12, 3.0, 1], "#c4d5d4", [0, Math.PI / 2, 0]);
    f.put(f.plane, glazing.clear, [left + 0.12, y + 1.5, -0.64], [7.1, 3.0, 1], "#d9e4df", [0, -Math.PI / 2, 0]);
    if (level === 5 || level === 9) {
      f.box(m.stone, [left - 0.33, y + 0.22, -0.7], [0.62, 0.45, 5.74]);
      for (let i = 0; i < 6; i++)
        props.fern.push([left - 0.33, y + 0.42, -2.95 + i * 0.9, 0.56 + 0.08 * (i % 3), i * 1.9]);
    }
  }

  const y = towerRoof;
  const mark = gradient ? rooftopMark() : null;
  if (mark) {
    slab(west, right, back, front, y - roofSlabThickness, roofSlabThickness, plan.radius, floorStone);
    lightCeiling(y - roofSlabThickness);
    f.put(mark, new T.MeshStandardMaterial({
      color: "#f5f5f1", roughness: 0.38, metalness: 0.12, emissive: "#fff", emissiveIntensity: 0.12,
    }), [(west + right) / 2, y, 0.8], [1, 1, 1]);
  } else {
    // The waterfront crown is a glazed winter garden and a shaded terrace.
    slab(-8.93, 10.32, -5.25, 4.3, y - 0.41, 0.39, 0.78, m.facadeStone);
    slab(-8.87, 10.26, -5.25, 4.23, y - 0.48, 0.07, 0.74, m.bronze);
    rail(-8.12, 9.6, y, 4.05);
    // A cantilever sweeps over the west terrace; its soffit and the bronze reveal follow
    // the same curve. The lit winter garden sits behind the edge rather than on a plinth.
    const crown = new T.Shape();
    crown.moveTo(-8.04, 4.81);
    crown.lineTo(8.43, 4.81);
    crown.lineTo(8.43, 0.05);
    crown.bezierCurveTo(8.43, -0.73, 8.03, -0.91, 7.26, -0.91);
    crown.bezierCurveTo(3.76, -0.91, 2.51, -0.78, -0.66, -1.39);
    crown.bezierCurveTo(-3.46, -1.98, -4.25, -2.24, -6.16, -2.24);
    crown.bezierCurveTo(-7.57, -2.24, -8.04, -1.44, -8.04, -0.21);
    crown.closePath();
    const canopyShape = (depth: number) =>
      new T.ExtrudeGeometry(crown, {
        depth,
        bevelEnabled: true,
        bevelSize: 0.026,
        bevelThickness: 0.019,
        bevelSegments: 3,
        curveSegments: 20,
      }).rotateX(-Math.PI / 2);
    f.put(canopyShape(0.245), m.facadeStone, [0, y + 2.29, 0], [1, 1, 1]);
    f.put(canopyShape(0.072), m.bronze, [0, y + 2.21, 0], [0.994, 1, 0.99]);
    f.put(canopyShape(0.05), m.soffit, [0, y + 2.145, 0], [0.985, 1, 0.975]);
    const rim = new T.CurvePath<T.Vector3>();
    const edge = crown.getPoints(24);
    for (let i = 1; i < edge.length; i++) {
      const a = edge[i - 1],
        b = edge[i];
      if (a.y > 0.12 || b.y > 0.12) continue;
      rim.add(
        new T.LineCurve3(new T.Vector3(a.x * 0.982, 0, -a.y * 0.973), new T.Vector3(b.x * 0.982, 0, -b.y * 0.973)),
      );
    }
    f.put(new T.TubeGeometry(rim, 120, 0.019, 8, false), m.strip, [0, y + 2.135, 0], [1, 1, 1]);
    f.box(m.wood, [1.4, y + 1.06, -3.61], [12.95, 2.12, 0.23]);
    f.put(f.plane, m.alcoves[0], [1.63, y + 1.04, -3.47], [4.12, 1.97, 1]);
    f.put(f.plane, m.alcoves[3], [5.6, y + 1.04, -3.47], [3.76, 1.97, 1]);
    for (let col = 0; col < 8; col++) {
      const x = -4.25 + 1.65 * col;
      f.box(m.bronze, [x, y + 1.05, -0.35], [0.074, 2.1, 0.13]);
      if (col < 7) f.put(f.plane, glazing.clear, [x + 0.825, y + 1.05, -0.37], [1.62, 2.06, 1]);
    }
    f.box(m.bronze, [-5.63, y + 1.16, -0.23], [3.3, 1.72, 0.22], "#7c6f62");
    f.box(m.brass, [-5.63, y + 0.305, -0.12], [3.34, 0.039, 0.062]);
    // The header SVG supplies the silhouette of the illuminated sign face.
    const logo = new T.MeshLambertMaterial({
      map: m.texture("/hospital-plus.svg"),
      color: "#000",
      emissive: "#fff5de",
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    f.put(f.plane, logo, [-6.49, y + 1.2, -0.103], [0.855, 0.5, 1]);
    lettering("Healthier", -5.09, y + 1.2, -0.103, 1.62, 0.60);
    for (let i = 0; i < 7; i++) f.box(m.wood, [-7.12 + i * 0.42, y + 1.03, -2.22], [0.076, 2.05, 2.95]);
    for (const x of [-2.75, 0.4, 3.8, 6.3]) props.chair.push([x, y + 0.026, -1.76, 0.82, -0.15]);
    for (const [x, z, w] of [
      [-6.1, 2.28, 3.75],
      [5.67, 2.55, 4.17],
      [8.83, -0.71, 1.55],
    ]) {
      f.put(f.cushion, m.stone, [x, y + 0.25, z], [w, 0.5, 1.02]);
      for (let i = 0; i < Math.ceil(w / 0.7); i++)
        props.fern.push([x - w * 0.38 + 0.64 * i, y + 0.44, z, 0.68 + 0.09 * (i % 3), i * 1.8]);
    }
    for (const x of [-8.7, 10.03]) {
      f.put(f.plane, glazing.railing, [x, y + 0.56, -0.18], [7.31, 0.92, 1], "#fff", [0, Math.PI / 2, 0]);
      f.box(m.bronze, [x, y + 1.04, -0.18], [0.052, 0.046, 7.31]);
    }
    for (let slat = 0; slat < 5; slat++) {
      const z = 1.46 + slat * 0.082;
      f.box(m.wood, [-5.55, y + 0.48, z], [2.75, 0.06, 0.069]);
    }
    for (const x of [-6.58, -4.53]) f.box(m.bronze, [x, y + 0.22, 1.61], [0.13, 0.44, 0.43]);
    props.fig.push([-6.71, y + 0.44, 2.04, 1.8, -0.73], [6.82, y + 0.43, 2.48, 1.4, 2.15]);
    props.fig.push([-2.61, y + 0.025, 1.15, 1.57, 0.51], [5.18, y + 0.025, -0.88, 1.76, 1.1]);
    for (const [cx, cz] of [
      [-6.1, 2.28],
      [5.67, 2.55],
    ])
      for (let i = 0; i < 7; i++)
        props.grass.push([cx - 1.48 + i * 0.47, y + 0.46, cz + 0.21, 0.43 + (i % 3) * 0.13, i * 0.82]);
    f.box(m.bronze, [3.7, y + 2.68, -4.16], [5.06, 0.28, 1.12]);
    for (const x of [2.14, 4.76]) {
      f.put(f.cylinder, m.bronze, [x, y + 2.86, -4.14], [0.71, 0.13, 0.71]);
      f.put(f.cylinder, m.steel, [x, y + 2.93, -4.14], [0.55, 0.025, 0.55], "#807972");
    }
    for (let i = 0; i < 26; i++) f.box(m.steel, [1.3 + i * 0.19, y + 2.66, -3.58], [0.062, 0.31, 0.055]);
  }

  const site = buildTowerSite(f, siteMaterials, props, contact, lettering, glazing.exterior, gradient, projection?.seam);
  for (const material of f.materials) if (material instanceof T.MeshStandardMaterial) shelterMaterial(material, gradient);
  f.flush();
  const rooftopLogo = mark && f.root.children.find(child => child instanceof T.Mesh && child.geometry === mark);
  if (rooftopLogo) rooftopLogo.visible = false;
  const horizon: { dispose(): void; water?(on: boolean): void } =
    gradientSky ? buildGradientHorizon(scene, gradientSky) : buildTowerHorizon(scene, invalidate, manager);
  if (!gradient) loadFurnishings(f, props, shadowChanged, manager);
  return {
    root: f.root,
    floorFinish,
    projected,
    connectInteriorColors: interiors?.connectColors,
    connectProjectedGlass: projection?.connectControls,
    lift,
    contact,
    glazing,
    metals: [m.brass, m.steel, m.bronze],
    horizon,
    gradientSky,
    reflection: site.reflection,
    setRooftopLogo(visible: boolean) {
      if (!rooftopLogo || rooftopLogo.visible === visible) return;
      rooftopLogo.visible = visible;
      shadowChanged();
    },
    setPracticalLights(interior: boolean, exterior: boolean, occlusion: boolean) {
      m.warmBounce.value = interior ? 1 : 0;
      m.strip.emissiveIntensity = interior ? 3.7 : 0;
      m.globeLight.emissiveIntensity = interior ? 2.5 : 0;
      for (const material of m.alcoves) material.emissiveIntensity = interior ? 0.24 : 0;
      contact.opacity = occlusion ? 1 : 0;
      site.setLights(exterior);
    },
    dispose() {
      horizon.dispose();
      gradientSky?.dispose();
      glazing.dispose();
      site.reflection.dispose();
      f.dispose();
    },
  };
}
