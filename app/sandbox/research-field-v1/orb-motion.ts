export interface Orb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Where in its own weather it is: how it strays from its place in the round. */
  phase: number;
  share: number;
  radius: number;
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

/**
 * Each orb has a place of its own in a round of the page, evenly apart from the next. The round goes slowly
 * one way and another, and an orb strays from its place, but never so far as to reach its neighbor's.
 */
function home(i: number, count: number, orb: Orb, ground: Ground, time: number): Point {
  const round = 0.07 * Math.sin(time * 0.045) + time * 0.0035;
  const stray = (0.24 * Math.sin(time * 0.17 + orb.phase)) / count;
  const reach = 1 + 0.15 * Math.sin(time * 0.23 + orb.phase * 1.9);
  return around((i + 0.5) / count + round + stray, ground.width * 0.36 * reach, ground.height * 0.345 * reach);
}

/** Set down off the page, all around it, each nearest its own place. */
export function layOut(count: number, size: number, ground: Ground, outside: boolean, toSheet: (p: Point) => Point): Orb[] {
  return Array.from({ length: count }, (_, i) => {
    const share = SHARES[i % SHARES.length];
    const orb: Orb = { x: 0, y: 0, vx: 0, vy: 0, phase: i * 2.4, share, radius: size * share };
    const place = home(i, count, orb, ground, 0);
    const far = outside ? Math.min((ground.width / 2 + orb.radius * 2) / Math.max(1, Math.abs(place.x)), (ground.height / 2 + orb.radius * 2) / Math.max(1, Math.abs(place.y))) : 1;
    const at = toSheet({ x: place.x * far, y: place.y * far });
    return Object.assign(orb, { x: at.x + ground.width / 2, y: at.y + ground.height / 2 });
  });
}

/** Rolls them on: unhurried, around the clearing and one another. */
export function roll(orbs: Orb[], ground: Ground, time: number, dt: number, speed: number, toSheet: (p: Point) => Point) {
  const [cx, cy] = [ground.width / 2, ground.height / 2];
  orbs.forEach((orb, i) => {
    const place = toSheet(home(i, orbs.length, orb, ground, time));
    const [tx, ty] = [place.x + cx - orb.x, place.y + cy - orb.y];
    const away = Math.hypot(tx, ty) || 1;
    // The further from its place, the more it hurries back.
    const pace = Math.min(away * 0.7, speed + away * 0.32);
    let [ax, ay] = [(tx / away) * pace, (ty / away) * pace];
    const push = Math.max(speed, 20) * 1.8;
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
    const settle = 1 - Math.exp(-dt * (1.5 / (0.5 + orb.share)));
    orb.vx += (ax - orb.vx) * settle;
    orb.vy += (ay - orb.vy) * settle;
  });
  for (const orb of orbs) {
    orb.x += orb.vx * dt;
    orb.y += orb.vy * dt;
  }
}
