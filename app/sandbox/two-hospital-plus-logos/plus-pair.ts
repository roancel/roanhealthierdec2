import { roundedOutline } from "./rounded-outline";

export const defaultPlus = {
  thicknessPercent: 32,
  roundingPercent: 33,
  top: true,
  right: true,
  bottom: true,
  left: true,
};

export const defaults = {
  previewSizePx: 64,
  spacingPercent: 5,
  leftPlus: { ...defaultPlus, left: false },
  rightPlus: defaultPlus,
};

function silhouette(plus: typeof defaultPlus) {
  // Each mark occupies 100 design units. An absent arm ends at the center square.
  const half = plus.thicknessPercent / 2;
  const left = plus.left ? -50 : -half;
  const right = plus.right ? 50 : half;
  const top = plus.top ? -50 : -half;
  const bottom = plus.bottom ? 50 : half;
  const outline: [number, number][] = [[-half, -half]];
  if (plus.top) outline.push([-half, top], [half, top]);
  outline.push([half, -half]);
  if (plus.right) outline.push([right, -half], [right, half]);
  outline.push([half, half]);
  if (plus.bottom) outline.push([half, bottom], [-half, bottom]);
  outline.push([-half, half]);
  if (plus.left) outline.push([left, half], [left, -half]);
  const path = roundedOutline(outline, plus.roundingPercent);
  return { left, right, top, bottom, path };
}

export function plusPair(settings: typeof defaults) {
  const left = silhouette(settings.leftPlus);
  const right = silhouette(settings.rightPlus);
  // Space the actual silhouettes and keep their horizontal arms on the same axis.
  const rightX = left.right + settings.spacingPercent - right.left;
  const top = Math.min(left.top, right.top);
  const width = rightX + right.right - left.left;
  const height = Math.max(left.bottom, right.bottom) - top;
  return { left, right, rightX, width, height, top };
}
