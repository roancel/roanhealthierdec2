/**
 * Thinking traces: once an orb has landed and its dots have swelled in a wave, in to one point, a line comes out of it, from its ring to beyond
 * its edge and across, to a small black tag that says, very shortly, what it found. Gone as it sets off again.
 */

const SVG = "http://www.w3.org/2000/svg";
const INK = "#16181d";
const ACCENT = "#1f6fe5";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const el = <K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string | number> = {}) => {
  const node = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
};

/** When each part comes in, in seconds since it landed: the pulse, then the line, then the tag. */
export const TRACE = { pulse: 0.8, line: [0.65, 0.9], tag: [0.85, 1.05] } as const;

export function createTraceOverlay(svg: SVGSVGElement) {
  svg.replaceChildren();
  const g = svg.appendChild(el("g"));
  const start = g.appendChild(el("circle", { fill: ACCENT }));
  const line = g.appendChild(el("polyline", { fill: "none", stroke: INK, "stroke-width": 1, "stroke-linecap": "round", "stroke-linejoin": "round" }));
  const pill = g.appendChild(el("rect", { fill: INK }));
  const text = g.appendChild(el("text", { fill: "#fff", "font-family": '"ABC Diatype", Helvetica, Arial, sans-serif', "font-size": 12, "font-weight": 500, "letter-spacing": "-0.01em", "dominant-baseline": "central" }));
  let shownLabel = "";
  let textWidth = 0;

  /** cx, cy, r: the orb on the page; t: seconds since it landed; fade: how much of it is shown (it fades as the orb sets off); dir: which way the tag lies. */
  function update(o: { show: boolean; cx: number; cy: number; r: number; t: number; fade: number; dir: number; ring: number; label: string }) {
    const visible = o.show && o.fade > 0 && o.t > TRACE.line[0];
    svg.style.visibility = visible ? "" : "hidden";
    if (!visible) return;
    if (o.label !== shownLabel) {
      shownLabel = o.label;
      text.textContent = o.label;
      textWidth = text.getComputedTextLength();
    }
    const draw = smooth(TRACE.line[0], TRACE.line[1], o.t);
    const read = smooth(TRACE.tag[0], TRACE.tag[1], o.t);
    const ux = Math.cos(o.dir);
    const uy = Math.sin(o.dir);
    const side = ux < 0 ? -1 : 1;
    // From the ring, out past the edge, then level, across to the tag.
    const x0 = o.cx + ux * o.r * o.ring;
    const y0 = o.cy + uy * o.r * o.ring;
    const out = o.r * (1 - o.ring) + Math.max(18, o.r * 0.35);
    const x1 = x0 + ux * out;
    const y1 = y0 + uy * out;
    const across = 22;
    const total = out + across;
    const reach = draw * total;
    const pts = reach <= out ? `${x0},${y0} ${x0 + ux * reach},${y0 + uy * reach}` : `${x0},${y0} ${x1},${y1} ${x1 + side * (reach - out)},${y1}`;
    line.setAttribute("points", pts);
    line.setAttribute("opacity", String(o.fade));
    start.setAttribute("cx", String(x0));
    start.setAttribute("cy", String(y0));
    start.setAttribute("r", String(2.2 * Math.min(1, draw * 3)));
    start.setAttribute("opacity", String(o.fade));
    // The tag: padded evenly, its near end at the line's.
    const padX = 9;
    const h = 22;
    const w = textWidth + padX * 2;
    const tx = x1 + side * (across + 4);
    const left = side > 0 ? tx : tx - w;
    const rise = (1 - read) * 4;
    pill.setAttribute("x", String(left));
    pill.setAttribute("y", String(y1 - h / 2 + rise));
    pill.setAttribute("width", String(w));
    pill.setAttribute("height", String(h));
    pill.setAttribute("rx", String(h / 2));
    pill.setAttribute("opacity", String(read * o.fade));
    text.setAttribute("x", String(left + padX));
    text.setAttribute("y", String(y1 + rise));
    text.setAttribute("opacity", String(read * o.fade));
  }

  return { update };
}
