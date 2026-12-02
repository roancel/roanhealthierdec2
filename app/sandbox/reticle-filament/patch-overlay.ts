/**
 * At each pause of the hero orb, a patch of the Figma dial beside it, one side then the other:
 * short radial ticks drawn in along an arc (every fifth longer), a wave that swells through them,
 * its crest in blue, easing to a stop on one tick, a trail dot that pops there, and a leader out to
 * what was found ("3 trials surfaced"). Gone again before the orb spins on.
 */

const SVG = "http://www.w3.org/2000/svg";
/** Degrees between ticks, as on the dial, and how many in a patch. */
const STEP = 3;
const COUNT = 19;
/** The two patches: where they centre (degrees, clockwise from the top), and which way their labels read. */
const SIDES = [
  { centre: 72, side: 1, stopAt: 13 },
  { centre: 252, side: -1, stopAt: 6 },
];
/** What each landing finds, in turn. */
const RESULTS = [
  { title: "3 trials surfaced", note: "Listing your ESR1 change" },
  { title: "723 papers read", note: "Since your diagnosis" },
  { title: "12 new papers", note: "This month" },
  { title: "1 guideline changed", note: "NCCN, v4.2026" },
  { title: "2 questions to ask", note: "At your next visit" },
  { title: "48,210 studies searched", note: "Across oncology" },
];
const INK = "#16181d";
const ACCENT = "#1f6fe5";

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

export function createPatchOverlay(svg: SVGSVGElement) {
  svg.replaceChildren();
  const patches = SIDES.map(() => {
    const g = svg.appendChild(el("g"));
    const ticks = Array.from({ length: COUNT }, () => g.appendChild(el("line", { stroke: INK, "stroke-linecap": "round" })));
    const head = Array.from({ length: 6 }, () => g.appendChild(el("line", { stroke: INK, "stroke-linecap": "round" })));
    const indicator = g.appendChild(el("line", { stroke: ACCENT, "stroke-linecap": "round" }));
    const trail = g.appendChild(el("circle", { fill: ACCENT }));
    const leader = g.appendChild(el("polyline", { fill: "none", stroke: INK, "stroke-width": 1 }));
    const title = g.appendChild(el("text", { fill: INK, "font-family": '"ABC Diatype", Helvetica, Arial, sans-serif', "font-weight": 500, "letter-spacing": "-0.01em" }));
    const note = g.appendChild(el("text", { fill: "#6b7078", "font-family": '"ABC Diatype", Helvetica, Arial, sans-serif', "letter-spacing": "0.01em" }));
    return { g, ticks, head, indicator, trail, leader, title, note };
  });

  /** cx, cy, r: the orb on the page. hold: seconds since it landed (less than nothing while it spins); holdFor: how long it stays; landing: which landing. */
  function update(o: { show: boolean; cx: number; cy: number; r: number; hold: number; holdFor: number; landing: number; width: number; height: number }) {
    svg.style.visibility = o.show ? "" : "hidden";
    if (!o.show) return;
    const { cx, cy, r, hold: t, holdFor } = o;
    const landing = ((o.landing % 1e6) + 1e6) % 1e6;
    const out = t < 0 ? 0 : 1 - smooth(holdFor - 0.5, holdFor - 0.08, t);
    const found = RESULTS[landing % RESULTS.length];
    const active = landing % SIDES.length;
    const w = Math.max(1, r * 0.0045);
    patches.forEach((p, s) => {
      p.g.setAttribute("opacity", String(s === active ? out : 0));
      // No read head of its own: the wave is in the ticks.
      for (const line of p.head) line.setAttribute("opacity", "0");
      p.indicator.setAttribute("opacity", "0");
    });
    if (t < 0) return;
    const p = patches[active];
    const spec = SIDES[active];
    const start = spec.centre - ((COUNT - 1) / 2) * STEP;
    const inner = r * 1.1;
    // The wave: in from beyond the first tick, swelling through the patch, easing to rest on its tick.
    const travel = smooth(0.45, 1.75, t);
    const crest = -3 + (spec.stopAt + 3) * (1 - (1 - travel) ** 3);
    const swell = smooth(0.35, 0.6, t);
    const settled = 1.75;
    p.ticks.forEach((line, i) => {
      const a = start + i * STEP;
      const d = dir(a);
      const long = i % 5 === 0;
      const grow = smooth(i * 0.018, i * 0.018 + 0.2, t);
      const bump = Math.exp(-(((i - crest) / 1.7) ** 2)) * swell;
      const isCrest = Math.abs(i - crest) < 0.5 && swell > 0.5;
      const len = r * ((long ? 0.075 : 0.045) + 0.085 * bump) * grow;
      line.setAttribute("x1", String(cx + d.x * inner));
      line.setAttribute("y1", String(cy + d.y * inner));
      line.setAttribute("x2", String(cx + d.x * (inner + len)));
      line.setAttribute("y2", String(cy + d.y * (inner + len)));
      line.setAttribute("stroke", isCrest ? ACCENT : INK);
      line.setAttribute("stroke-width", String(w * (1 + 0.8 * bump)));
      line.setAttribute("opacity", String(Math.min(1, ((long ? 0.75 : 0.45) + 0.5 * bump) * grow)));
    });
    // Come to rest: the trail pops past its tick, a little past and back, and the leader runs out to what it found.
    const hd = dir(start + spec.stopAt * STEP);
    const pop = t < settled ? 0 : t < settled + 0.12 ? 1 + 1.2 * ((t - settled) / 0.12) : 2.2 - 1.2 * smooth(settled + 0.12, settled + 0.5, t);
    const dotAt = inner + r * 0.2;
    p.trail.setAttribute("cx", String(cx + hd.x * dotAt));
    p.trail.setAttribute("cy", String(cy + hd.y * dotAt));
    p.trail.setAttribute("r", String(r * 0.012 * pop));
    p.trail.setAttribute("opacity", t < settled ? "0" : "1");
    const draw = smooth(settled + 0.1, settled + 0.45, t);
    const x0 = cx + hd.x * (dotAt + r * 0.03);
    const y0 = cy + hd.y * (dotAt + r * 0.03);
    let x1 = x0 + spec.side * r * 0.22 * draw;
    x1 = Math.min(o.width - 24, Math.max(24, x1));
    p.leader.setAttribute("points", `${x0},${y0} ${x1},${y0}`);
    p.leader.setAttribute("opacity", draw > 0 ? "0.8" : "0");
    const read = smooth(settled + 0.35, settled + 0.7, t);
    const size = Math.max(13, r * 0.07);
    const tx = x1 + spec.side * size * 0.45;
    const anchor = spec.side > 0 ? "start" : "end";
    p.title.textContent = found.title;
    p.title.setAttribute("x", String(tx));
    p.title.setAttribute("y", String(y0 - size * 0.1));
    p.title.setAttribute("font-size", String(size));
    p.title.setAttribute("text-anchor", anchor);
    p.title.setAttribute("opacity", String(read));
    p.note.textContent = found.note;
    p.note.setAttribute("x", String(tx));
    p.note.setAttribute("y", String(y0 + size * 0.95));
    p.note.setAttribute("font-size", String(size * 0.55));
    p.note.setAttribute("text-anchor", anchor);
    p.note.setAttribute("opacity", String(read * 0.9));
  }

  return { update };
}
