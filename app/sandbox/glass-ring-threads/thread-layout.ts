export interface Point {
  x: number;
  y: number;
}

export interface Box extends Point {
  w: number;
  h: number;
}

/** A module's place: its middle, and its size. */
export interface Spot extends Box {
  id: number;
}

/** The room there is inside the ring, measured from its middle. */
export interface Room {
  radius: number;
  /** What must stay clear: the headline and buttons. */
  keep: Box[];
}

const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const overlap = (a: Box, b: Box, margin: number) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + margin && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + margin;

const turn = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const cross = (a: Point, b: Point, c: Point, d: Point) =>
  turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;

/** Whether a straight line passes through a box grown by a margin. */
function meets(a: Point, b: Point, box: Box, margin: number) {
  let [from, to] = [0, 1];
  for (const axis of ["x", "y"] as const) {
    const half = (axis === "x" ? box.w : box.h) / 2 + margin;
    const span = b[axis] - a[axis];
    const start = a[axis] - box[axis];
    if (Math.abs(span) < 1e-6) {
      if (Math.abs(start) > half) return false;
      continue;
    }
    const [near, far] = [(-half - start) / span, (half - start) / span];
    from = Math.max(from, Math.min(near, far));
    to = Math.min(to, Math.max(near, far));
    if (from > to) return false;
  }
  return true;
}

export interface Plan {
  spots: Box[];
  /** The module already there that the thread arrives at, if it found one. */
  joins: Spot | null;
}

const LEAST = 84;
const MOST = 240;

/**
 * Finds a way for a thread through the open space inside the ring, from a circle's rim: past the headline and
 * every module there already, to the nearest of them, or a little way in if there are none to reach.
 */
export function planThread(start: Point, sizes: { w: number; h: number }, room: Room, spots: Spot[], lines: [Point, Point][], steps: number, reach: number, random: () => number): Plan {
  const { w, h } = sizes;
  const places: Box[] = [];
  const fits = (box: Box) =>
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([x, y]) => Math.hypot(box.x + (x * box.w) / 2, box.y + (y * box.h) / 2) < room.radius)
    && !room.keep.some((keep) => overlap(box, keep, 10))
    && !spots.some((spot) => overlap(box, spot, 14));
  for (let y = -room.radius; y < room.radius; y += 30) {
    for (let x = -room.radius; x < room.radius; x += 46) {
      const box = { x: x + (random() - 0.5) * 38, y: y + (random() - 0.5) * 24, w, h };
      if (fits(box)) places.push(box);
    }
  }
  const open = (a: Point, b: Point, ...ends: Box[]) =>
    !room.keep.some((keep) => meets(a, b, keep, 8))
    && !spots.some((spot) => !ends.includes(spot) && meets(a, b, spot, 5));
  const crossings = (a: Point, b: Point) => lines.reduce((sum, [c, d]) => sum + Number(cross(a, b, c, d)), 0);
  const price = (a: Point, b: Point) => {
    const length = apart(a, b);
    // Long easy strides rather than many small ones, and as few crossings as can be.
    return 90 + length + Math.abs(length - 150) * 0.5 + 600 * crossings(a, b);
  };

  const cost = places.map(() => Infinity);
  const hops = places.map(() => 0);
  const from = places.map(() => -1);
  const done = places.map(() => false);
  places.forEach((place, i) => {
    const length = apart(start, place);
    if (length < 46 || length > 190 || !open(start, place)) return;
    cost[i] = price(start, place);
    hops[i] = 1;
  });
  let best = { at: -1, total: Infinity, joins: null as Spot | null };
  for (;;) {
    let at = -1;
    for (let i = 0; i < places.length; i++) if (!done[i] && cost[i] < Infinity && (at < 0 || cost[i] < cost[at])) at = i;
    if (at < 0 || cost[at] > best.total) break;
    done[at] = true;
    if (hops[at] >= 1) {
      for (const spot of spots) {
        const length = apart(places[at], spot);
        if (length < LEAST || length > MOST || !open(places[at], spot, spot)) continue;
        const total = cost[at] + price(places[at], spot);
        if (total < best.total) best = { at, total, joins: spot };
      }
    }
    if (hops[at] >= reach) continue;
    for (let i = 0; i < places.length; i++) {
      if (done[i]) continue;
      const length = apart(places[at], places[i]);
      if (length < LEAST || length > MOST || overlap(places[at], places[i], 10) || !open(places[at], places[i])) continue;
      const total = cost[at] + price(places[at], places[i]);
      if (total >= cost[i]) continue;
      cost[i] = total;
      hops[i] = hops[at] + 1;
      from[i] = at;
    }
  }
  if (!best.joins) {
    // Nothing to join: go as far as a thread goes on its own, somewhere different each time.
    const ends = places.map((_, i) => i).filter((i) => done[i] && hops[i] === steps);
    const any = ends.length ? ends : places.map((_, i) => i).filter((i) => done[i]);
    // Toward the open lower and upper spaces, where there is more room for others to come.
    any.sort((a, b) => Math.abs(places[b].y) - Math.abs(places[a].y));
    best.at = any.length ? any[Math.floor(random() * Math.max(1, any.length * 0.5))] : -1;
  }
  const way: Box[] = [];
  for (let at = best.at; at >= 0; at = from[at]) {
    // The search only looks a step back, so two modules of one thread could still share a place.
    if (!way.some((box) => overlap(box, places[at], 8))) way.unshift(places[at]);
  }
  return { spots: way, joins: best.joins };
}

/** A free place beside a module for a branch of its own. */
export function planBranch(from: Box, sizes: { w: number; h: number }, room: Room, spots: Spot[], lines: [Point, Point][], random: () => number): Box | null {
  let best: Box | null = null;
  let least = Infinity;
  for (let i = 0; i < 60; i++) {
    const angle = random() * Math.PI * 2;
    const length = 56 + random() * 80;
    const box = { x: from.x + Math.cos(angle) * length * 1.25, y: from.y + Math.sin(angle) * length, ...sizes };
    const inside = [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([x, y]) => Math.hypot(box.x + (x * box.w) / 2, box.y + (y * box.h) / 2) < room.radius);
    if (!inside || room.keep.some((keep) => overlap(box, keep, 10) || meets(from, box, keep, 8))) continue;
    if (spots.some((spot) => overlap(box, spot, 14) || (spot !== from && meets(from, box, spot, 5)))) continue;
    const crossed = lines.reduce((sum, [a, b]) => sum + Number(cross(from, box, a, b)), 0);
    if (crossed * 100 + length < least && !crossed) {
      least = length;
      best = box;
    }
  }
  return best;
}

const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;
export type Corner = (typeof CORNERS)[number];
export const cornerAt = (box: Box, [x, y]: Corner): Point => ({ x: box.x + (x * box.w) / 2, y: box.y + (y * box.h) / 2 });

/** The shortest clear line from one thread's modules to any other's, for a thread left on its own. */
export function planLink<T extends Spot>(own: T[], others: T[], room: Room, lines: [Point, Point][], longest: number) {
  let best: { from: T; to: T; corners: [Corner, Corner] } | null = null;
  let least = Infinity;
  const all = [...own, ...others];
  for (const a of own) {
    for (const b of others) {
      for (const leave of CORNERS) {
        for (const arrive of CORNERS) {
          const [from, to] = [cornerAt(a, leave), cornerAt(b, arrive)];
          const length = apart(from, to);
          if (length > longest || length >= least) continue;
          if (room.keep.some((keep) => meets(from, to, keep, -8))) continue;
          if (all.some((spot) => meets(from, to, spot, spot === a || spot === b ? -1 : 4))) continue;
          const total = length + 160 * lines.reduce((sum, [c, d]) => sum + Number(cross(from, to, c, d)), 0);
          if (total >= least) continue;
          least = total;
          best = { from: a, to: b, corners: [leave, arrive] };
        }
      }
    }
  }
  return best;
}

/** A way round the side of the words, between what is above them and what is below. */
export function planDetour<T extends Spot>(own: T[], others: T[], room: Room, lines: [Point, Point][]) {
  const words = room.keep[room.keep.length - 1];
  let best: { from: T; to: T; bends: Point[] } | null = null;
  let least = Infinity;
  const all = [...own, ...others];
  for (const side of [-1, 1]) {
    // Down the middle of the gap between the words and the ring.
    const rows = [words.y - words.h * 0.34, words.y + words.h * 0.34];
    const bends = rows.map((y) => ({ x: side * (words.w / 2 + Math.sqrt(Math.max(0, room.radius ** 2 - y * y))) / 2, y }));
    for (const a of own) {
      for (const b of others) {
        if ((a.y < words.y) === (b.y < words.y)) continue;
        const way = a.y < b.y ? bends : [bends[1], bends[0]];
        const runs: [Point, Point][] = [[corner(a, way[0]), way[0]], [way[0], way[1]], [way[1], corner(b, way[1])]];
        const total = runs.reduce((sum, [p, q]) => sum + apart(p, q) + 300 * lines.reduce((n, [c, d]) => n + Number(cross(p, q, c, d)), 0), 0);
        if (total >= least) continue;
        if (runs.some(([p, q]) => room.keep.some((keep) => meets(p, q, keep, -10)))) continue;
        if (runs.some(([p, q]) => all.some((spot) => spot.w > 0 && meets(p, q, spot, spot === a || spot === b ? -1 : 3)))) continue;
        least = total;
        best = { from: a, to: b, bends: way };
      }
    }
  }
  return best;
}

/** The corner of a box a line would leave it by, on its way to a point. */
export function corner(box: Box, to: Point): Point {
  return { x: box.x + (to.x < box.x ? -box.w : box.w) / 2, y: box.y + (to.y < box.y ? -box.h : box.h) / 2 };
}
