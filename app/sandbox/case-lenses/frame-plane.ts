export interface Outline {
  nearEdge: number;
  farEdge: number;
  height: number;
}

/**
 * Finds the one view of a flat sheet, straight on and leaning away, that gives it a wanted outline.
 *
 * At tilt t and distance D the near and far edges stand at D - h sin t and D + h sin t, h being half the
 * sheet. Their ratio fixes h sin t / D, the outline's proportions fix cos t, and its width the focal length.
 */
export function framePlane(sheet: { width: number; height: number }, page: { width: number; height: number }, outline: Outline) {
  const half = sheet.height / 2;
  const lean = (1 - outline.farEdge) / (1 + outline.farEdge);
  // A sheet too short for the outline can at most face the viewer.
  const cos = Math.min(0.995, (outline.height * sheet.width) / half / (1 + outline.farEdge));
  const sin = Math.sqrt(1 - cos * cos);
  const distance = (half * sin) / lean;
  const focal = (outline.nearEdge * page.width * (1 - lean) * distance) / sheet.width;
  // The outline's middle sits below the point looked at, by the difference between its two halves.
  const below = (focal * half * cos) / (distance * (1 - lean));
  const above = (focal * half * cos) / (distance * (1 + lean));
  return { sin, cos, distance, fov: 2 * Math.atan(page.height / 2 / focal), lift: (below - above) / 2 };
}
