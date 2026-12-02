import * as THREE from "three";

/** A bright softbox room with dark flags, which is what gives chrome its crisp edges. */
export function createProductEnvironment(pmrem: THREE.PMREMGenerator) {
  const room = new THREE.Scene();
  room.background = new THREE.Color("#777b82");
  const geometry = new THREE.PlaneGeometry(1, 1);
  const card = (w: number, h: number, x: number, y: number, z: number, color: string, power: number) => {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.scale.set(w, h, 1);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
    return material;
  };
  const cards = [
    card(16, 16, 0, 12, 0, "#ffffff", 2.6),
    card(5, 16, -12, 2, 5, "#ffffff", 3.4),
    card(3, 16, 12, 3, 3, "#eef4ff", 2.8),
    card(3, 18, -5, 0, 13, "#0c0d10", 1),
    card(3, 18, 9, 0, 10, "#0c0d10", 1),
    card(10, 4, 0, 3, -13, "#fff8ef", 1.8),
    card(24, 24, 0, -12, 0, "#8d9096", 0.55),
  ];
  const target = pmrem.fromScene(room, 0.012);
  geometry.dispose();
  for (const material of cards) material.dispose();
  return target;
}

export function createMachineMaterials() {
  // Fine, direction-free grain: the blasted texture rather than brushed lines.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const context = canvas.getContext("2d")!;
  const pixels = context.createImageData(256, 256);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const value = 90 + Math.random() * 120;
    pixels.data.set([value, value, value, 255], i);
  }
  context.putImageData(pixels, 0, 0);
  const grain = new THREE.CanvasTexture(canvas);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.repeat.set(3, 3);
  grain.anisotropy = 8;

  const chrome = new THREE.MeshStandardMaterial({ metalness: 1 });
  const aluminum = new THREE.MeshStandardMaterial({ metalness: 1, bumpMap: grain });
  const glass = new THREE.MeshPhysicalMaterial({ ior: 1.45, metalness: 0, specularIntensity: 0.7 });
  return {
    chrome,
    aluminum,
    glass,
    dispose() {
      chrome.dispose();
      aluminum.dispose();
      glass.dispose();
      grain.dispose();
    },
  };
}

export type MachineMaterials = ReturnType<typeof createMachineMaterials>;
