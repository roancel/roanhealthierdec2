import { SHEET } from "./sheet-size";

/** Prints the sheet into a canvas, on nothing, so the glass has something to bend. */
export function printField(plane: HTMLElement, density: number) {
  // A copy at its own size, whatever the page's scale and wherever the entrance has got to.
  const copy = plane.cloneNode(true) as HTMLElement;
  Object.assign(copy.style, { position: "absolute", left: "0", top: "0", zoom: "1", opacity: "0", transform: "none" });
  // Printed as data: ink in black, whatever is marked in red, on white.
  for (const [name, value] of [["--text", "#000"], ["--diagram", "#000"], ["--accent", "#f00"], ["--second", "#000"], ["--paper", "#fff"]]) copy.style.setProperty(name, value);
  plane.closest("main")!.append(copy);
  const origin = copy.getBoundingClientRect();
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(SHEET.width * density);
  canvas.height = Math.round(SHEET.height * density);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const home = () => ctx.setTransform(density, 0, 0, density, -origin.left * density, -origin.top * density);
  home();

  /** How much a piece has been scaled up or down by the field composer (its placed wrapper says). */
  const scaleOf = (element: Element) => Number(element.closest("[data-scale]")?.getAttribute("data-scale") ?? 1) || 1;

  for (const element of copy.querySelectorAll<HTMLElement>("header, tr")) {
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const k = scaleOf(element);
    const [top, bottom] = [(parseFloat(style.borderTopWidth) || 0) * k, (parseFloat(style.borderBottomWidth) || 0) * k];
    ctx.fillStyle = style.borderTopColor;
    if (top) ctx.fillRect(box.left, box.top, box.width, top);
    ctx.fillStyle = style.borderBottomColor;
    if (bottom) ctx.fillRect(box.left, box.bottom - bottom, box.width, bottom);
  }

  for (const svg of copy.querySelectorAll("svg")) {
    const box = svg.getBoundingClientRect();
    // Its drawing's units to the page: one to one, unless the piece is scaled (or the drawing is drawn smaller or larger than its view).
    const view = svg.viewBox.baseVal;
    const [sx, sy] = view && view.width && view.height ? [box.width / view.width, box.height / view.height] : [scaleOf(svg), scaleOf(svg)];
    const [vx, vy] = view && view.width ? [view.x, view.y] : [0, 0];
    ctx.setTransform(density * sx, 0, 0, density * sy, (box.left - origin.left - vx * sx) * density, (box.top - origin.top - vy * sy) * density);
    for (const shape of svg.querySelectorAll<SVGElement>("path, polyline, circle, rect")) {
      const num = (name: string) => Number(shape.getAttribute(name) ?? 0);
      const path = shape.tagName === "path" ? new Path2D(shape.getAttribute("d")!) : new Path2D();
      if (shape.tagName === "polyline") shape.getAttribute("points")!.split(" ").forEach((pair, i) => {
        const [x, y] = pair.split(",").map(Number);
        if (i) path.lineTo(x, y);
        else path.moveTo(x, y);
      });
      if (shape.tagName === "circle") path.arc(num("cx"), num("cy"), num("r"), 0, Math.PI * 2);
      if (shape.tagName === "rect") path.rect(num("x"), num("y"), num("width"), num("height"));
      const style = getComputedStyle(shape);
      if (style.fill !== "none") {
        ctx.fillStyle = style.fill;
        ctx.fill(path);
      }
      if (style.stroke === "none") continue;
      ctx.strokeStyle = style.stroke;
      ctx.lineWidth = parseFloat(style.strokeWidth);
      ctx.setLineDash(style.strokeDasharray === "none" ? [] : style.strokeDasharray.split(/[ ,]+/).map(parseFloat));
      ctx.stroke(path);
    }
  }
  home();
  ctx.setLineDash([]);
  ctx.textBaseline = "alphabetic";

  const range = document.createRange();
  const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const parent = node.parentElement!;
    const style = getComputedStyle(parent);
    ctx.fillStyle = parent instanceof SVGElement ? style.fill : style.color;
    ctx.font = `${style.fontWeight} ${parseFloat(style.fontSize) * scaleOf(parent)}px ${style.fontFamily}`;
    const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ctx.measureText("H");
    // One character at a time, where the browser put it, keeps its kerning, tracking and line breaks.
    for (let i = 0; i < node.length; i++) {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const box = range.getBoundingClientRect();
      if (!box.width) continue;
      const letter = style.textTransform === "uppercase" ? node.data[i].toUpperCase() : node.data[i];
      ctx.fillText(letter, box.left, box.top + box.height / 2 + (ascent - descent) / 2);
    }
  }
  copy.remove();
  return canvas;
}
