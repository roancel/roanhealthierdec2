import type { Settings } from "./settings";
import { type LineState, moveLines, newLines } from "./lines";
import type { Drawn, Frame } from "./scene";
import { SHEET } from "./sheet-size";
import type { Sheet } from "./sheets";
import { type Point, hover, place } from "./travel";

/** The window the sheet is drawn for. */
const WINDOW = { width: 1740, height: 1080 };

/** Plays one variation: where its reticles are, and what their lines are doing. */
export function createPlayer() {
  let reticles: { at: Point; lines: LineState }[] = [];
  let path = "";

  return (s: Settings, sheet: Sheet, frame: Frame, time: number, dt: number, pointer: Point | null, landing = false) => {
    const { width, height } = frame;
    // The page it is seen on stays the same shape, whatever it is seen in.
    const scale = Math.max(width / WINDOW.width, height / WINDOW.height) * s.type.size;
    const radius = s.travel.size * (landing ? 0.5 * Math.min(width / 1728, height / 1000) * (width <= 800 ? 1.9 : 1) : Math.min(height / 900, width / 900));
    // Behind the phone there are a few at least, so that some are always beside it.
    const count = landing ? Math.max(4, Math.round(s.travel.count)) : Math.round(s.travel.count);
    const jump = path !== s.travel.path + landing || reticles.length !== count;
    path = s.travel.path + landing;
    reticles.length = Math.min(reticles.length, count);
    const list: Drawn[] = [];
    for (let i = 0; i < count; i++) {
      const home = landing ? hover(i, time, s.travel, frame, pointer) : null;
      const goal = home ? { x: home.x, y: home.y } : place(i, time, s.travel, frame, pointer, radius);
      const size = radius * (home?.size ?? 1);
      const one = (reticles[i] ??= { at: { ...goal }, lines: newLines() });
      const before = { ...one.at };
      // A new path is eased onto; the pointer is followed a little behind.
      const rate = s.travel.path === "pointer" ? 7 : 5;
      const follow = 1 - Math.exp(-dt * rate);
      one.at.x += (goal.x - one.at.x) * follow;
      one.at.y += (goal.y - one.at.y) * follow;
      const velocity = dt && !jump ? { x: (one.at.x - before.x) / dt, y: (one.at.y - before.y) / dt } : { x: 0, y: 0 };
      const ink = (x: number, y: number) => sheet.ink((one.at.x + x * size) / scale + SHEET.width / 2, (one.at.y + y * size) / scale + SHEET.height / 2);
      const { arcs, ticks } = moveLines(one.lines, time, dt, velocity, s, ink);
      list.push({ x: one.at.x, y: one.at.y, radius: size, arcs, ticks, bars: one.lines.bars });
    }
    return { list, scale, unit: Math.max(0.01, radius / 106) };
  };
}
export type Player = ReturnType<typeof createPlayer>;
