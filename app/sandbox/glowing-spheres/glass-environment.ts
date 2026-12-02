import * as THREE from "three";

function createRadialTexture(stops: [number, string][]): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createGlassStudioEnvironment(pmrem: THREE.PMREMGenerator): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#060609");

  const stripTexture = createRadialTexture([
    [0.0, "rgba(255, 253, 248, 1.0)"],
    [0.55, "rgba(255, 252, 246, 0.72)"],
    [0.85, "rgba(245, 248, 255, 0.16)"],
    [1.0, "rgba(245, 248, 255, 0.0)"],
  ]);

  const makeStrip = (
    w: number,
    h: number,
    pos: [number, number, number],
    lookAt: [number, number, number],
    color: string,
    intensity: number,
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      map: stripTexture,
      transparent: true,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.lookAt(...lookAt);
    envScene.add(mesh);
    return mesh;
  };

  const strips = [
    makeStrip(2.4, 9.5, [-11, 7.5, 6.5], [0, 1, 0], "#fffbf4", 2.4),
    makeStrip(1.7, 8.5, [12.5, 5.5, -3.5], [0, 1, 0], "#dce8ff", 1.75),
    makeStrip(7.5, 1.2, [0.5, 14.5, -1.5], [0, 0, 0], "#f8f6f2", 1.2),
    makeStrip(3.2, 4.5, [-10, 2.2, -9.5], [0, 1, 0], "#ffe8cc", 0.65),
  ];

  const target = pmrem.fromScene(envScene, 0.014);

  for (const mesh of strips) {
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
  }
  stripTexture.dispose();

  return target;
}
