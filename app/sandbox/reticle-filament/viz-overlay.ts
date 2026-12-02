/**
 * Hero viz, on the page around the hero orb: a ring of thin radial dashes,
 * and black callout boxes on leader lines pointing into the orb. Each time the orb lands on a
 * spot, the dashes pulse in a wave round the ring and two callouts draw out with an insight;
 * they go again before it spins on.
 */

const SVG = "http://www.w3.org/2000/svg";
const DASHES = 60;
/** What each landing finds: two insights a time, in turn. */
const INSIGHTS = [
  ["3 trials found", "2 match your ESR1"],
  ["12 new papers", "1 guideline changed"],
  ["PIK3CA · 1 trial", "Ask at your next visit"],
  ["48,210 papers read", "1 strong match"],
];
/** Where each callout sits round the orb (degrees, clockwise from the top), and where its line enters the orb. */
const CALLOUTS = [
  { angle: 305, reach: 1.55, into: 0.32, side: -1 },
  { angle: 155, reach: 1.45, into: 0.5, side: 1 },
];

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const dir = (deg: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: Math.sin(a), y: -Math.cos(a) };
};
const el = <K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string | number> = {}) => {
  const node = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
};

export function createVizOverlay(svg: SVGSVGElement) {
  svg.replaceChildren();
  const dashes = Array.from({ length: DASHES }, () => svg.appendChild(el("line", { stroke: "#111", "stroke-width": 1, "stroke-linecap": "butt" })));
  const callouts = CALLOUTS.map(() => {
    const g = svg.appendChild(el("g"));
    const line = g.appendChild(el("line", { stroke: "#111", "stroke-width": 1 }));
    const box = g.appendChild(el("rect", { fill: "#0b0b0b" }));
    const text = g.appendChild(el("text", { fill: "#fff", "font-family": '"ABC Diatype Mono", ui-monospace, monospace', "letter-spacing": "0.02em", "dominant-baseline": "middle" }));
    return { g, line, box, text };
  });

  /**
   * cx, cy, r: the orb on the page. hold: seconds since it landed (negative while spinning);
   * holdFor: how long it stays; landing: which landing this is.
   */
  function update(o: { show: boolean; cx: number; cy: number; r: number; hold: number; holdFor: number; landing: number; width: number; height: number }) {
    svg.style.visibility = o.show ? "" : "hidden";
    if (!o.show) return;
    const { cx, cy, r, hold, holdFor } = o;
    // Gone again a little before it spins on.
    const out = hold < 0 ? 0 : 1 - smooth(holdFor - 0.45, holdFor - 0.05, hold);
    // The ring: the pulse sweeps round once, from the top, as it lands.
    const sweep = hold < 0 ? -1 : hold / 0.9;
    dashes.forEach((line, i) => {
      const u = i / DASHES;
      const d = dir(u * 360);
      const bump = sweep < 0 ? 0 : Math.exp(-(((sweep - u) / 0.07) ** 2));
      const inner = r * 1.16;
      const len = r * 0.14 * (1 + 0.85 * bump);
      line.setAttribute("x1", String(cx + d.x * inner));
      line.setAttribute("y1", String(cy + d.y * inner));
      line.setAttribute("x2", String(cx + d.x * (inner + len)));
      line.setAttribute("y2", String(cy + d.y * (inner + len)));
      line.setAttribute("opacity", String(0.55 + 0.45 * bump));
    });
    // The callouts: the line draws out from the orb, then the box opens, then the words.
    const words = INSIGHTS[((o.landing % INSIGHTS.length) + INSIGHTS.length) % INSIGHTS.length];
    callouts.forEach((c, i) => {
      const spec = CALLOUTS[i];
      const delay = 0.35 + i * 0.25;
      const draw = hold < 0 ? 0 : smooth(delay, delay + 0.45, hold);
      const open = hold < 0 ? 0 : smooth(delay + 0.35, delay + 0.6, hold);
      const read = hold < 0 ? 0 : smooth(delay + 0.5, delay + 0.8, hold);
      c.g.setAttribute("opacity", String(out));
      const d = dir(spec.angle);
      const fontSize = Math.max(11, r * 0.042);
      c.text.textContent = words[i];
      c.text.setAttribute("font-size", String(fontSize));
      // Sized to its words, with the same space all round them.
      const pad = fontSize * 0.75;
      const textW = c.text.getComputedTextLength() || words[i].length * fontSize * 0.6;
      const boxW = textW + pad * 2;
      const boxH = fontSize + pad * 2;
      // The box's near corner, kept on the page.
      let bx = cx + d.x * r * spec.reach;
      let by = cy + d.y * r * spec.reach;
      bx = Math.min(o.width - 16 - (spec.side > 0 ? boxW : 0), Math.max(16 + (spec.side < 0 ? boxW : 0), bx));
      by = Math.min(o.height - 16 - (spec.side > 0 ? boxH : 0), Math.max(16 + (spec.side < 0 ? boxH : 0), by));
      const ax = cx + d.x * r * spec.into;
      const ay = cy + d.y * r * spec.into;
      c.line.setAttribute("x1", String(ax));
      c.line.setAttribute("y1", String(ay));
      c.line.setAttribute("x2", String(ax + (bx - ax) * draw));
      c.line.setAttribute("y2", String(ay + (by - ay) * draw));
      c.line.setAttribute("opacity", draw > 0 ? "1" : "0");
      // Up and to the left of its corner, or down and to the right.
      const w = boxW * open;
      const x = spec.side < 0 ? bx - w : bx;
      const y = spec.side < 0 ? by - boxH : by;
      c.box.setAttribute("x", String(x));
      c.box.setAttribute("y", String(y));
      c.box.setAttribute("width", String(Math.max(0, w)));
      c.box.setAttribute("height", String(boxH));
      c.box.setAttribute("opacity", open > 0 ? "1" : "0");
      c.text.setAttribute("x", String((spec.side < 0 ? bx - boxW : bx) + pad));
      c.text.setAttribute("y", String(y + boxH / 2));
      c.text.setAttribute("opacity", String(read));
    });
  }

  return { update };
}
