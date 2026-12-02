import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { TowerFabric, shelterMaterial, type TowerMaterials } from "./tower-fabric";

type Placement = [x: number, y: number, z: number, height: number, yaw: number];
type Model = "chair" | "wheelchair" | "succulent" | "fern" | "grass" | "fig";
export type Furnishings = Record<Model, Placement[]>;

// Normalize each scan to its physical height and contact plane once, keeping its own UVs.
export function loadFurnishings(
  f: TowerFabric,
  places: Furnishings,
  onReady: () => void,
  manager: T.LoadingManager,
) {
  const loader = new GLTFLoader(manager);
  const pose = new T.Object3D();
  for (const id of Object.keys(places) as Model[]) {
    if (!places[id].length) continue;
    loader.load("/tower/" + id + ".glb", ({ scene }) => {
      scene.updateMatrixWorld(true);
      const bounds = new T.Box3().setFromObject(scene, true);
      const center = bounds.getCenter(new T.Vector3());
      const origin = new T.Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z);
      const height = bounds.max.y - bounds.min.y;
      scene.traverse((part) => {
        if (!(part instanceof T.Mesh)) return;
        const material = part.material as T.MeshStandardMaterial;
        if (!f.root.parent) {
          part.geometry.dispose();
          Object.values(material).forEach((t) => {
            if (t instanceof T.Texture) t.dispose();
          });
          material.dispose();
          return;
        }
        if (!f.materials.has(material)) {
          if (id === "fern" || id === "grass" || id === "fig") material.color.multiply(new T.Color("#889b7b"));
          shelterMaterial(material);
        }
        f.geometry.add(part.geometry);
        f.materials.add(material);
        Object.values(material).forEach((t) => {
          if (t instanceof T.Texture) f.textures.add(t);
        });
        const local = origin.clone().multiply(part.matrixWorld);
        const bands = new Map<string, T.Matrix4[]>();
        for (const [x, y, z, h, yaw] of places[id]) {
          const index = [Math.floor(y / 10.35), Math.floor((x + 4) / 14), Math.floor(z / 18)].join("/");
          let batch = bands.get(index);
          if (!batch) bands.set(index, (batch = []));
          pose.position.set(x, y, z);
          pose.rotation.y = yaw;
          pose.scale.setScalar(h / height);
          pose.updateMatrix();
          batch.push(pose.matrix.clone().multiply(local));
        }
        for (const matrices of bands.values()) {
          const mesh = new T.InstancedMesh(part.geometry, material, matrices.length);
          matrices.forEach((mat, i) => mesh.setMatrixAt(i, mat));
          mesh.castShadow = mesh.receiveShadow = true;
          mesh.computeBoundingSphere();
          f.root.add(mesh);
        }
      });
      if (f.root.parent) onReady();
    });
  }
}

export function makeContactInk(f: TowerFabric) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 63);
  gradient.addColorStop(0, "rgba(22,15,19,.52)");
  gradient.addColorStop(0.36, "rgba(22,15,19,.36)");
  gradient.addColorStop(0.68, "rgba(22,15,19,.12)");
  gradient.addColorStop(1, "rgba(22,15,19,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  f.textures.add(map);
  return new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
}

function curtainGeometry() {
  const geom = new T.PlaneGeometry(1, 1, 80, 6);
  const pos = geom.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i);
    const phase = (x + 0.5) * Math.PI * 13 + 0.35 * Math.sin(x * 13) + 0.55 * Math.sin(y * 2.35 + x * 3);
    const wave = Math.sin(phase) + 0.2 * Math.sin(2 * phase + 0.4);
    pos.setXYZ(i, x * (1.02 - 0.09 * y), y + 0.009 * wave * (0.5 - y), wave * 0.058);
  }
  geom.computeVertexNormals();
  return geom;
}

export function makeRooms(f: TowerFabric, m: TowerMaterials, props: Furnishings, contact: T.Material) {
  const drape = curtainGeometry();
  const body = new T.Shape();
  body.moveTo(-0.54, 0);
  body.lineTo(0.54, 0);
  body.quadraticCurveTo(1.03, 0.02, 1.04, 0.48);
  body.lineTo(1.04, 1.49);
  body.quadraticCurveTo(1.04, 2.02, 0.5, 2.06);
  body.quadraticCurveTo(0, 2.12, -0.5, 2.06);
  body.quadraticCurveTo(-1.04, 2.02, -1.04, 1.49);
  body.lineTo(-1.04, 0.48);
  body.quadraticCurveTo(-1.04, 0.02, -0.54, 0);
  body.closePath();
  const bore = new T.Path();
  bore.absarc(0, 1.13, 0.54, 0, Math.PI * 2, true);
  body.holes.push(bore);
  const scanner = new T.ExtrudeGeometry(body, {
    depth: 0.58,
    bevelEnabled: true,
    bevelSize: 0.087,
    bevelThickness: 0.11,
    bevelSegments: 4,
    curveSegments: 40,
  });
  const bezel = new T.TorusGeometry(0.542, 0.021, 10, 70);
  const status = new T.MeshStandardMaterial({
    color: "#90bdba",
    emissive: "#71c1cc",
    emissiveIntensity: 0.46,
    roughness: 0.32,
  });
  const shadow = (x: number, y: number, z: number, w: number, d: number) =>
    f.put(f.plane, contact, [x, y + 0.028, z], [w, d, 1], "#fff", [-Math.PI / 2, 0, 0]);

  function pendant(x: number, y: number, z: number, drop: number, diameter: number) {
    f.put(f.cylinder, m.brass, [x, y - drop / 2, z], [0.016, drop, 0.016]);
    f.put(f.globe, m.globeLight, [x, y - drop - diameter * 0.42, z], [diameter, diameter, diameter]);
    f.put(f.cylinder, m.brass, [x, y - drop + 0.012, z], [diameter * 0.38, 0.07, diameter * 0.38]);
  }
  function bed(x: number, y: number, z: number) {
    shadow(x, y, z, 3.15, 1.7);
    for (const dx of [-0.69, 0.7])
      for (const dz of [-0.31, 0.31]) {
        f.put(f.cylinder, m.paint, [x + dx, y + 0.105, z + dz], [0.17, 0.085, 0.17], "#44474a", [
          Math.PI / 2,
          0,
          0,
        ]);
        f.box(m.steel, [x + dx, y + 0.205, z + dz], [0.052, 0.19, 0.052]);
      }
    f.put(f.cushion, m.paint, [x, y + 0.32, z], [1.7, 0.15, 0.78], "#696c68");
    f.put(f.cushion, m.linen, [x + 0.18, y + 0.61, z], [1.73, 0.24, 0.92]);
    f.put(f.cushion, m.linen, [x - 0.72, y + 0.78, z], [0.78, 0.21, 0.92], "#e5dccc", [0, 0, -0.33]);
    f.put(f.cushion, m.linen, [x - 0.83, y + 0.93, z], [0.49, 0.13, 0.69], "#fffcf1", [0, 0, -0.29]);
    f.put(f.cushion, m.linen, [x + 0.52, y + 0.736, z], [0.84, 0.064, 0.94], "#829b9b");
    for (const dz of [-0.47, 0.47]) {
      f.box(m.steel, [x - 0.18, y + 0.66, z + dz], [0.042, 0.32, 0.036]);
      f.box(m.steel, [x + 0.46, y + 0.66, z + dz], [0.042, 0.32, 0.036]);
      f.put(f.cushion, m.paint, [x + 0.14, y + 0.85, z + dz], [0.76, 0.17, 0.044], "#e1ded3");
    }
    f.put(f.cylinder, m.steel, [x - 1.34, y + 0.87, z - 0.35], [0.028, 1.62, 0.028]);
    f.box(m.steel, [x - 1.34, y + 1.65, z - 0.35], [0.24, 0.024, 0.027]);
    f.put(f.cushion, m.paint, [x - 1.25, y + 1.48, z - 0.35], [0.135, 0.26, 0.055], "#b9cec6");
  }
  function scan(x: number, y: number, z: number) {
    shadow(x, y, z, 2.85, 3.1);
    f.put(f.cushion, m.paint, [x, y + 0.24, z], [1.52, 0.48, 0.85], "#bac0ba");
    f.put(scanner, m.paint, [x, y + 0.06, z - 0.49], [1, 1, 1], "#d8dcd8");
    f.put(bezel, m.steel, [x, y + 1.19, z + 0.221], [1, 1, 1]);
    f.put(bezel, status, [x, y + 1.19, z + 0.224], [1.12, 1.12, 0.65]);
    f.box(m.paint, [x + 0.8, y + 1.5, z + 0.2], [0.231, 0.187, 0.046], "#384445");
    f.box(status, [x + 0.8, y + 1.51, z + 0.229], [0.161, 0.078, 0.01]);
    for (const dx of [-0.06, 0, 0.06])
      f.put(f.globe, m.paint, [x + 0.8 + dx, y + 1.442, z + 0.231], [0.027, 0.027, 0.015], "#93aaab");
    f.put(f.cushion, m.paint, [x, y + 0.35, z + 0.89], [0.48, 0.62, 1.28], "#74868a");
    f.put(f.cushion, m.linen, [x, y + 0.68, z + 0.86], [0.65, 0.115, 1.97]);
    f.put(f.cushion, m.linen, [x, y + 0.76, z + 0.42], [0.39, 0.06, 0.34], "#8ca5a3");
  }
  return (level: number, bay: number, x: number, y: number, w: number) => {
    // The case mix changes across the tower. The second floor shares an atrium with Admissions.
    const scanBay = (level === 1 && bay === 2) || ((level === 6 || level === 11) && bay === 1);
    const therapyBay = level === 8 && bay !== 0;
    const consultation = (level === 2 || level === 5 || level === 7) && bay === 2;
    const kind =
      level === 0
        ? [0, 3, 0][bay]
        : scanBay
          ? 2
          : therapyBay
            ? 6
            : consultation
              ? 5
              : (bay + level) % 5 === 0
                ? 3
                : (bay + level) % 4 === 0
                  ? 0
                  : 1;
    let backWall = kind;
    if (kind === 1 && (level + bay) % 3 !== 0) backWall = 4;
    if (kind === 2 && level === 6) backWall = 7;
    if (kind === 0 && (bay + level) % 3 === 0) backWall = 5;
    const rear = -2.78;
    f.box(m.plaster, [x, y + 1.51, rear - 0.1], [w, 3.04, 0.14], "#d7cebc");
    f.put(f.plane, m.alcoves[backWall], [x, y + 1.53, rear], [w - 0.26, 2.87, 1]);
    // Deep returns, sill and pelmet keep the back-wall texture inside a real room.
    f.box(m.wood, [x, y + 0.12, rear + 0.1], [w - 0.2, 0.16, 0.24]);
    f.box(m.wood, [x, y + 2.96, rear + 0.17], [w - 0.12, 0.13, 0.38]);
    f.box(m.plaster, [x - w / 2 + 0.055, y + 1.54, -0.55], [0.11, 3.08, 4.68]);
    f.box(m.terrazzo, [x, y + 0.008, -0.52], [w - 0.08, 0.022, 4.46]);
    f.box(m.soffit, [x, y + 2.995, -0.42], [w - 0.18, 0.052, 4.64]);
    for (const dx of [-0.27, 0.27]) {
      f.put(f.cylinder, m.bronze, [x + dx * w, y + 2.952, -2.35], [0.16, 0.043, 0.16]);
      f.put(f.cylinder, m.globeLight, [x + dx * w, y + 2.929, -2.35], [0.111, 0.016, 0.111]);
    }
    if (kind === 1) {
      bed(x + 0.07, y, -0.36);
      const curtainWidth = (0.12 + 0.045 * ((bay + level) % 4)) * w;
      f.put(
        drape,
        m.linen,
        [x - w * 0.44 + curtainWidth * 0.44, y + 1.54, 0.85],
        [curtainWidth, 2.75, 1.18],
        "#b8bab0",
      );
      f.box(m.steel, [x, y + 2.94, 0.85], [w - 0.23, 0.032, 0.037]);
      // A wall-mounted monitor arm keeps the patient side of the bay clear.
      if (level % 3 === 0) {
        f.box(m.bronze, [x + w * 0.33, y + 1.56, -2.38], [0.07, 0.1, 0.67]);
        f.put(f.cushion, m.paint, [x + w * 0.33, y + 1.56, -2.03], [0.6, 0.4, 0.045], "#344447");
        f.box(m.paint, [x + w * 0.33, y + 1.56, -2.003], [0.52, 0.31, 0.009], "#516f73");
      }
      props.succulent.push([x + w * 0.31, y + 0.62, -1.48, 0.34, 0]);
      f.box(m.wood, [x + w * 0.31, y + 0.32, -1.48], [0.52, 0.6, 0.43]);
    } else if (kind === 2) {
      scan(x - 0.1, y, -0.52);
      props.wheelchair.push([x + w * 0.33, y + 0.025, 0.05, 0.96, -0.65]);
    } else if (kind === 6) {
      shadow(x, y, -0.35, 2.9, 1.7);
      for (const dx of [-0.83, 0.83]) f.box(m.bronze, [x + dx, y + 0.37, -0.37], [0.075, 0.72, 0.69]);
      f.put(f.cushion, m.linen, [x, y + 0.78, -0.36], [2.18, 0.2, 0.85], "#7e9e96");
      f.put(f.cylinder, m.linen, [x - 0.81, y + 0.94, -0.36], [0.21, 0.71, 0.21], "#cfcdc0", [Math.PI / 2, 0, 0]);
      f.put(f.globe, m.paint, [x + w * 0.34, y + 0.34, -1.44], [0.65, 0.65, 0.65], "#a5896b");
      props.wheelchair.push([x - w * 0.33, y + 0.025, 0.16, 0.95, 0.55]);
    } else if (kind === 0 || kind === 5) {
      for (const [dx, angle] of [
        [-0.24, 0.35],
        [0.23, -0.54],
      ]) {
        props.chair.push([x + w * dx, y + 0.025, -0.14, 0.93, angle]);
        shadow(x + w * dx, y, -0.13, 1.4, 1.38);
      }
      f.put(f.cylinder, m.brass, [x, y + 0.25, -0.06], [0.065, 0.44, 0.065]);
      f.put(f.cylinder, m.stone, [x, y + 0.49, -0.06], [0.74, 0.055, 0.74]);
      props.succulent.push([x, y + 0.53, -0.06, 0.24, 0.45]);
      if (level % 2 === 0) props.fig.push([x - w * 0.37, y + 0.025, -1.48, 1.25, level * 0.95]);
      pendant(x + w * 0.25, y + 3.04, -0.35, 0.51, 0.33);
    } else {
      f.put(f.cushion, m.wood, [x - 0.1, y + 0.5, -0.48], [w * 0.66, 0.94, 0.87]);
      f.put(f.cushion, m.stone, [x - 0.1, y + 1, -0.48], [w * 0.7, 0.1, 0.95]);
      f.box(m.bronze, [x - 0.3, y + 1.16, -0.42], [0.08, 0.28, 0.1]);
      f.put(f.cushion, m.paint, [x - 0.3, y + 1.38, -0.42], [0.57, 0.38, 0.052], "#27363a", [-0.08, 0, 0]);
      props.succulent.push([x + w * 0.2, y + 1.06, -0.48, 0.37, 0.7]);
      pendant(x - 0.78, y + 3.03, -0.42, 0.46, 0.26);
      pendant(x + 0.78, y + 3.03, -0.42, 0.6, 0.26);
    }
  };
}
