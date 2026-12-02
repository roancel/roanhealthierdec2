import { Color, type IUniform } from "three";
import { createSettingsKit } from "../../settings-kit";
import { createDialColorSetter } from "./dial-color";
import { addStairRamp, floorPlans, type Room } from "./floor-plans";
import { floorY } from "../building";
import { circularFrame } from "./curves";
import { TowerFabric, tunableInteriorFinish, type TowerMaterials } from "../tower-fabric";

const sage = "#839b90";
const moss = "#697e60";

export function makeGeometricInteriors(f: TowerFabric, materials: TowerMaterials, saturation?: IUniform<number>, frost?: TowerMaterials["paint"]) {
  const m = frost ? { ...materials, paint: frost, stone: frost, steel: frost, bronze: frost, wood: frost, plaster: frost } : materials;
  const chalk = frost ? "#ffffff" : "#eee4d0";
  const signageWall = saturation ? tunableInteriorFinish(m.wood, saturation) : m.wood.clone();
  const rearLiftWall = m.plaster.clone();
  // Fold the previous instance tint into the editable base color.
  if (!frost) rearLiftWall.color.multiply(new Color("#a89782"));
  const defaults = {
    red: frost ? "#ffffff" : "#000000",
    blue: frost ? "#ffffff" : "#0089ea",
    green: frost ? "#ffffff" : "#d1e500",
    signageWall: "#" + signageWall.color.getHexString(),
    rearLiftWall: "#" + rearLiftWall.color.getHexString(),
  };
  function paint(color: string) {
    const material = saturation ? tunableInteriorFinish(m.paint, saturation) : m.paint.clone();
    material.color.set(color);
    return material;
  }
  const red = paint(defaults.red), blue = paint(defaults.blue), green = paint(defaults.green);
  const accents = [green, red, blue];
  const waitingPortal = circularFrame(1.18, 0.25, 0.57, 0.035, 1.57);
  const therapyPortal = circularFrame(0.85, 0.20, 0.38, 0.035, 1.65);
  const scanner = circularFrame(1.08, 0.57, 0.96, 0.16);

  function bench(x: number, y: number, z: number, width: number, color: string) {
    f.roundedBox(m.paint, [x, y + 0.53, z], [width, 0.26, 0.91], 0.33, 0.075, color);
    for (const side of [-1, 1])
      f.roundedBox(m.paint, [x + side * width * 0.31, y + 0.2, z], [0.35, 0.4, 0.55], 0.175, 0.025, chalk);
  }

  function room(kind: Room, level: number, bay: number, x: number, y: number, z: number) {
    const accent = accents[(level + bay) % accents.length];
    switch (kind) {
      case "scan":
        f.roundedBox(accent, [x, y + 0.29, z - 1.35], [1.35, 0.58, 0.89], 0.18, 0.065);
        f.put(scanner, m.paint, [x, y + 1.35, z - 1.36], [1, 1, 1], chalk);
        f.roundedBox(accent, [x, y + 0.45, z + 0.04], [0.46, 0.9, 0.86], 0.12, 0.035);
        f.roundedBox(m.paint, [x, y + 0.95, z - 0.12], [0.72, 0.15, 2.13], 0.22, 0.045, chalk);
        break;
      case "exam":
        f.roundedBox(accent, [x, y + 0.48, z - 0.55], [1.6, 0.95, 0.78], 0.17, 0.065);
        f.roundedBox(m.paint, [x + 0.22, y + 1.02, z - 0.55], [1.85, 0.22, 0.97], 0.19, 0.075, chalk);
        f.roundedBox(m.paint, [x - 0.97, y + 1.24, z - 0.55], [0.82, 0.22, 0.97], 0.19, 0.075, chalk, [0, 0, -0.55]);
        // A freestanding privacy screen leaves daylight around its silhouette.
        f.roundedBox(accent, [x + 0.64, y + 1.1, z - 2.63], [1.78, 0.16, 1.78], 0.89, 0.035, undefined, [Math.PI / 2, 0, 0]);
        f.roundedBox(accent, [x + 0.64, y + 0.17, z - 2.63], [0.72, 0.34, 0.54], 0.12, 0.045);
        break;
      case "consult":
        f.put(f.cylinder, accent, [x, y + 0.5, z - 1.24], [0.43, 1, 0.43]);
        f.roundedBox(m.paint, [x, y + 1.06, z - 1.24], [1.76, 0.12, 1.76], 0.88, 0.035, chalk);
        for (const side of [-1, 1])
          f.roundedBox(accent, [x + side * 1.19, y + 0.31, z - 0.79], [0.74, 0.62, 0.74], 0.37, 0.045);
        break;
      case "bench":
        f.put(waitingPortal, accent, [x - 0.57, y, z - 2.82 + 0.57 / 2], [1, 1, 1]);
        bench(x + 0.3, y, z - 0.29, 2.68, chalk);
        break;
      case "lab":
        f.roundedBox(accent, [x, y + 0.54, z - 1.04], [2.66, 1.08, 1], 0.22, 0.06);
        f.roundedBox(m.paint, [x, y + 1.14, z - 1.04], [2.86, 0.13, 1.14], 0.30, 0.035, chalk);
        f.box(m.bronze, [x + 0.5, y + 1.41, z - 1.12], [0.11, 0.44, 0.16]);
        f.roundedBox(m.paint, [x + 0.5, y + 1.69, z - 1.12], [0.91, 0.12, 0.56], 0.065, 0.015, frost ? undefined : "#354f52", [Math.PI / 2, 0, 0]);
        break;
      case "therapy":
        for (const side of [-1, 1]) {
          const railZ = z - 0.92 + side * 0.43;
          for (const end of [-1, 1])
            f.put(f.cylinder, accent, [x + end * 1.19, y + 0.67, railZ], [0.13, 1.34, 0.13]);
          f.put(f.cylinder, m.paint, [x, y + 1.34, railZ], [0.14, 2.65, 0.14], chalk, [0, 0, Math.PI / 2]);
        }
        f.put(therapyPortal, accent, [x, y, z - 2.73 + 0.38 / 2], [1, 1, 1]);
        break;
    }
  }

  function furnishFloor(level: number, y: number) {
    const plan = floorPlans[level];
    const lobby = level === 0;
    const thickness = lobby ? 0.14 : 0.15;
    const height = lobby ? 6.4 : 2.7;
    for (const x of plan.dividers) {
      f.roundedBox(m.stone, [x, y + height / 2, lobby ? -0.58 : -0.94],
        [thickness, height, lobby ? 4.66 : 2.36], thickness / 2, 0);
    }
    plan.rooms.forEach(([kind, x, z], index) => room(kind, level, index, x, y, z));
    if (plan.ramp) addStairRamp(f, m, plan.ramp, y, floorY(level + 1) - y);
  }

  function connectColors(invalidate: () => void) {
    const kit = createSettingsKit("Interior colors", defaults, frost ? "projected-interior-colors" : "hospital-interior-colors", true);
    const setColor = createDialColorSetter();
    kit.subscribe(values => {
      setColor(red.color, values.red);
      setColor(blue.color, values.blue);
      setColor(green.color, values.green);
      setColor(signageWall.color, values.signageWall);
      setColor(rearLiftWall.color, values.rearLiftWall);
      invalidate();
    });
    return kit;
  }

  return { furnishFloor, connectColors, signageWall, rearLiftWall };
}

export function hedge(f: TowerFabric, m: TowerMaterials, x: number, y: number, z: number, w: number, d: number, planRadius = 0.24) {
  f.roundedBox(m.paint, [x, y + 0.2, z], [w, 0.4, d], planRadius, 0.09, moss);
}

export function courtyardTree(f: TowerFabric, m: TowerMaterials, x: number, z: number, h: number) {
  // An architectural model tree: a slender dowel supporting a solid ovoid crown.
  f.put(f.cylinder, m.wood, [x, 0.35 + h * 0.22, z], [0.18, h * 0.44, 0.18]);
  f.put(f.globe, m.paint, [x, 0.35 + h * 0.67, z], [h * 0.46, h * 0.68, h * 0.46], sage);
}
