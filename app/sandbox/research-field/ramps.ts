/** From clear glass in to the very edge: blue, black, red and orange, each bleeding into the next. */
const STOPS: [at: number, color: string][] = [
  [0, "#ffffff"], [0.1, "#fdffff"], [0.2, "#e3f8fc"], [0.3, "#a4e2f6"], [0.38, "#3fa9ee"], [0.46, "#0b5fe0"], [0.52, "#06288c"],
  [0.57, "#03081f"], [0.6, "#000000"], [0.64, "#0b0000"], [0.69, "#7a0a02"], [0.75, "#e02a08"], [0.83, "#ff5f12"], [0.91, "#ff9a26"], [0.97, "#ffc062"], [1, "#ffd08a"],
];

/** For the labels, and the light thrown: one of the gradient's colors to each icon. */
export const ACCENTS = ["#f58a1f", "#0b5fe0", "#e2330c", "#0a0a0a"];

export function printRamp() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 4;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
  for (const [at, color] of STOPS) gradient.addColorStop(at, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}
