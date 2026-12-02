import * as THREE from "three";
import { bodyRadius, createSphero } from "../../sphero-model";
import { createDippingMaterial, patternModeToIndex, type PeerReflectionState } from "../dipping-material";
import { LAMP_PALETTES, type PaletteId } from "../palettes";

/** Left to right, with the beige patient Sphero at the center of the four helpers. */
const LINEUP: PaletteId[] = ["green", "pink", "beige", "orange", "blue"];
const SPACING = 2.75;
const SPIN_SECONDS = 1.6;

export const lineupHalfWidth = ((LINEUP.length - 1) / 2) * SPACING + bodyRadius;

export function createCharacter(
  index: number,
  geometry: THREE.SphereGeometry,
  envMap: THREE.Texture,
  peers: PeerReflectionState,
) {
  const palette = LAMP_PALETTES[LINEUP[index]];
  const headSlot = index + LINEUP.length;
  const bodyMat = createDippingMaterial(palette, envMap, peers, index, { seed: index + 1 });
  const headMat = createDippingMaterial(palette, envMap, peers, headSlot, { isHead: true, seed: index + 1.37 });
  const { body, head } = createSphero(geometry, bodyMat.material, headMat.material);
  const light = new THREE.PointLight(palette.lightColor, 6, 12, 2);
  const group = new THREE.Group();
  for (const mesh of [body, head]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.character = index;
  }
  group.add(body, head, light);

  peers.seeds[index] = index + 1;
  peers.seeds[headSlot] = index + 1.37;
  for (const { slot, material } of [{ slot: index, material: bodyMat }, { slot: headSlot, material: headMat }]) {
    material.uniforms.uPatternMode.value = patternModeToIndex("Rich gradient");
    peers.baseColors[slot].set(palette.base);
    peers.band1Colors[slot].set(palette.band1);
    peers.band2Colors[slot].set(palette.band2);
    peers.band3Colors[slot].set(palette.band3);
  }

  const offset = index - (LINEUP.length - 1) / 2;
  const homeX = offset * SPACING;
  // The ends step forward so the line curves around the viewer.
  const homeZ = offset * offset * 0.28;
  const headReach = head.position.y - bodyRadius;
  const lean = new THREE.Vector3();
  const roll = new THREE.Quaternion();
  const spin = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const rollAxis = new THREE.Vector3(0, 0, 1);
  let gazeX = 0;
  let gazeY = 0;
  let spinTime = SPIN_SECONDS;

  function writePeer(slot: number, mesh: THREE.Mesh) {
    peers.spheres[slot].set(mesh.position.x, mesh.position.y, mesh.position.z, mesh.scale.x);
    peers.upAxes[slot].set(0, 1, 0).applyQuaternion(mesh.quaternion);
    peers.rightAxes[slot].set(1, 0, 0).applyQuaternion(mesh.quaternion);
  }

  return {
    group,
    light,
    palette,
    materials: [bodyMat, headMat],
    spin() {
      spinTime = 0;
    },
    /** `time` drives the idle sway; `dt` eases the gaze and the spin. */
    step(time: number, dt: number, target: THREE.Vector3 | null, gaze: number, sway: number) {
      const phase = index * 1.73;
      // No-slip roll: the body turns by exactly the distance it travels, carrying its gradient with it.
      const travel = Math.sin(time * 0.62 + phase) * 0.16 * sway;
      const x = homeX + travel;
      roll.setFromAxisAngle(rollAxis, -travel / bodyRadius);

      const wantX = target ? THREE.MathUtils.clamp((target.x - x) * 0.11, -0.42, 0.42) * gaze : 0;
      const wantY = target ? THREE.MathUtils.clamp((bodyRadius + headReach - target.y) * 0.1, -0.22, 0.3) * gaze : 0;
      const follow = 1 - Math.exp(-dt * 5.5);
      gazeX += (wantX - gazeX) * follow;
      gazeY += (wantY - gazeY) * follow;

      spinTime = Math.min(SPIN_SECONDS, spinTime + dt);
      const u = spinTime / SPIN_SECONDS;
      const turn = THREE.MathUtils.smootherstep(u, 0, 1) * Math.PI * 2;
      const bob = Math.sin(u * Math.PI) ** 2 * 0.2;

      body.position.set(x, bodyRadius, homeZ);
      body.quaternion.copy(spin.setFromAxisAngle(up, turn)).multiply(roll);

      const breath = Math.sin(time * 0.9 + phase) * 0.018 * sway;
      lean.set(gazeX + Math.sin(time * 0.47 + phase * 2) * 0.05 * sway, 1, gazeY).normalize();
      head.position.copy(body.position).addScaledVector(lean, headReach + breath + bob);
      head.quaternion.setFromUnitVectors(up, lean).multiply(spin);
      light.position.set(x, bodyRadius * 0.92, homeZ);

      writePeer(index, body);
      writePeer(headSlot, head);
    },
    dispose() {
      bodyMat.dispose();
      headMat.dispose();
    },
  };
}

export const characterCount = LINEUP.length;
