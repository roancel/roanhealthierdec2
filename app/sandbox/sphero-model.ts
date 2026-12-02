import { Mesh, type MeshStandardMaterial, type SphereGeometry } from "three";

export const bodyRadius = 1;
const headDiameter = 2 * bodyRadius * 0.555;
const headGap = headDiameter * 0.2;
export const modelHeight = 2 * bodyRadius + headGap + headDiameter;

export function createSphero(
  geometry: SphereGeometry,
  shell: MeshStandardMaterial,
  cap: MeshStandardMaterial,
) {
  const body = new Mesh(geometry, shell);
  body.scale.setScalar(bodyRadius);
  body.position.y = bodyRadius;
  const head = new Mesh(geometry, cap);
  head.scale.setScalar(headDiameter / 2);
  head.position.y = modelHeight - headDiameter / 2;
  return { body, head };
}
