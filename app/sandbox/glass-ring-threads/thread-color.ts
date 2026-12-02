export type Rgb = [number, number, number];

export interface Stop {
  id: number;
  x: number;
  y: number;
}

/**
 * How much of each circle's color reaches each module: less the farther it is along the lines, so that
 * between two circles one turns gradually into the other.
 */
export function shareColors(modules: Stop[], links: [number, number][], sources: { circle: number; module: number; length: number }[]) {
  const place = new Map(modules.map((module) => [module.id, module]));
  const near = new Map<number, [number, number][]>(modules.map(({ id }) => [id, []]));
  for (const [a, b] of links) {
    const [from, to] = [place.get(a), place.get(b)];
    if (!from || !to) continue;
    const length = Math.hypot(from.x - to.x, from.y - to.y);
    near.get(a)!.push([b, length]);
    near.get(b)!.push([a, length]);
  }
  const shares = new Map<number, { circle: number; share: number }[]>(modules.map(({ id }) => [id, []]));
  for (const { circle, module, length } of sources) {
    const far = new Map<number, number>([[module, length]]);
    const todo = [module];
    while (todo.length) {
      const at = todo.shift()!;
      for (const [next, step] of near.get(at) ?? []) {
        const total = far.get(at)! + step;
        if (total >= (far.get(next) ?? Infinity)) continue;
        far.set(next, total);
        todo.push(next);
      }
    }
    for (const [id, distance] of far) shares.get(id)?.push({ circle, share: 1 / (distance + 30) ** 2 });
  }
  for (const list of shares.values()) {
    const sum = list.reduce((total, { share }) => total + share, 0);
    for (const each of list) each.share /= sum;
  }
  return shares;
}

export const css = ([r, g, b]: Rgb, pale = 0) =>
  `rgb(${[r, g, b].map((v) => Math.round((v + (1 - v) * pale) * 255)).join(" ")})`;
