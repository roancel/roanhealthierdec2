export const channels = (hex: string) => {
  const digits = hex.replace("#", "");
  const full = digits.length < 6 ? Array.from(digits.slice(0, 3), (d) => d + d).join("") : digits;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255 || 0);
};

/** A color for each orb, from one to the other, next to each other ones as far apart as may be. */
export function orbTints(from: string, to: string, count: number): number[][] {
  const [a, b] = [channels(from), channels(to)];
  return Array.from({ length: count }, (_, i) => {
    const t = count < 2 ? 0 : ((i * 2) % count + (count % 2 === 0 && i * 2 >= count ? 1 : 0)) / (count - 1);
    return a.map((v, c) => v + (b[c] - v) * t);
  });
}
