import * as THREE from "three";
import { createSphero } from "../../sphero-model";
import { createDippingMaterial, patternModeToIndex, type PeerReflectionState } from "../dipping-material";
import { LAMP_PALETTES, LINEUP_PRESETS, type PaletteId } from "../palettes";
import { COUNT, type Simulation } from "./simulation";

/** What a simulation supplies per Sphero. The optional parts add character on top of plain rolling. */
export interface Ride extends Pick<Simulation["riders"][number], "position" | "grip"> {
  /** Turning in place, in radians per second. */
  spin?: number;
  /** Extra head lean and lift. Supplying a glance also makes the head springy. */
  glance?: THREE.Vector3;
  hop?: number;
}

export function createRiders(simulation: { riders: Ride[] }, geometry: THREE.SphereGeometry, envMap: THREE.Texture, peers: PeerReflectionState, lineup: PaletteId[] = LINEUP_PRESETS["Hero · Patient + 4 Helpers"], sizes: number[] = []) {
  const delta = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const wanted = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  return lineup.map((id, index) => {
    const palette = LAMP_PALETTES[id];
    const headSlot = index + COUNT;
    const materials = [false, true].map((isHead) =>
      createDippingMaterial(palette, envMap, peers, isHead ? headSlot : index, { isHead, seed: index + (isHead ? 1.37 : 1) }));
    const { body, head } = createSphero(geometry, materials[0].material, materials[1].material);
    const size = sizes[index] ?? 1;
    const reach = (head.position.y - body.position.y) * size;
    body.scale.multiplyScalar(size);
    head.scale.multiplyScalar(size);
    const group = new THREE.Group();
    group.add(body, head);
    const lean = new THREE.Vector3();
    const leanSpeed = new THREE.Vector3();
    let lift = 0;
    let placed = false;

    [index, headSlot].forEach((slot, i) => {
      peers.seeds[slot] = index + (i ? 1.37 : 1);
      peers.baseColors[slot].set(palette.base);
      peers.band1Colors[slot].set(palette.band1);
      peers.band2Colors[slot].set(palette.band2);
      peers.band3Colors[slot].set(palette.band3);
      materials[i].uniforms.uPatternMode.value = patternModeToIndex("Rich gradient");
    });
    for (const mesh of [body, head]) mesh.castShadow = true;

    return {
      group,
      palette,
      body,
      head,
      materials,
      step(dt: number) {
        const { position, grip, spin = 0, glance, hop = 0 }: Ride = simulation.riders[index];
        if (placed) delta.subVectors(position, body.position);
        else delta.set(0, 0, 0);
        placed = true;
        body.position.copy(position);
        // No-slip rolling: the gradient turns by exactly the distance travelled.
        axis.set(delta.z, 0, -delta.x);
        if (grip > 0 && axis.lengthSq() > 1e-12) {
          turn.setFromAxisAngle(axis.normalize(), delta.length() / grip);
          body.quaternion.premultiply(turn).normalize();
        }
        if (spin) body.quaternion.premultiply(turn.setFromAxisAngle(up, spin * dt)).normalize();
        // The hovering head leans into travel and trails vertical motion.
        if (dt > 0) {
          const speed = Math.max(dt, 1e-3);
          wanted.set(delta.x / speed, 0, delta.z / speed).multiplyScalar(0.06).clampLength(0, 0.3);
          const follow = 1 - Math.exp(-dt * 6);
          if (glance) {
            // Underdamped, so a hard stop whips the head past its balance point.
            leanSpeed.addScaledVector(wanted.add(glance).sub(lean), 70 * dt).multiplyScalar(Math.exp(-5.5 * dt));
            lean.addScaledVector(leanSpeed, dt);
          } else lean.lerp(wanted, follow);
          lift += (THREE.MathUtils.clamp((-delta.y / speed) * 0.06, -0.1, 0.22) - lift) * follow;
        }
        wanted.set(lean.x, 1, lean.z).normalize();
        head.position.copy(position).addScaledVector(wanted, reach + lift + hop);
        [body, head].forEach((mesh, i) => {
          const slot = i ? headSlot : index;
          peers.spheres[slot].set(mesh.position.x, mesh.position.y, mesh.position.z, mesh.scale.x);
          peers.upAxes[slot].set(0, 1, 0).applyQuaternion(mesh.quaternion);
          peers.rightAxes[slot].set(1, 0, 0).applyQuaternion(mesh.quaternion);
        });
      },
    };
  });
}
