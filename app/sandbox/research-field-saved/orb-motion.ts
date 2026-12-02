export interface Orb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Where in its own weather it is: how it strays from its place in the round. */
  phase: number;
  share: number;
  radius: number;
  /** Come to a stop, for this many seconds; or still on its way, for this many. */
  resting: boolean;
  since: number;
  /** Nothing more to wait for here. */
  free: boolean;
  /** How many places it has been, and where on the page it is headed. */
  hops: number;
  goal: Point;
}

export interface Ground {
  width: number;
  height: number;
  /** Half the size of the clearing in the middle, which they roll around. */
  clear: { x: number; y: number };
}

type Point = { x: number; y: number };

/** Sizes, as shares of the largest. */
const SHARES = [1, 0.62, 0.82, 0.5, 0.92, 0.7, 0.56, 0.86, 0.66, 0.76];
export const MAX_ORBS = SHARES.length;

/** A place so far around the page's edges, 0 to 1, from its middle. */
function around(share: number, a: number, b: number): Point {
  let left = (((share % 1) + 1) % 1) * 4 * (a + b);
  for (const [x, y, dx, dy, side] of [[-a, -b, 1, 0, 2 * a], [a, -b, 0, 1, 2 * b], [a, b, -1, 0, 2 * a], [-a, b, 0, -1, 2 * b]]) {
    if (left <= side) return { x: x + dx * left, y: y + dy * left };
    left -= side;
  }
  return { x: -a, y: -b };
}

/** Anything between -1 and 1, the same every time for the same two numbers. */
const chance = (a: number, b: number) => {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
};

/**
 * Each orb has a stretch of its own in a round of the page, as long as any other's, and goes from one place in
 * it to the next. The round itself goes slowly one way and another.
 */
function place(i: number, count: number, hops: number, ground: Ground, time: number): Point {
  const round = 0.07 * Math.sin(time * 0.03) + time * 0.002;
  // To one side, then the other, so that it always has some way to go.
  const stray = ((hops % 2 ? 1 : -1) * (0.17 + 0.12 * Math.abs(chance(i, hops))) * (hops ? 1 : 0.3)) / count;
  const reach = 1 + 0.15 * chance(i + 7, hops);
  return around((i + 0.5) / count + round + stray, ground.width * 0.36 * reach, ground.height * 0.345 * reach);
}

/** Set down off the page, all around it, each nearest its own place. */
export function layOut(count: number, size: number, ground: Ground, outside: boolean, toSheet: (p: Point) => Point): Orb[] {
  return Array.from({ length: count }, (_, i) => {
    const share = SHARES[i % SHARES.length];
    const orb: Orb = { x: 0, y: 0, vx: 0, vy: 0, phase: i * 2.4, share, radius: size * share, resting: false, since: 0, free: false, hops: 0, goal: { x: 0, y: 0 } };
    const first = place(i, count, 0, ground, 0);
    orb.goal = first;
    const far = outside ? Math.min((ground.width / 2 + orb.radius * 2) / Math.max(1, Math.abs(first.x)), (ground.height / 2 + orb.radius * 2) / Math.max(1, Math.abs(first.y))) : 1;
    const at = toSheet({ x: first.x * far, y: first.y * far });
    return Object.assign(orb, { x: at.x + ground.width / 2, y: at.y + ground.height / 2 });
  });
}

/** Rolls them on: unhurried, around the clearing and one another. */
export function roll(orbs: Orb[], ground: Ground, time: number, dt: number, speed: number, ambient: number, linger: number, toSheet: (p: Point) => Point, fromSheet: (p: Point) => Point) {
  const [cx, cy] = [ground.width / 2, ground.height / 2];
  orbs.forEach((orb, i) => {
    orb.since += dt;
    if (orb.resting) {
      // Done here, and a moment more.
      if (orb.free && orb.since > linger) {
        orb.hops += 1;
        orb.goal = place(i, orbs.length, orb.hops, ground, time);
        Object.assign(orb, { resting: false, free: false, since: 0 });
      }
    }
    // At rest it is never quite still: it rocks a little about where it stopped.
    const rock = orb.resting ? ambient * Math.min(1, orb.since / 2) : 0;
    const to = toSheet(orb.goal);
    const [tx, ty] = [to.x + cx + rock * Math.sin(time * 0.9 + orb.phase) - orb.x, to.y + cy + rock * 0.7 * Math.sin(time * 0.67 + orb.phase * 1.9) - orb.y];
    const away = Math.hypot(tx, ty) || 1;
    // Easily away, and slower and slower as it comes in.
    const off = Math.min(1, 0.15 + orb.since / 1.6);
    const pace = orb.resting ? away * 0.9 : Math.min(away * 0.65, speed * 2 * off + Math.max(0, away - 400) * 0.6);
    let [ax, ay] = [(tx / away) * pace, (ty / away) * pace];
    const crawl = Math.hypot(orb.vx, orb.vy);
    // There, or as near as the others let it.
    if (!orb.resting && ((away < 12 && crawl < 10) || (orb.since > 9 && crawl < 6))) {
      if (away >= 12) orb.goal = fromSheet({ x: orb.x - cx, y: orb.y - cy });
      Object.assign(orb, { resting: true, since: 0, free: false });
    }
    const push = Math.max(speed, 20) * (orb.resting ? 0.9 : 1.8);
    const [dx, dy] = [(orb.x - cx) / (ground.clear.x + orb.radius), (orb.y - cy) / (ground.clear.y + orb.radius)];
    const near = Math.hypot(dx, dy);
    if (near < 1.2) {
      const force = (push * 1.6 * (1.2 - near)) / 0.2;
      ax += (dx / (near || 1)) * force;
      ay += (dy / (near || 1)) * force;
    }
    for (const other of orbs) {
      if (other === orb) continue;
      const gap = Math.hypot(orb.x - other.x, orb.y - other.y) || 1;
      const reach = (orb.radius + other.radius) * 1.15 + 20;
      if (gap >= reach) continue;
      const force = push * 2.6 * (1 - gap / reach);
      ax += ((orb.x - other.x) / gap) * force;
      ay += ((orb.y - other.y) / gap) * force;
    }
    const settle = 1 - Math.exp(-dt * (5 / (0.6 + 0.6 * orb.share)));
    orb.vx += (ax - orb.vx) * settle;
    orb.vy += (ay - orb.vy) * settle;
  });
  for (const orb of orbs) {
    orb.x += orb.vx * dt;
    orb.y += orb.vy * dt;
  }
}
