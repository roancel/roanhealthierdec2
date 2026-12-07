import type { ReactNode } from "react";

/**
 * The headlines as kerned in Figma: runs of text, each with its letter spacing in percent of the type size, and blue where marked.
 * "\n" is a line break as set there.
 */
export type Run = [text: string, tracking: number, mark?: true | "dim"];

/**
 * Every letter its own span, so each can carry its own spacing and be typed in on its own.
 * A browser drops the font's pair kerning wherever one span meets another, so once the font is in, kern() measures each pair as the font sets it and adds that back.
 */
export function Kerned({ runs }: { runs: Run[] }) {
  const letters = runs.flatMap(([text, tracking, mark]) => [...text].map((c) => ({ c, tracking, blue: mark === true, dim: mark === "dim" })));
  const out: ReactNode[] = [];
  letters.forEach(({ c, tracking, blue, dim }, i) => {
    if (c === "\n") out.push(<br key={i} />);
    else
      out.push(
        <span key={i} data-ch="" data-t={tracking} data-blue={blue || undefined} data-dim={dim || undefined} style={{ letterSpacing: `${tracking / 100}em` }}>
          {c}
        </span>,
      );
  });
  return <span data-kerned="">{out}</span>;
}

let measure: CanvasRenderingContext2D | null = null;
let looks: CanvasRenderingContext2D | null = null;
const joined = new Map<string, boolean>();

/** Whether the font joins two letters into one glyph: drawn with ligatures, and with them off (any letter spacing turns them off), do they differ? */
function ligates(font: string, pair: string) {
  const key = `${font}|${pair}`;
  if (joined.has(key)) return joined.get(key)!;
  looks ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  const g = looks;
  [g.canvas.width, g.canvas.height] = [240, 120];
  const draw = (spacing: string) => {
    g.clearRect(0, 0, 240, 120);
    g.font = font.replace(/\d+(\.\d+)?px/, "80px");
    g.letterSpacing = spacing;
    g.fillText(pair, 8, 90);
    return g.getImageData(0, 0, 240, 120).data;
  };
  const [a, b] = [draw("0px"), draw("0.001px")];
  let differ = 0;
  for (let i = 3; i < a.length; i += 4) differ += Math.abs(a[i] - b[i]);
  const result = differ > 4000;
  joined.set(key, result);
  return result;
}

/**
 * Puts the font's own kerning back between each pair of letters, on top of the spacing set in Figma; and keeps the font's ligatures (rt, fi, tt in Roobert),
 * each pair it joins set in one span so it is drawn as the one glyph. Call once the font has loaded.
 */
export function kern(root: HTMLElement) {
  measure ??= document.createElement("canvas").getContext("2d")!;
  const g = measure;
  for (const block of root.querySelectorAll<HTMLElement>("[data-kerned]")) {
    const style = getComputedStyle(block);
    const font = `${style.fontStyle} ${style.fontWeight} 1000px ${style.fontFamily}`;
    // Any tightening the block's style asks for (--track, in percent of the size), on top of the spacing as set.
    const extra = (parseFloat(style.getPropertyValue("--track")) || 0) / 100;
    g.font = font;
    g.fontKerning = "normal";
    const width = (text: string) => g.measureText(text).width;
    const letter = (node: ChildNode | null | undefined): node is HTMLElement => !!node && (node as HTMLElement).dataset !== undefined && "ch" in (node as HTMLElement).dataset;
    // Ligatures first: the pair in one span, spaced as its second letter was.
    for (const node of [...block.childNodes]) {
      const next = node.nextSibling;
      if (!letter(node) || !letter(next) || node.dataset.lig || next.dataset.lig) continue;
      if (!ligates(font, node.textContent! + next.textContent!)) continue;
      node.textContent += next.textContent!;
      node.dataset.t = next.dataset.t;
      node.dataset.lig = "true";
      next.remove();
    }
    // Pairs only across letters on the same line as set: a break starts again.
    const nodes = [...block.childNodes] as HTMLElement[];
    nodes.forEach((node, i) => {
      if (!node.dataset || !("ch" in node.dataset)) return;
      const next = nodes[i + 1];
      const tracking = Number(node.dataset.t) / 100 + extra;
      let pair = 0;
      if (next?.dataset && "ch" in next.dataset) {
        const [a, b] = [node.textContent!, next.textContent!];
        pair = (width(a + b) - width(a) - width(b)) / 1000;
      }
      // A ligature's spacing goes after it as a margin: any letter spacing inside the span would break the glyph back into two.
      if (node.dataset.lig) {
        node.style.letterSpacing = "0";
        node.style.marginRight = `${(tracking + pair).toFixed(4)}em`;
      } else node.style.letterSpacing = `${(tracking + pair).toFixed(4)}em`;
    });
  }
}

/** Shows the first share t of the letters, as if typed; or with data-by="word", word by word at the same pace. */
export function typeTo(root: HTMLElement, t: number) {
  const letters = root.querySelectorAll<HTMLElement>("[data-ch]");
  let n = Math.round(Math.max(0, Math.min(1, t)) * letters.length);
  // Word by word: a word shows whole as soon as its first letter is due.
  if (root.dataset.by === "word") while (n > 0 && n < letters.length && letters[n - 1].textContent !== " " && letters[n].textContent !== " ") n++;
  if (root.dataset.typed === String(n)) return;
  const was = Number(root.dataset.typed ?? letters.length);
  root.dataset.typed = String(n);
  const [lo, hi] = [Math.min(was, n), Math.max(was, n)];
  for (let k = Math.max(0, lo - 1); k < Math.min(letters.length, hi + 1); k++) {
    letters[k].toggleAttribute("data-off", k >= n);
  }
  root.toggleAttribute("data-typing", n > 0 && n < letters.length);
}
