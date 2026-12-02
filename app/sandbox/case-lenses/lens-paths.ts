export interface Lens {
  /** Where it stands on the plane. */
  x: number;
  y: number;
  radius: number;
}

/** Very big beside very small, in an order that keeps big ones apart in their lanes. */
const SCALES = [1.65, 0.26, 0.3, 1.4, 1, 0.5, 0.38, 0.9, 0.75];

/**
 * Lenses read the plane the way the eye does: along the lines, in lanes one above another. Lanes run
 * opposite ways, and those sharing one keep their distance, so no two ever meet.
 */
export function placeLenses(count: number, travelled: number, time: number, size: number, sway: number, sheet: { width: number; height: number }): Lens[] {
  const lanes = Math.min(count, 2);
  const laneHeight = (sheet.height * 0.92) / lanes;
  return Array.from({ length: count }, (_, i) => {
    const lane = i % lanes;
    const place = Math.floor(i / lanes);
    const sharing = Math.ceil((count - lane) / lanes);
    const direction = lane % 2 ? -1 : 1;
    // Far enough past both edges to come and go inside the white.
    const span = sheet.width + size * 4;
    const start = (place + [0.15, 0.6][lane]) / sharing;
    const along = (((start + (direction * travelled * [1, 0.82][lane]) / span) % 1) + 1) % 1;
    const radius = size * SCALES[i % SCALES.length];
    const room = Math.max(0, laneHeight / 2 - radius);
    return {
      x: (along - 0.5) * span,
      y: sheet.height * 0.46 - (lane + 0.5) * laneHeight + Math.sin(time * 0.23 + i * 2.1) * room * sway,
      radius,
    };
  });
}
