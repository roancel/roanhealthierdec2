import * as T from "three";

type ProfilePoint = { x: number; y: number; nx: number; ny: number };

// Limit chord error to about two millimetres at furniture scale.
function quarterSegments(radius: number) {
  const maxChordError = 0.002;
  const maxAngle = 2 * Math.acos(Math.max(0, 1 - maxChordError / radius));
  return T.MathUtils.clamp(Math.ceil((Math.PI / 2) / maxAngle), 2, 20);
}

// Walk a rounded rectangle counterclockwise. Radius and dimensions use the same units.
function roundedProfile(width: number, height: number, radius: number, quarterSegments: number) {
  const points: ProfilePoint[] = [];
  const dx = width / 2 - radius, dy = height / 2 - radius;
  for (const [corner, [cx, cy]] of [[dx, dy], [-dx, dy], [-dx, -dy], [dx, -dy]].entries()) {
    for (let i = 0; i <= quarterSegments; i++) {
      // A capsule or a disk has coincident arc endpoints at its zero-length straights.
      if (i === 0 && (corner % 2 === 0 ? dy : dx) === 0) continue;
      const angle = (corner + i / quarterSegments) * Math.PI / 2;
      const nx = Math.cos(angle), ny = Math.sin(angle);
      points.push({ x: cx + radius * nx, y: cy + radius * ny, nx, ny });
    }
  }
  return points;
}

function meshBuffers() {
  const positions: number[] = [], normals: number[] = [], uv: number[] = [], indices: number[] = [];
  return {
    vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number) {
      positions.push(x, y, z);
      normals.push(nx, ny, nz);
      uv.push(u, v);
    },
    // Stitch adjacent loops with outward winding; each loop repeats cyclically.
    join(start: number, count: number) {
      for (let i = 0; i < count; i++) {
        const a = start + i, b = start + (i + 1) % count;
        indices.push(a, a + count, b + count, a, b + count, b);
      }
    },
    cap(start: number, count: number, reverse: boolean) {
      const center = positions.length / 3 - 1;
      for (let i = 0; i < count; i++) {
        const a = start + i, b = start + (i + 1) % count;
        indices.push(center, reverse ? b : a, reverse ? a : b);
      }
    },
    geometry(name: string) {
      const geometry = new T.BufferGeometry();
      geometry.name = name;
      geometry.setIndex(indices);
      geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
      geometry.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
      geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      return geometry;
    },
  };
}

// Horizontal corner radii and vertical lip radii are independent. Sampling a circular
// quadrant in each plane gives the straight faces an exactly tangent highlight.
export function roundedFurniture(width: number, height: number, depth: number, radius: number, lip: number) {
  radius = Math.min(radius, width / 2, depth / 2);
  lip = Math.min(lip, height / 2, radius);
  const profile = roundedProfile(width, depth, radius, quarterSegments(radius));
  const lipSegments = lip > 0 ? quarterSegments(lip) : 0;
  const mesh = meshBuffers();
  const count = profile.length;
  let loops = 0;
  for (const side of [-1, 1]) {
    for (let i = 0; i <= lipSegments; i++) {
      if (side === 1 && i === 0 && lip === height / 2) continue;
      const angle = lipSegments ? (i / lipSegments - (side === -1 ? 1 : 0)) * Math.PI / 2 : 0;
      const radial = Math.cos(angle), ny = Math.sin(angle);
      const inset = lip * (1 - radial);
      const y = side * (height / 2 - lip) + lip * ny;
      for (const p of profile) {
        const x = p.x - p.nx * inset, z = p.y - p.ny * inset;
        mesh.vertex(x, y, z, p.nx * radial, ny, p.ny * radial, x / width + 0.5, z / depth + 0.5);
      }
      if (loops > 0) mesh.join((loops - 1) * count, count);
      loops++;
    }
  }
  for (const side of [-1, 1]) {
    let capStart = side === 1 ? (loops - 1) * count : 0;
    if (lip === 0) {
      // Flat caps need their own normals at the sharp junction with the curved sides.
      capStart = loops * count + (side === 1 ? count + 1 : 0);
      for (const p of profile) {
        mesh.vertex(p.x, side * height / 2, p.y, 0, side, 0, p.x / width + 0.5, p.y / depth + 0.5);
      }
    }
    mesh.vertex(0, side * height / 2, 0, 0, side, 0, 0.5, 0.5);
    mesh.cap(capStart, count, side === 1);
  }
  return mesh.geometry("Rounded furniture");
}

// Sweep the same softly edged rectangular section around a circular centerline.
// A portal continues straight down from the two tangent points of its semicircle.
export function circularFrame(outerRadius: number, wall: number, depth: number, lip: number, jambHeight?: number) {
  const radius = outerRadius - wall / 2;
  const profile = roundedProfile(wall, depth, lip, quarterSegments(lip));
  const count = profile.length;
  const mesh = meshBuffers();
  let loops = 0;
  function station(nx: number, ny: number, centerY: number) {
    for (const p of profile) {
      const x = nx * (radius + p.x), y = centerY + ny * p.x;
      mesh.vertex(x, y, p.y, nx * p.nx, ny * p.nx, p.ny, x, y);
    }
    if (loops) mesh.join((loops - 1) * count, count);
    loops++;
  }
  const open = jambHeight !== undefined;
  const spring = jambHeight ?? 0;
  const segments = quarterSegments(outerRadius) * (open ? 2 : 4);
  if (open) station(1, 0, 0);
  for (let i = 0; i <= segments; i++) {
    const angle = (open ? Math.PI : 2 * Math.PI) * i / segments;
    const nx = Math.cos(angle), ny = Math.sin(angle);
    station(nx, ny, spring + ny * radius);
  }
  if (open) {
    station(-1, 0, 0);
    for (const side of [1, -1]) {
      const start = loops * count + (side === 1 ? 0 : count + 1);
      for (const p of profile)
        mesh.vertex(side * (radius + p.x), 0, p.y, 0, -1, 0, p.x, p.y);
      mesh.vertex(side * radius, 0, 0, 0, -1, 0, 0, 0);
      mesh.cap(start, count, side === -1);
    }
  }
  return mesh.geometry(open ? "Semicircular portal" : "Circular scanner bore");
}
