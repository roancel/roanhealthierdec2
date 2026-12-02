/** How far from where a ball touches the floor its light is worked out, in radii. */
export const PHOTON_REACH = 3.8;
export const PHOTON_SIZE = 320;
/** Toward the lamp: x to the right, y away, z up. */
export const LAMP: [number, number, number] = [-0.53, 0.62, 0.574];

const LAMPS = 18;
const RAYS = 190;

/** Fresnel: the share of light a dielectric turns back. */
function turnedBack(cos: number, ior: number) {
  const sin2 = (1 - cos * cos) / (ior * ior);
  const inner = Math.sqrt(Math.max(0, 1 - sin2));
  const a = (cos - ior * inner) / (cos + ior * inner);
  const b = (inner - ior * cos) / (inner + ior * cos);
  return (a * a + b * b) / 2;
}

/**
 * Sends light from a wide lamp through a ball of glass and counts where it lands: the shadow and the bright
 * figure inside it are whatever that comes to, color by color.
 */
export function castPhotons(ior: number, dispersion: number) {
  const n = PHOTON_SIZE;
  const cell = (2 * PHOTON_REACH) / n;
  const out = new Float32Array(n * n * 4);
  const lit = new Float32Array(n * n * 3);
  const size = Math.hypot(...LAMP);
  const L = LAMP.map((v) => v / size);
  const side = Math.hypot(L[0], L[1]);
  const u = [-L[1] / side, L[0] / side, 0];
  const v = [L[1] * u[2] - L[2] * u[1], L[2] * u[0] - L[0] * u[2], L[0] * u[1] - L[1] * u[0]];
  for (let k = 0; k < LAMPS; k++) {
    const radius = Math.sqrt((k + 0.5) / LAMPS) * 0.13;
    const turn = k * 2.39996;
    let d = L.map((l, i) => l + (u[i] * Math.cos(turn) + v[i] * Math.sin(turn)) * radius);
    const length = Math.hypot(...d);
    d = d.map((x) => x / length);
    // What the ball stands in the way of.
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const [px, py] = [(x + 0.5) * cell - PHOTON_REACH, (y + 0.5) * cell - PHOTON_REACH];
      const along = px * d[0] + py * d[1] - d[2];
      const off = px * px + py * py + 1 - along * along;
      out[(y * n + x) * 4 + 3] += along < 0 && off < 1 ? 1 : 0;
    }
    const flux = (2 / RAYS) ** 2 / (cell * cell * d[2]);
    for (let j = 0; j < RAYS; j++) for (let i = 0; i < RAYS; i++) {
      const a = ((i + 0.5 + 0.35 * Math.sin(k * 12.9 + j)) / RAYS) * 2 - 1;
      const b = ((j + 0.5 + 0.35 * Math.cos(k * 7.3 + i)) / RAYS) * 2 - 1;
      const r2 = a * a + b * b;
      if (r2 >= 0.998) continue;
      const h = Math.sqrt(1 - r2);
      const [nx, ny, nz] = [0, 1, 2].map((c) => u[c] * a + v[c] * b + d[c] * h);
      for (let c = 0; c < 3; c++) {
        const index = ior + (c - 1) * Math.max(dispersion, 0.006);
        // In at one side, straight across, and out at the other.
        const eta = 1 / index;
        const inner = Math.sqrt(1 - eta * eta * r2);
        const bend = eta * h - inner;
        const [tx, ty, tz] = [-d[0] * eta + bend * nx, -d[1] * eta + bend * ny, -d[2] * eta + bend * nz];
        const across = -2 * (nx * tx + ny * ty + nz * tz);
        const [fx, fy, fz] = [nx + tx * across, ny + ty * across, nz + tz * across];
        const leave = h - index * inner;
        const [ox, oy, oz] = [tx * index + leave * fx, ty * index + leave * fy, tz * index + leave * fz];
        if (oz > -0.05) continue;
        const t = (fz + 1) / -oz;
        const gx = Math.floor((fx + ox * t + PHOTON_REACH) / cell);
        const gy = Math.floor((fy + oy * t + PHOTON_REACH) / cell);
        if (gx < 0 || gy < 0 || gx >= n || gy >= n) continue;
        lit[(gy * n + gx) * 3 + c] += flux * (1 - turnedBack(h, index)) ** 2;
      }
    }
  }
  // A little smoothing for the grain of having only so much light to send.
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 3; c++) {
    let sum = 0;
    let weight = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const [gx, gy] = [x + i, y + j];
      if (gx < 0 || gy < 0 || gx >= n || gy >= n) continue;
      const w = 1 / (1 + i * i + j * j);
      sum += lit[(gy * n + gx) * 3 + c] * w;
      weight += w;
    }
    out[(y * n + x) * 4 + c] = Math.min(6, 1 - out[(y * n + x) * 4 + 3] / LAMPS + sum / weight / LAMPS);
  }
  for (let i = 3; i < out.length; i += 4) out[i] /= LAMPS;
  return out;
}
