import * as T from "three";

export const towerEnvelope = { left: -9.85, right: 10.32, back: -5.25, front: 4.28 };

// Both ends are half circles. The same tangencies drive the slab edges and bent glass.
export function capsulePlan(left: number, right: number, back: number, front: number) {
  const radius = (front - back) / 2;
  return { radius, leftCenter: left + radius, rightCenter: right - radius, centerZ: (back + front) / 2 };
}

export function capsuleOutline(left: number, right: number, back: number, front: number) {
  const { radius, leftCenter, rightCenter, centerZ } = capsulePlan(left, right, back, front);
  const outline = new T.Shape();
  // Extrusion uses XY before rotating the floor into XZ.
  outline.moveTo(leftCenter, -back);
  outline.lineTo(rightCenter, -back);
  outline.absarc(rightCenter, -centerZ, radius, Math.PI / 2, -Math.PI / 2, true);
  outline.lineTo(leftCenter, -front);
  outline.absarc(leftCenter, -centerZ, radius, -Math.PI / 2, -3 * Math.PI / 2, true);
  outline.closePath();
  return outline;
}

// The outer wall of the extrusion starts at the tangent of the flat faces.
// Sweep it through a semicircle, with equally spaced angles and smooth radial normals.
export function roundSlabPerimeter(geometry: T.BufferGeometry, plan: ReturnType<typeof capsulePlan>, thickness: number) {
  const positions = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  const lip = thickness / 2;
  const flatRadius = plan.radius - lip;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), z = positions.getZ(i);
    const spineX = T.MathUtils.clamp(x, plan.leftCenter, plan.rightCenter);
    const dx = x - spineX, dz = z - plan.centerZ;
    const distance = Math.hypot(dx, dz);
    if (Math.abs(distance - flatRadius) > 0.00001) continue;

    const height = T.MathUtils.clamp(positions.getY(i) / thickness, 0, 1);
    const angle = (height - 0.5) * Math.PI;
    const radial = Math.cos(angle), vertical = Math.sin(angle);
    const ux = dx / distance, uz = dz / distance;
    const offset = lip * radial;
    positions.setXYZ(i, x + ux * offset, lip * (1 + vertical), z + uz * offset);
    normals.setXYZ(i, ux * radial, vertical, uz * radial);
  }
  geometry.computeBoundingSphere();
}

export const wardSlabThickness = 0.373;
export const roofSlabThickness = 0.448;
// Seat the curtain wall 40 mm inside the flat face of the thickest slab.
export const curtainWallInset = Math.max(wardSlabThickness, roofSlabThickness) / 2 + 0.04;
export const ceilingLightInset = curtainWallInset + 0.18;

export function ceilingDiffuser() {
  const { left, right, back, front } = towerEnvelope;
  const outline = (inset: number) => capsuleOutline(left + inset, right - inset, back + inset, front - inset);
  const halfWidth = 0.048;
  const strip = outline(ceilingLightInset - halfWidth);
  const inner = outline(ceilingLightInset + halfWidth);
  strip.holes.push(new T.Path(inner.getPoints(32).reverse()));
  const geometry = new T.ExtrudeGeometry(strip, { depth: 0.018, bevelEnabled: false, curveSegments: 32 });
  geometry.name = "Perimeter ceiling diffuser";
  return geometry.rotateX(-Math.PI / 2);
}
