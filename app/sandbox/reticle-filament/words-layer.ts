/**
 * The headline and the prompt under it, as the orbs see them: drawn into a canvas at the size and place they are on the page,
 * for the glass to bend as it does the research; and a hole cut in the real ones wherever an orb is, so only the bent words show there.
 */
type Spot = { x: number; y: number; radius: number };

export function createWords(stage: HTMLElement) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  let signature = "";
  let checked = -Infinity;
  let masked: HTMLElement | null = null;

  const intro = () => stage.querySelector<HTMLElement>("[data-bend-words]");

  /** Each word of a text node, drawn where the page has it, in its own font and color. */
  function drawText(node: Text, from: DOMRect) {
    const parent = node.parentElement;
    if (!parent) return;
    const style = getComputedStyle(parent);
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} / ${style.lineHeight} ${style.fontFamily}`;
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
    ctx.fillStyle = style.color;
    ctx.textBaseline = "alphabetic";
    const ascent = ctx.measureText("Hg").fontBoundingBoxAscent;
    const range = document.createRange();
    for (const word of node.data.matchAll(/\S+/g)) {
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      const box = range.getClientRects()[0];
      if (box) ctx.fillText(word[0], box.left - from.left, box.top - from.top + ascent);
    }
  }

  /** A box in its own background and roundness. */
  function drawBox(el: Element, from: DOMRect) {
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    if (!box.width || style.backgroundColor === "rgba(0, 0, 0, 0)") return;
    ctx.fillStyle = style.backgroundColor;
    ctx.beginPath();
    ctx.roundRect(box.left - from.left, box.top - from.top, box.width, box.height, Math.min(parseFloat(style.borderTopLeftRadius) || 0, box.height / 2));
    ctx.fill();
  }

  /** An inline icon's strokes, in its color. */
  function drawIcon(svg: SVGSVGElement, from: DOMRect) {
    const box = svg.getBoundingClientRect();
    const view = svg.viewBox.baseVal;
    if (!box.width || !view?.width) return;
    ctx.save();
    ctx.translate(box.left - from.left, box.top - from.top);
    ctx.scale(box.width / view.width, box.height / view.height);
    for (const path of svg.querySelectorAll("path")) {
      const style = getComputedStyle(path);
      ctx.strokeStyle = style.stroke === "currentcolor" || style.stroke === "none" ? getComputedStyle(svg).color : style.stroke;
      ctx.lineWidth = parseFloat(path.getAttribute("stroke-width") ?? style.strokeWidth) || 1;
      ctx.lineCap = (path.getAttribute("stroke-linecap") as CanvasLineCap) ?? "butt";
      ctx.lineJoin = (path.getAttribute("stroke-linejoin") as CanvasLineJoin) ?? "miter";
      ctx.stroke(new Path2D(path.getAttribute("d") ?? ""));
    }
    ctx.restore();
  }

  /** Drawn again only when something about them has changed (their place, the page's size, their colors). Returns whether it was. */
  function refresh(now: number) {
    if (now - checked < 400) return false;
    checked = now;
    const el = intro();
    const from = stage.getBoundingClientRect();
    if (!el) {
      if (signature) {
        signature = "";
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return true;
      }
      return false;
    }
    const box = el.getBoundingClientRect();
    const heading = el.querySelector("h1");
    const next = [from.width, from.height, box.left - from.left, box.top - from.top, box.width, box.height, heading ? getComputedStyle(heading).color : "", stage.dataset.light ?? "-", document.fonts.status, devicePixelRatio].join("|");
    if (next === signature) return false;
    signature = next;
    const scale = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(from.width * scale));
    canvas.height = Math.max(1, Math.round(from.height * scale));
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, from.width, from.height);
    for (const boxed of el.querySelectorAll("[data-bend-box]")) drawBox(boxed, from);
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.parentElement?.closest("svg")) continue;
      drawText(node as Text, from);
    }
    for (const svg of el.querySelectorAll("svg")) drawIcon(svg, from);
    return true;
  }

  /** The real words with a hole wherever an orb is over them (the bent copy shows there); none, with nothing over them or the copy off. */
  function hole(spots: Spot[], on: boolean) {
    const el = intro();
    if (masked && masked !== el) clear(masked);
    if (!el || !on || !spots.length) {
      if (el) clear(el);
      return;
    }
    const box = el.getBoundingClientRect();
    const from = stage.getBoundingClientRect();
    const near = spots.filter((s) => {
      const x = from.left + s.x, y = from.top + s.y;
      return x + s.radius > box.left && x - s.radius < box.right && y + s.radius > box.top && y - s.radius < box.bottom;
    });
    if (!near.length) {
      clear(el);
      return;
    }
    const masks = near.map((s) => `radial-gradient(circle at ${from.left + s.x - box.left}px ${from.top + s.y - box.top}px, transparent ${Math.max(0, s.radius - 0.5)}px, #000 ${s.radius + 0.5}px)`).join(", ");
    el.style.maskImage = el.style.webkitMaskImage = masks;
    el.style.maskComposite = "intersect";
    el.style.setProperty("-webkit-mask-composite", "source-in");
    masked = el;
  }

  function clear(el: HTMLElement) {
    el.style.maskImage = el.style.webkitMaskImage = "";
    el.style.maskComposite = "";
    el.style.removeProperty("-webkit-mask-composite");
    if (masked === el) masked = null;
  }

  return {
    canvas,
    refresh,
    hole,
    /** Whether there is anything drawn to bend. */
    get ready() {
      return signature !== "";
    },
    destroy() {
      if (masked) clear(masked);
    },
  };
}
