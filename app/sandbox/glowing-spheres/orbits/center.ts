import * as THREE from "three";
import type { PeerReflectionState } from "../dipping-material";

/** The solid core as a fraction of the halo. */
const CORE = 0.17;

/** A ball of pure light: an unshaded core melting into a wide halo, breathing slowly. */
export function createCenter(geometry: THREE.SphereGeometry, peers: PeerReflectionState, slot: number, radius: number) {
  const group = new THREE.Group();
  // Unlit, so nothing can shade it.
  const material = new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false });
  const sphere = new THREE.Mesh(geometry, material);
  sphere.scale.setScalar(radius);

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const context = canvas.getContext("2d")!;
  const pixels = context.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) {
    const distance = Math.hypot((i % 256) - 127.5, Math.floor(i / 256) - 127.5) / 128;
    // Dithered, because a glow this faint would otherwise show rings.
    // Nearly solid at the edge of the core, so the ball has no outline, then a long falloff.
    const beyond = Math.max(0, distance - CORE);
    const fade = THREE.MathUtils.smoothstep(1 - distance, 0, 0.6);
    const alpha = (0.62 * Math.exp(-beyond * 22) + 0.38 * Math.exp(-beyond * 4)) * fade * 255 + (distance < 1 ? Math.random() - 0.5 : 0);
    pixels.data.set([255, 255, 255, alpha], i * 4);
  }
  context.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const haloMaterial = new THREE.SpriteMaterial({ map: texture, depthWrite: false, toneMapped: false });
  const halo = new THREE.Sprite(haloMaterial);
  halo.scale.setScalar((radius * 2) / CORE);
  const light = new THREE.PointLight("#ffffff", 1, 22, 2);
  group.add(halo, sphere, light);

  // The orbiting Spheros see it in their reflections.
  for (const colors of [peers.baseColors, peers.band1Colors, peers.band2Colors, peers.band3Colors]) colors[slot].set("#ffffff");

  return {
    group,
    update(time: number, glow: number) {
      const breath = 1 + Math.sin(time * 0.9) * 0.1;
      group.position.y = Math.sin(time * 0.8) * 0.1;
      const strength = Math.min(1, glow * breath);
      haloMaterial.opacity = strength;
      halo.scale.setScalar(((radius * 2) / CORE) * (0.96 + 0.04 * breath));
      light.intensity = 70 * glow * breath;
      peers.spheres[slot].set(0, group.position.y, 0, radius);
    },
    dispose() {
      material.dispose();
      haloMaterial.dispose();
      texture.dispose();
    },
  };
}
