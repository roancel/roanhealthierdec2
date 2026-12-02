// figma-squircle's rectangle API only handles convex corners. Use its corner
// parameters directly to orient the same curve at every turn of the plus.
import { getPathParamsForCorner } from "figma-squircle/src/draw";

type Point = [x: number, y: number];

export function roundedOutline(vertices: Point[], roundedPercent: number) {
  // A disabled arm can leave the middle of a straight edge in the vertex list.
  const corners = vertices.filter(([x, y], i) => {
    const before = vertices[(i + vertices.length - 1) % vertices.length];
    const after = vertices[(i + 1) % vertices.length];
    return (before[0] - x) * (after[1] - y) !== (before[1] - y) * (after[0] - x);
  });
  if (!roundedPercent) return 'M' + corners.join(' L') + ' Z';

  const edges = corners.map(([x, y], i) => {
    const next = corners[(i + 1) % corners.length];
    const dx = next[0] - x;
    const dy = next[1] - y;
    const length = Math.hypot(dx, dy);
    return { x: dx / length, y: dy / length, length };
  });
  const budget = Math.min(...edges.map(edge => edge.length)) / 2;
  const { a, b, c, d, p, arcSectionLength, cornerRadius } = getPathParamsForCorner({
    cornerRadius: budget * roundedPercent / 100,
    cornerSmoothing: 0.6,
    preserveSmoothing: true,
    roundingAndSmoothingBudget: budget,
  });

  const segments = corners.map(([x, y], i) => {
    const incoming = edges[(i + edges.length - 1) % edges.length];
    const outgoing = edges[i];
    const offset = (along: number, around: number) =>
      `${along * incoming.x + around * outgoing.x} ${along * incoming.y + around * outgoing.y}`;
    const sweep = incoming.x * outgoing.y - incoming.y * outgoing.x > 0 ? 1 : 0;
    return [
      `${i === 0 ? "M" : "L"} ${x - p * incoming.x} ${y - p * incoming.y}`,
      `c ${offset(a, 0)} ${offset(a + b, 0)} ${offset(a + b + c, d)}`,
      `a ${cornerRadius} ${cornerRadius} 0 0 ${sweep} ${offset(arcSectionLength, arcSectionLength)}`,
      `c ${offset(d, c)} ${offset(d, b + c)} ${offset(d, a + b + c)}`,
    ].join(" ");
  });
  return segments.join(" ") + " Z";
}
