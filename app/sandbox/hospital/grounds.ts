import * as T from "three";

type Point = [x: number, z: number];

// Coordinates leave a continuous front walk along the facade, a diagonal walk
// to Emergency, and a cross-campus path between the two rows of lawns.
const lawns: Point[][] = [
  [
    [-46, 8.4],
    [-18.2, 8.4],
    [-21.7, 16.8],
    [-40.5, 16.8],
    [-46, 13.2],
  ],
  [
    [-13.8, 8.4],
    [7.5, 8.4],
    [2.2, 16.8],
    [-17.4, 16.8],
  ],
  [
    [12, 8.4],
    [34.5, 8.4],
    [39.5, 13.2],
    [39.5, 16.8],
    [6.7, 16.8],
  ],
  [
    [-46, 20],
    [-23, 20],
    [-29, 34],
    [-46, 34],
  ],
  [
    [-18.8, 20],
    [0.2, 20],
    [-8.7, 34],
    [-24.8, 34],
  ],
  [
    [4.7, 20],
    [40, 20],
    [47, 27],
    [47, 34],
    [-4, 34],
  ],
  [
    [-46, -18],
    [-35.8, -18],
    [-35.8, 4.9],
    [-46, 4.9],
  ],
  [
    [36.5, -18],
    [49, -18],
    [49, 7.5],
    [42, 7.5],
    [36.5, 3],
  ],
];

function lawnGeometry(points: Point[]) {
  const shape = new T.Shape();
  const vertices = points.map(([x, z]) => new T.Vector2(x, -z));
  vertices.forEach((corner, i) => {
    const before = vertices[(i + vertices.length - 1) % vertices.length];
    const after = vertices[(i + 1) % vertices.length];
    const trim = Math.min(
      2.4,
      before.distanceTo(corner) / 3,
      after.distanceTo(corner) / 3,
    );
    const start = corner.clone().lerp(before, trim / corner.distanceTo(before));
    const end = corner.clone().lerp(after, trim / corner.distanceTo(after));
    if (i === 0) shape.moveTo(start.x, start.y);
    else shape.lineTo(start.x, start.y);
    shape.quadraticCurveTo(corner.x, corner.y, end.x, end.y);
  });
  shape.closePath();
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: 0.075,
    bevelEnabled: false,
    curveSegments: 10,
  });
  return geometry.rotateX(-Math.PI / 2);
}

export function buildGrounds(scene: T.Scene, dusk = false) {
  const plaza = new T.PlaneGeometry(380, 320).rotateX(-Math.PI / 2);
  const concrete = dusk ? new T.MeshStandardMaterial({ color: "#aa9a95", roughness: 0.94 }) : new T.MeshBasicMaterial({
    color: "#f9faf8",
    toneMapped: false,
  });
  // Feather the far side of the plaza into the distant dusk skyline.
  const edge = dusk ? new T.DataTexture(new Uint8Array(64 * 4), 1, 64) : null;
  if (edge) {
    for (let v = 0; v < 64; v++) {
      const opacity = 1 - T.MathUtils.smoothstep(v / 63, 0.72, 0.93);
      edge.image.data.fill(Math.round(opacity * 255), v * 4, v * 4 + 4);
    }
    edge.magFilter = edge.minFilter = T.LinearFilter;
    edge.needsUpdate = true;
    concrete.alphaMap = edge;
    concrete.transparent = true;
    concrete.depthWrite = false;
  }
  const floor = new T.Mesh(plaza, concrete);
  if (dusk) floor.renderOrder = -1;
  floor.position.set(0, -0.016, 55);
  const shadow = new T.ShadowMaterial({ opacity: 0.2, depthWrite: false });
  const catcher = new T.Mesh(plaza, shadow);
  catcher.position.set(0, -0.009, 55);
  catcher.receiveShadow = true;
  scene.add(floor, catcher);

  let seed = 8128;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // A world-scale tile keeps the grass grain consistent across different lawn shapes.
  const tileSize = 256;
  const data = new Uint8Array(tileSize * tileSize * 4);
  for (let y = 0; y < tileSize; y++) {
    for (let x = 0; x < tileSize; x++) {
      const offset = 4 * (y * tileSize + x);
      const swath = 3 * Math.cos((2 * Math.PI * y) / tileSize);
      const variation = Math.round(swath + (random() - 0.5) * 22);
      data.set(
        [131 + variation, 150 + variation, 100 + variation, 255],
        offset,
      );
    }
  }
  const turf = new T.DataTexture(data, tileSize, tileSize, T.RGBAFormat);
  turf.colorSpace = T.SRGBColorSpace;
  turf.wrapS = turf.wrapT = T.RepeatWrapping;
  turf.repeat.set(0.18, 0.18);
  turf.magFilter = T.LinearFilter;
  turf.minFilter = T.LinearMipmapLinearFilter;
  turf.generateMipmaps = true;
  turf.needsUpdate = true;
  const grass = new T.MeshStandardMaterial({ map: turf, roughness: 1 });
  const edging = new T.MeshStandardMaterial({
    color: "#a8aa96",
    roughness: 0.9,
  });
  const beds = lawns.map((outline) => {
    const bed = new T.Mesh(lawnGeometry(outline), [grass, edging]);
    bed.receiveShadow = true;
    scene.add(bed);
    return bed.geometry;
  });

  // Low sweeps of ornamental grasses along selected margins, clear of the walks.
  const blades: number[] = [];
  const colors: number[] = [];
  const greens = ["#69794f", "#84935d", "#9a9e6d", "#b2a77d"].map(
    (v) => new T.Color(v),
  );
  for (const [cx, cz, rx, rz] of [
    [-29, 10.4, 6.5, 0.95],
    [-5, 14.6, 6.2, 0.92],
    [25, 10.6, 6.2, 1.2],
    [38.8, -4, 1.3, 7],
    [-38.8, -4, 1.2, 7],
    [22, 22.5, 8, 1.0],
  ]) {
    for (let clump = 0; clump < 110; clump++) {
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random());
      const x = cx + rx * r * Math.cos(a),
        z = cz + rz * r * Math.sin(a);
      const height = (0.25 + random() * 0.42) * (1 - 0.42 * r);
      const color = greens[Math.floor(random() * greens.length)];
      for (let i = 0; i < 11; i++) {
        const angle = random() * Math.PI * 2;
        const dx = Math.cos(angle),
          dz = Math.sin(angle);
        const width = 0.018 + random() * 0.025;
        const tip = height * (0.45 + random() * 0.7);
        const spread = tip * (0.24 + random() * 0.65);
        const baseX = x + dx * random() * 0.09,
          baseZ = z + dz * random() * 0.09;
        blades.push(
          baseX - dz * width,
          0.065,
          baseZ + dx * width,
          baseX + dz * width,
          0.065,
          baseZ - dx * width,
          baseX + dx * spread,
          tip + 0.07,
          baseZ + dz * spread,
        );
        for (const shade of [0.74, 0.87, 1.12])
          colors.push(color.r * shade, color.g * shade, color.b * shade);
      }
    }
  }
  const planting = new T.BufferGeometry();
  planting.setAttribute("position", new T.Float32BufferAttribute(blades, 3));
  planting.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const leaves = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  scene.add(new T.Mesh(planting, leaves));

  return () => {
    for (const geometry of [plaza, planting, ...beds]) geometry.dispose();
    for (const material of [concrete, shadow, grass, edging, leaves])
      material.dispose();
    edge?.dispose();
    turf.dispose();
  };
}
