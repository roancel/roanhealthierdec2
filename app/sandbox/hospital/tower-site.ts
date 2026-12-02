import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { floorY } from "./building";
import { TowerFabric, type TowerMaterials } from "./tower-fabric";
import { doorLeft, doorRight, doorHeight, windowJoint, windowJointDiameter } from "./gradient/glazing";
import { curtainWallInset, towerEnvelope } from "./gradient/footprint";
import { courtyardTree, hedge } from "./gradient/interiors";
import type { Furnishings } from "./tower-rooms";

type Sign = (text: string, x: number, y: number, z: number, w: number, h: number, plaque?: boolean) => void;

function pavingReflection(f: TowerFabric) {
  const geometry = new T.PlaneGeometry(13.12, 13.96);
  const shader = {
    name: "Damp stone reflection",
    uniforms: {
      color: { value: new T.Color() },
      tDiffuse: { value: null },
      textureMatrix: { value: new T.Matrix4() },
    },
    vertexShader: `uniform mat4 textureMatrix;
      varying vec4 reflection; varying vec2 tile;
      void main(){ reflection=textureMatrix*vec4(position,1.);tile=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D tDiffuse; varying vec4 reflection; varying vec2 tile;
      void main(){
        vec2 p=reflection.xy/reflection.w;
        float grain=sin(tile.x*67.+tile.y*21.)*sin(tile.y*35.);
        vec2 spread=vec2(.0016,.0028);
        vec3 reflectionColor=texture2D(tDiffuse,p).rgb*.20;
        for(int i=0;i<8;i++){
          float angle=float(i)*2.39996;
          vec2 offset=vec2(cos(angle),sin(angle))*spread*sqrt(float(i)+1.);
          reflectionColor+=texture2D(tDiffuse,p+offset).rgb*.10;
        }
        float edge=(1.-smoothstep(5.4,6.56,abs(tile.x)))*(1.-smoothstep(6.1,6.98,abs(tile.y)));
        gl_FragColor=vec4(reflectionColor,edge*(.22+grain*.045));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  };
  const mirror = new Reflector(geometry, {
    textureWidth: 960,
    textureHeight: 640,
    multisample: 0,
    clipBias: 0.002,
    shader,
  });
  const surface = mirror.material as T.ShaderMaterial;
  surface.transparent = true;
  surface.depthWrite = false;
  mirror.renderOrder = 1;
  mirror.rotation.x = -Math.PI / 2 + Math.atan(0.5 / 14);
  mirror.position.set(-0.4, 0.26, 11.22);
  mirror.userData.planarReflection = true;
  mirror.name = "Forecourt reflection";
  const update = mirror.onBeforeRender.bind(mirror);
  const lastCamera = new T.Matrix4(),
    lastLens = new T.Matrix4();
  let dirty = true,
    last = 0;
  mirror.onBeforeRender = (...args) => {
    const camera = args[2],
      now = performance.now();
    if (camera.position.y > 17) return;
    // The architecture is static. Capture on a camera change and occasionally for the moving lift.
    if (
      !dirty &&
      camera.matrixWorld.equals(lastCamera) &&
      camera.projectionMatrix.equals(lastLens) &&
      now - last < 400
    )
      return;
    dirty = false;
    last = now;
    lastCamera.copy(camera.matrixWorld);
    lastLens.copy(camera.projectionMatrix);
    update(...args);
  };
  f.root.add(mirror);
  f.geometry.add(geometry);
  return {
    set(on: boolean) {
      mirror.visible = on;
      dirty = true;
    },
    invalidate() {
      dirty = true;
    },
    dispose() {
      mirror.dispose();
    },
  };
}

export function buildTowerSite(
  f: TowerFabric,
  m: TowerMaterials,
  props: Furnishings,
  contact: T.Material,
  sign: Sign,
  glass: T.Material,
  gradient: boolean,
  jointMaterial: T.Material = m.bronze,
) {
  const outdoorLED = new T.MeshStandardMaterial({ color: "#ead3a7", emissive: "#ffcc84", emissiveIntensity: 3.1 });
  outdoorLED.userData.fixture = true;
  const reflection = pavingReflection(f);
  const y = floorY(0);
  if (gradient) f.box(m.paving, [0, -0.18, 7], [49, 0.35, 48], "#a6aaa8");
  else f.box(m.paving, [0, -0.18, 12], [320, 0.35, 81], "#a6aaa8");
  if (!gradient) f.box(m.stone, [-0.31, 0.105, -0.4], [21.42, 0.21, 9.24]);
  // A flush approach at the entrance. The upper landing meets the clinical floor.
  // The central forecourt rises 0.50 m across 14 m to a flush entry threshold.
  const slope = Math.atan(0.5 / 14);
  f.box(m.paving, [-0.4, 0.237, 11.22], [13.22, 0.042, 14.05], "#d9d5d0", [slope, 0, 0]);
  for (const x of [-7.12, 6.3])
    for (let i = 0; i < 3; i++)
      f.box(m.stone, [x, 0.075 * (3 - i), 5.35 + i * 1.43], [0.23, 0.15 * (3 - i), 1.42]);
  const canopyY = y + 2.86;
  if (gradient) {
    for (const x of [-3.65, -1.22, 1.21])
      f.box(outdoorLED, [x, canopyY - 0.226, 5.1], [0.04, 0.025, 3.57]);
  } else {
    f.put(f.cushion, m.facadeStone, [-1.22, canopyY, 4.99], [10.3, 0.39, 4.68]);
    f.box(m.bronze, [-1.22, canopyY - 0.206, 5.16], [9.97, 0.065, 4.13]);
    // Individual bronze coffers sit below the canopy; linear lamps are recessed between them.
    for (let col = 0; col < 18; col++) {
      const x = -5.9 + col * 0.55;
      f.box(m.wood, [x, canopyY - 0.26, 5.05], [0.5, 0.07, 3.79]);
      for (let row = 0; row < 4; row++) f.box(m.brass, [x, canopyY - 0.3, 3.65 + row * 0.89], [0.51, 0.041, 0.035]);
      if (col % 3 === 1) f.box(outdoorLED, [x, canopyY - 0.309, 5.5], [0.026, 0.012, 1.82]);
    }
  }
  f.box(m.bronze, [-1.22, canopyY, 7.335], [3.36, 0.31, 0.052], "#726251");
  sign("Main entrance", -1.22, canopyY, 7.365, 3.13, 0.29, true);
  for (const x of gradient ? [-4.8, 2.36] : [-5.94, 3.51]) {
    f.put(f.cylinder, m.bronze, [x, y + 1.28, 6.71], [0.19, 2.55, 0.19]);
    f.put(f.cylinder, m.brass, [x, y + 0.03, 6.71], [0.36, 0.08, 0.36]);
    f.put(f.cylinder, m.brass, [x, y + 2.55, 6.71], [0.29, 0.09, 0.29]);
  }
  const doorZ = gradient ? towerEnvelope.front - curtainWallInset : 3.25;
  const panelWidth = (doorRight - doorLeft) / 4;
  for (let i = 0; i < 4; i++) {
    const x = doorLeft + (i + 0.5) * panelWidth;
    if (gradient) {
      f.put(f.plane, glass, [x, y + doorHeight / 2, doorZ], [panelWidth, doorHeight, 1]);
      windowJoint(f, jointMaterial, x - panelWidth / 2, y + doorHeight / 2, doorZ, doorHeight);
      f.put(f.cylinder, jointMaterial, [x, y + doorHeight, doorZ],
        [windowJointDiameter, panelWidth, windowJointDiameter], "#fff", [0, 0, Math.PI / 2]);
    } else {
      f.put(f.plane, glass, [x, y + 1.22, doorZ], [1.105, 2.42, 1]);
      f.box(m.bronze, [x - 0.552, y + 1.22, doorZ], [0.045, doorHeight, 0.07]);
      f.box(m.bronze, [x, y + 2.42, doorZ], [panelWidth, 0.055, 0.075]);
    }
    if (i === 1 || i === 2) f.box(m.brass, [x + (i === 1 ? 0.43 : -0.43), y + 1.15, doorZ + 0.07], [0.026, 0.65, 0.035]);
  }
  props.wheelchair.push([3.14, y + 0.02, 3.04, 1.0, -0.6]);
  const poolCanvas = document.createElement("canvas");
  poolCanvas.width = poolCanvas.height = 128;
  const ctx = poolCanvas.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 63);
  g.addColorStop(0, "rgba(255,194,108,.54)");
  g.addColorStop(0.27, "rgba(255,173,92,.30)");
  g.addColorStop(0.65, "rgba(255,160,84,.09)");
  g.addColorStop(1, "rgba(255,150,70,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const map = new T.CanvasTexture(poolCanvas);
  map.colorSpace = T.SRGBColorSpace;
  f.textures.add(map);
  const pool = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  function glow(x: number, z: number, w: number) {
    f.put(f.plane, pool, [x, 0.021, z], [w, w, 1], "#fff", [-Math.PI / 2, 0, 0]);
  }
  for (const x of [-6.9, 6.95])
    for (const z of [6.8, 10.1, 13.35, 16.6]) {
      f.put(f.cylinder, m.bronze, [x, 0.34, z], [0.11, 0.68, 0.11]);
      f.put(f.cylinder, outdoorLED, [x, 0.64, z], [0.119, 0.075, 0.119]);
      f.put(f.cylinder, m.bronze, [x, 0.707, z], [0.145, 0.059, 0.145]);
      glow(x, z, 2.08);
    }
  // Small islands leave an open walk between drop-off, doors, seating and the side streets.
  for (const [cx, cz, w, d] of [
    [-11.6, 8.3, 5.4, 10.7],
    [12.15, 7.6, 6.4, 12.4],
    [-17.2, -6.9, 8, 17],
    [19.6, -9.4, 7.4, 14],
    [-9.8, 22.4, 8.8, 5.2],
    [11.7, 23, 8.2, 5.7],
  ]) {
    if (gradient) {
      // Each inset follows the same arc centers as the stone curb.
      const radius = 0.85;
      f.roundedBox(m.stone, [cx, 0.15, cz], [w, 0.3, d], radius, 0.035);
      f.roundedBox(m.paint, [cx, 0.29, cz], [w - 0.29, 0.14, d - 0.29], radius - 0.145, 0.02, "#423e31");
      hedge(f, m, cx, 0.34, cz, w - 0.54, d - 0.54, radius - 0.27);
      continue;
    }
    f.put(f.cushion, m.stone, [cx, 0.15, cz], [w, 0.3, d]);
    f.put(f.cushion, m.paint, [cx, 0.29, cz], [w - 0.29, 0.14, d - 0.29], "#423e31");
    const n = Math.ceil(d / 1.32);
    for (let i = 0; i < n; i++)
      for (let side = 0; side < 2; side++) {
        const z = cz - d * 0.42 + ((i + (side ? 0.38 : 0)) * d * 0.8) / n;
        props.fern.push([
          cx + (side - 0.5) * w * 0.42 + Math.sin(i * 3.21) * 0.29,
          0.34,
          z,
          0.68 + 0.36 * (0.5 + 0.5 * Math.sin(i * 13.5 + cz + side)),
          i * 1.82 + side,
        ]);
      }
    for (let i = 0; i < n * 6; i++) {
      const col = i % 5,
        row = Math.floor(i / 5),
        u = (col + 0.22 * Math.sin(i * 2.3)) / 4 - 0.5;
      props.grass.push([
        cx + w * 0.82 * u,
        0.35,
        cz + d * 0.84 * (row / Math.ceil((n * 6) / 5) - 0.5),
        0.32 + 0.28 * (0.5 + 0.5 * Math.sin(i * 8.4 + cx)),
        i * 2.3,
      ]);
    }
  }
  for (const x of [-8.04, 8.41]) {
    for (let n = 0; n < 5; n++) {
      const z = 10.1 + n * 0.105;
      if (gradient) f.roundedBox(m.wood, [x, 0.51, z], [2.23, 0.074, 0.083], 0.024, 0.009);
      else f.box(m.wood, [x, 0.51, z], [2.23, 0.074, 0.083]);
    }
    for (const dx of [-0.8, 0.8]) f.box(m.bronze, [x + dx, 0.25, 10.31], [0.108, 0.49, 0.55]);
  }
  if (gradient) {
    courtyardTree(f, m, -12.5, 8.05, 4.5);
    courtyardTree(f, m, 13.1, 7.35, 5.1);
    courtyardTree(f, m, -16.9, -7.9, 5.9);
    courtyardTree(f, m, 18.6, -8.7, 6.4);
  } else {
    // Four photographed angles of the same scanned specimen, placed with real world depth.
    const ratios = [0.638, 0.935, 0.634, 0.942];
    const trees = ratios.map(
      (_, i) =>
        new T.MeshBasicMaterial({
          map: m.texture("/tower/tree-" + i + ".webp"),
          alphaTest: 0.36,
          side: T.DoubleSide,
          color: "#b1b5ae",
        }),
    );
    function tree(x: number, z: number, h: number, i: number, at = 0.3) {
      f.put(f.plane, trees[i], [x, at + h * 0.5, z], [h * ratios[i], h, 1], "#fff", [0, 0.13, 0]);
      f.put(f.plane, contact, [x, at + 0.073, z], [h * 0.6, h * 0.41, 1], "#fff", [-Math.PI / 2, 0, 0]);
    }
    tree(-11.2, 8.1, 5.75, 0);
    tree(13.25, 5.1, 6.35, 1);
    tree(-16.6, -3.7, 7, 2);
    tree(19.4, -8.7, 7.55, 3);
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 25; i++) {
        const x = (i - 12) * 8.8 + Math.sin(i * 3.8 + row) * 3.7;
        tree(
          x,
          -22.4 - row * 46 + Math.sin(i * 1.82) * 3.2,
          4.4 + 1.7 * Math.sin(i * 2.6 + row) + row * 0.47,
          (i + row) % 4,
          0.0,
        );
      }
  }
  return {
    setLights(on: boolean) {
      outdoorLED.emissiveIntensity = on ? 3.1 : 0;
      pool.opacity = on ? 1 : 0;
      reflection.invalidate();
    },
    reflection,
  };
}
