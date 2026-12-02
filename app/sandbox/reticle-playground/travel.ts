import type { Settings } from "./settings";

export interface Point { x: number; y: number }

const TAU = Math.PI * 2;
/** Lines of type crossed in one reading of the page. */
const ROWS = 4;

/** Where one is on its way, from the middle of the page as shares of half its size. */
export function along(path: string, turn: number, pointer: Point | null): Point {
  const a = turn * TAU;
  switch (path) {
    case "reading": {
      const row = ((turn % 1) + 1) % 1 * ROWS;
      const line = Math.floor(row);
      const within = row - line;
      // Slowly along, and quickly back.
      const back = Math.min(1, Math.max(0, (within - 0.84) / 0.16));
      const eased = back * back * (3 - 2 * back);
      const x = within < 0.84 ? (within / 0.84) * 2 - 1 : 1 - eased * 2;
      const at = (l: number) => ((l % ROWS) / (ROWS - 1)) * 2 - 1;
      return { x, y: at(line) + (at(line + 1) - at(line)) * eased };
    }
    case "orbit": return { x: Math.cos(a), y: Math.sin(a) };
    case "figure eight": return { x: Math.sin(a), y: Math.sin(a * 2) * 0.7 };
    case "pointer": return pointer ?? { x: 0, y: 0 };
    case "still": return { x: 0, y: 0 };
    default: return { x: Math.sin(a) * 0.8 + Math.sin(a * 2.3 + 1) * 0.2, y: Math.sin(a * 1.37 + 0.6) * 0.75 + Math.sin(a * 2.9) * 0.2 };
  }
}

export function place(i: number, time: number, t: Settings["travel"], page: { width: number; height: number }, pointer: Point | null, radius: number): Point {
  const count = Math.round(t.count);
  const at = along(t.path, time / t.seconds + i / count, pointer);
  const held = t.path === "still" || t.path === "pointer";
  const reach = t.path === "pointer" ? 1 : t.reach;
  // Where several would be in one place, they stand side by side.
  const side = held ? (i - (count - 1) / 2) * radius * 2.15 : 0;
  return { x: at.x * reach * page.width * 0.5 + side, y: at.y * reach * page.height * 0.5 };
}

/** Where they hover behind the phone, from the middle of the page as shares of half its size. */
const HOMES: [x: number, y: number, size: number][] = [[0.2, 0.34, 1.12], [0.84, -0.06, 0.86], [0.24, -0.52, 0.7], [0.8, 0.66, 0.94], [0.78, -0.72, 0.62]];
/** On a narrow page the phone stands below, in the middle. */
const STACKED: [x: number, y: number, size: number][] = [[-0.55, 0.62, 1.1], [0.6, 0.3, 0.9], [-0.5, 0.06, 0.7], [0.62, 0.8, 0.9], [0.1, 0.0, 0.6]];

export function hover(i: number, time: number, t: Settings["travel"], page: { width: number; height: number }, pointer: Point | null) {
  const [x, y, size] = (page.width <= 800 ? STACKED : HOMES)[i];
  const held = t.path === "still" || t.path === "pointer";
  const at = held ? (t.path === "pointer" && pointer ? pointer : { x: 0, y: 0 }) : along(t.path, time / t.seconds + i * 0.37, null);
  const reach = t.reach * 0.16;
  // All the while a little up and down, as what floats is.
  const float = t.path === "still" ? 0 : Math.sin(time * 0.7 + i * 2.1) * 0.012;
  return { x: (x + at.x * reach) * page.width * 0.5, y: (y + at.y * reach + float) * page.height * 0.5, size };
}
