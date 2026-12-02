import type { Spot } from "./live-numbers";
import { LIVE, checkTime } from "./timeline";

/** The longest time that can be stored with a pixel, in seconds. */
export const LONGEST = 32;

/** How each trial turns out: it fits, it fits, it does not, it is yet to be confirmed. */
const OUTCOMES = ["check", "check", "cross", "dash"] as const;
const BOX = 13;

/**
 * Prints a laid-out element into a canvas, leaving out the numbers that change, which are reported instead. A
 * second canvas says when each stroke of a trial's mark is made: a time in red and green. Blue marks what is
 * always there.
 */
export function printSheet(sheet: HTMLElement, density: number) {
  const origin = sheet.getBoundingClientRect();
  const surface = (scale: number) => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(origin.width * scale);
    canvas.height = Math.round(origin.height * scale);
    return { canvas, ctx: canvas.getContext("2d")! };
  };
  const { canvas, ctx } = surface(density);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(density, 0, 0, density, -origin.left * density, -origin.top * density);

  const ORDER = 2;
  const { canvas: order, ctx: when } = surface(ORDER);
  when.fillStyle = "#00f";
  when.fillRect(0, 0, order.width, order.height);
  /** Whole pixels only: a blended edge would be a time of its own. */
  const stamp = (left: number, top: number, right: number, bottom: number, time: number | null) => {
    const step = Math.round((Math.min(LONGEST, time ?? 0) / LONGEST) * 65535);
    when.fillStyle = `rgb(${step >> 8} ${step & 255} ${time === null ? 255 : 0})`;
    const at = (v: number, from: number) => Math.round((v - from) * ORDER);
    const [x, y] = [at(left, origin.left), at(top, origin.top)];
    when.fillRect(x, y, at(right, origin.left) - x, at(bottom, origin.top) - y);
  };

  for (const element of sheet.querySelectorAll<HTMLElement>("header")) {
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const weight = parseFloat(style.borderBottomWidth);
    ctx.fillStyle = style.borderBottomColor;
    ctx.fillRect(box.left, box.bottom - weight, box.width, weight);
  }

  const spots: Spot[] = [];
  ctx.textBaseline = "alphabetic";
  const range = document.createRange();
  for (const section of sheet.querySelectorAll("section")) {
    const area = section.getAttribute("aria-labelledby")!.replace("-title", "");
    const nodes: Text[] = [];
    const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);
    for (const node of nodes) {
      const parent = node.parentElement!;
      const style = getComputedStyle(parent);
      const drawn = parent instanceof SVGElement;
      ctx.fillStyle = drawn ? style.fill : style.color;
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ctx.measureText("H");
      const live = LIVE.findIndex((entry) => entry.area === area && node.data.includes(entry.find) && !spots.some(({ index }) => LIVE[index] === entry));
      const from = live < 0 ? -1 : node.data.indexOf(LIVE[live].find);
      const until = live < 0 ? -1 : from + LIVE[live].find.length;
      const boxes: DOMRect[] = [];
      const line = drawn ? parseFloat(style.fontSize) * 1.2 : parseFloat(style.lineHeight);
      // One character at a time, where the browser put it, keeps its kerning, tracking and line breaks.
      for (let i = 0; i < node.length; i++) {
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const box = range.getBoundingClientRect();
        if (!box.width) continue;
        const middle = box.top + box.height / 2;
        const letter = style.textTransform === "uppercase" ? node.data[i].toUpperCase() : node.data[i];
        if (i >= from && i < until) {
          boxes.push(box);
          continue;
        }
        ctx.fillText(letter, box.left, middle - (ascent + descent) / 2 + ascent);
      }
      if (!boxes.length) continue;
      const middle = boxes[0].top + boxes[0].height / 2;
      spots.push({
        index: live,
        left: boxes[0].left - origin.left,
        top: middle - line / 2 - origin.top,
        width: boxes[boxes.length - 1].right - boxes[0].left,
        height: line,
        letters: boxes.map((box) => box.left - origin.left),
        baseline: middle - (ascent + descent) / 2 + ascent - origin.top,
        font: ctx.font,
        color: style.color,
      });
    }
    if (area !== "trials") continue;
    section.querySelectorAll("dt").forEach((dt, i) => {
      const box = dt.getBoundingClientRect();
      const [x, y] = [box.left + 1, box.top + 25];
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgb(0 0 0 / 40%)";
      ctx.strokeRect(x, y, BOX, BOX);
      ctx.strokeStyle = "#111";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const marks: Record<(typeof OUTCOMES)[number], [number, number][][]> = {
        check: [[[0.2, 0.52], [0.42, 0.74], [0.8, 0.26]]],
        cross: [[[0.25, 0.25], [0.75, 0.75]], [[0.75, 0.25], [0.25, 0.75]]],
        dash: [[[0.25, 0.5], [0.75, 0.5]]],
      };
      for (const stroke of marks[OUTCOMES[i] ?? "dash"]) {
        stroke.forEach(([u, v], n) => (n ? ctx.lineTo(x + u * BOX, y + v * BOX) : ctx.moveTo(x + u * BOX, y + v * BOX)));
      }
      ctx.stroke();
      // Swept from left to right, as a hand would make it.
      const strips = 10;
      for (let n = 0; n < strips; n++) {
        const left = x + 2 + (n / strips) * (BOX - 4);
        stamp(left, y + 2, left + (BOX - 4) / strips + 0.5, y + BOX - 2, checkTime(i) + (n / strips) * 0.3);
      }
    });
  }

  // The chart is drawn live, so only its whereabouts are needed: on the plane, from its middle, y up.
  const line = sheet.querySelector<SVGPolylineElement>("polyline")!;
  const matrix = line.getScreenCTM()!;
  const points = Array.from(line.points, ({ x, y }) => {
    const at = new DOMPoint(x, y).matrixTransform(matrix);
    return { x: at.x - origin.left - origin.width / 2, y: origin.height / 2 - (at.y - origin.top) };
  });
  return { canvas, order, points, spots, width: origin.width, height: origin.height };
}
