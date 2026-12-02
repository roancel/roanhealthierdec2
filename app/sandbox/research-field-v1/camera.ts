export interface View {
  tilt: number;
  turn: number;
  distance: number;
}

export interface Camera extends View {
  /** Turns the sheet's own directions, y up and z toward the reader, into the reader's: three columns of three. */
  matrix: number[];
}

export function aim({ tilt, turn, distance }: View): Camera {
  const [a, b] = [(tilt * Math.PI) / 180, (turn * Math.PI) / 180];
  const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
  return { tilt, turn, distance, matrix: [cb, -sb * ca, sb * sa, sb, cb * ca, -cb * sa, 0, sa, ca] };
}

/** The same view, for the sheet itself. */
export const cameraTransform = ({ tilt, turn }: View) => (tilt || turn ? `rotateX(${tilt}deg) rotateZ(${turn}deg)` : "none");

/** Where a place over the sheet, from its middle and y down, falls on the page from the page's middle, and how large things are there. */
export function project({ matrix: m, distance }: Camera, x: number, y: number, z: number) {
  const up = -y;
  const at = [0, 1, 2].map((row) => m[row] * x + m[row + 3] * up + m[row + 6] * z);
  const size = distance / Math.max(1, distance - at[2]);
  return { x: at[0] * size, y: -at[1] * size, size, depth: at[2] };
}

/** Where on the sheet a place on the page falls; null above the horizon. */
export function unproject({ matrix: m, distance }: Camera, x: number, y: number) {
  const eye = [m[2] * distance, m[5] * distance, m[8] * distance];
  const ray = [0, 1, 2].map((col) => m[col * 3] * x - m[col * 3 + 1] * y - m[col * 3 + 2] * distance);
  if (ray[2] >= -1e-3) return null;
  const t = -eye[2] / ray[2];
  return { x: eye[0] + ray[0] * t, y: -(eye[1] + ray[1] * t) };
}
