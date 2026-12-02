import { SHIFT } from "./fade";
import { printField } from "./print-field";
import { SHEET } from "./sheet-size";

const DENSITY = 2;
/** How finely a sheet is known to what reads it. */
const CELL = 8;
const BODY = "Resistance is rarely one thing. In four of ten tumours, two or more mechanisms were found side by side. Circulating DNA cleared by week six in those who went on to respond the longest. Adding a medicine that blocks MET, while continuing the first, shrank tumours in 47 of 100 people. Switching to chemotherapy remains a standard next step, with or without immunotherapy. ";

export interface Sheet {
  canvas: HTMLCanvasElement;
  /** How much ink there is near a place, in the sheet's own pixels. */
  ink(x: number, y: number): number;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function print(kind: string, words: string) {
  const canvas = document.createElement("canvas");
  canvas.width = SHEET.width * DENSITY;
  canvas.height = SHEET.height * DENSITY;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(DENSITY, DENSITY);
  ctx.fillStyle = "#000";
  ctx.textBaseline = "alphabetic";
  const text = words.trim() || "Healthier";
  if (kind === "headline") {
    ctx.font = '500 118px "ABC Diatype"';
    ctx.letterSpacing = "-3.5px";
    const lines = wrap(ctx, text, SHEET.width - 80);
    const step = SHEET.height / Math.max(1, Math.round(SHEET.height / 126));
    for (let y = 0, i = 0; y < SHEET.height - 1; y += step, i++) ctx.fillText(lines[i % lines.length], 40, y + step * 0.76);
  }
  if (kind === "paragraphs") {
    ctx.font = '400 19px "ABC Diatype"';
    const columns = 5;
    const wide = SHEET.width / columns;
    const all = wrap(ctx, (text + " " + BODY).repeat(14), wide - 34);
    const step = SHEET.height / 50;
    for (let c = 0; c < columns; c++) for (let row = 0; row < 50; row++) if (row % 13 !== 12) ctx.fillText(all[(c * 50 + row) % all.length], c * wide + 17, (row + 0.75) * step);
  }
  if (kind === "numbers") {
    ctx.font = '500 24px "ABC Diatype Mono"';
    let state = 7;
    for (let y = 0; y < 35; y++) for (let x = 0; x < 20; x++) {
      state = (state * 16807) % 2147483647;
      ctx.fillStyle = state % 23 === 0 ? "#f00" : "#000";
      ctx.fillText(String((state % 9000) / 10 + 10).slice(0, 4).padEnd(4, "0"), x * 86 + 10, y * 36 + 26);
    }
  }
  if (kind === "big letters") {
    ctx.font = '700 600px "ABC Diatype"';
    ctx.letterSpacing = "-22px";
    const word = text.split(/\s+/);
    for (let row = 0; row < 2; row++) {
      let x = 10;
      for (let i = row; x < SHEET.width; i++) {
        const part = word[i % word.length] + " ";
        ctx.fillText(part, x, 520 + row * 630);
        x += ctx.measureText(part).width;
      }
    }
  }
  return canvas;
}

export function createSheets(plane: HTMLElement) {
  const made = new Map<string, Sheet>();
  return (kind: string, words: string): Sheet => {
    const key = kind === "charts" || kind === "plain" || kind === "numbers" ? kind : `${kind}:${words}`;
    const had = made.get(key);
    if (had) {
      // The most lately used are kept.
      made.delete(key);
      made.set(key, had);
      return had;
    }
    const canvas = kind === "charts" ? printField(plane, DENSITY) : print(kind, words);
    const [w, h] = [Math.round(SHEET.width / CELL), SHEET.height / CELL | 0];
    const small = document.createElement("canvas");
    small.width = w;
    small.height = h;
    const ctx = small.getContext("2d", { willReadFrequently: true })!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(canvas, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    const sheet: Sheet = {
      canvas,
      ink(x, y) {
        const [u, across] = [x / SHEET.width, Math.floor(x / SHEET.width)];
        const v = y / SHEET.height + across * SHIFT;
        const cx = Math.min(w - 1, Math.floor((u - across) * w));
        const cy = Math.min(h - 1, Math.floor((v - Math.floor(v)) * h));
        return 1 - data[(cy * w + cx) * 4 + 1] / 255;
      },
    };
    made.set(key, sheet);
    return sheet;
  };
}
