import type { Orb } from "./orb-motion";
import { THOUGHTS, type Step } from "./thought-copy";

export interface ThoughtSettings {
  charactersPerSecond: number;
  work: number;
  hold: number;
  pause: number;
  size: number;
  distance: number;
  most: number;
  fill: number;
  ink: string;
}

interface Box { left: number; top: number; right: number; bottom: number }
interface Module {
  step: Step;
  starts: number;
  /** When its work is done. */
  done: number;
  width: [doing: number, done: number];
  shown: string;
  element: HTMLDivElement;
  text: HTMLSpanElement;
}
interface Thought {
  orb: Orb;
  clock: number;
  ends: number;
  /** Where it hangs from: the orb, a moment ago. */
  x: number;
  y: number;
  /** From the orb's middle to the edge the modules line up by, and to their top. */
  dx: number;
  dy: number;
  right: number;
  height: number;
  gap: number;
  modules: Module[];
  layer: HTMLDivElement;
  lines: SVGPathElement[];
}

const LEAVE = 0.6;
const DRAW = 0.35;
/** How far in from the edge each module is set, in letter heights. */
const INSETS = [0, 1.7, 2.5];
const SVG = "http://www.w3.org/2000/svg";
const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

const ICONS = `<svg viewBox="0 0 12 12"><path d="M1.2 6.4 4.4 9.6 10.8 2.6"/></svg><i></i><i></i><i></i>`;

/** Small outlined modules that an orb puts out about whatever it is rolling over, and takes back. */
export function createThoughts(container: HTMLElement) {
  const svg = document.createElementNS(SVG, "svg");
  container.append(svg);
  const ruler = document.createElement("canvas").getContext("2d")!;
  let thoughts: Thought[] = [];
  const rest = new Map<Orb, { wait: number; last: string; turn: number }>();

  const boxOf = (thought: Thought): Box => {
    const width = Math.max(...thought.modules.map(({ width }, i) => Math.max(...width) + INSETS[i] * 12)) + 18;
    const x = thought.x + thought.dx;
    return { left: thought.right > 0 ? x : x - width, right: thought.right > 0 ? x + width : x, top: thought.y + thought.dy, bottom: thought.y + thought.dy + thought.modules.length * (thought.height + thought.gap) - thought.gap };
  };

  function open(orb: Orb, steps: Step[], s: ThoughtSettings, page: { width: number; height: number; keep: Box }, orbs: Orb[]) {
    ruler.font = `400 ${s.size}px "ABC Diatype Mono", ui-monospace, monospace`;
    const measure = (text: string) => Math.ceil(ruler.measureText(text.toUpperCase()).width + text.length * s.size * 0.04 + s.size * 3.5) + 2;
    const widths = steps.map(([doing, done]) => [measure(doing), measure(done)] as [number, number]);
    const height = Math.round(s.size * 1.64);
    const gap = Math.round(s.size * 0.86);
    const whole = { w: Math.max(...widths.map((w, i) => Math.max(...w) + INSETS[i] * s.size)) + 18, h: steps.length * (height + gap) - gap };

    const taken: Box[] = [page.keep];
    for (const other of orbs) {
      if (other === orb) continue;
      const r = other.radius * 0.86;
      taken.push({ left: other.x - r, top: other.y - r, right: other.x + r, bottom: other.y + r });
    }
    for (const thought of thoughts) taken.push(boxOf(thought));

    let best: { cost: number; right: number; dx: number; dy: number } | null = null;
    for (const right of [1, -1]) for (const level of [0, 0.75, -0.75]) {
      const drop = level * orb.radius;
      const dx = right * (Math.sqrt(orb.radius ** 2 - drop ** 2) + s.distance);
      const dy = drop - (level ? (level > 0 ? 0 : whole.h) : whole.h / 2);
      let cost = 0;
      // It must hold up while the orb rolls on.
      for (const seconds of [0, 2, 4]) {
        const [x, y] = [orb.x + orb.vx * seconds + dx, orb.y + orb.vy * seconds + dy];
        const box = { left: right > 0 ? x : x - whole.w, top: y, right: right > 0 ? x + whole.w : x, bottom: y + whole.h };
        for (const other of taken) cost += overlap(box, other);
        cost += (whole.w * whole.h - overlap(box, { left: 8, top: 8, right: page.width - 8, bottom: page.height - 8 })) * 3;
      }
      if (!best || cost < best.cost - 1) best = { cost, right, dx, dy };
    }
    // No room to think here.
    if (!best || best.cost > whole.w * whole.h * 0.9) return false;

    const layer = document.createElement("div");
    container.append(layer);
    const modules = steps.map((step, i): Module => {
      const element = document.createElement("div");
      element.innerHTML = `<b>${ICONS}</b><span></span>`;
      element.style.height = `${height}px`;
      layer.append(element);
      const starts = i * (s.work * 0.75 + DRAW);
      return { step, starts, done: starts + s.work * (1 + 0.15 * i), width: widths[i], shown: "", element, text: element.querySelector("span")! };
    });
    // The long job in the middle is still going on when the last comes in.
    if (modules.length > 2) modules[1].done = modules[2].done + s.work * 0.7;
    const lines = Array.from({ length: modules.length > 2 ? 3 : modules.length - 1 }, () => {
      const path = document.createElementNS(SVG, "path");
      path.setAttribute("pathLength", "1");
      svg.append(path);
      return path;
    });
    const ends = Math.max(...modules.map(({ done }) => done)) + s.hold;
    const { right, dx, dy } = best;
    thoughts.push({ orb, clock: 0, ends, x: orb.x, y: orb.y, dx, dy, right, height, gap, modules, layer, lines });
    return true;
  }

  const close = (thought: Thought) => {
    thought.layer.remove();
    for (const line of thought.lines) line.remove();
  };

  function update(dt: number, orbs: Orb[], titleAt: (orb: Orb) => string | null, s: ThoughtSettings, page: { width: number; height: number; keep: Box }) {
    container.style.setProperty("--thought-size", `${s.size}px`);
    container.style.setProperty("--thought-fill", `${s.fill * 100}%`);
    container.style.setProperty("--thought-ink", s.ink);
    for (const [i, orb] of orbs.entries()) {
      const state = rest.get(orb) ?? { wait: 0.6 + i * 0.9, last: "", turn: i };
      rest.set(orb, state);
      if (thoughts.some((thought) => thought.orb === orb)) continue;
      state.wait -= dt;
      if (state.wait > 0 || thoughts.length >= s.most) continue;
      const title = titleAt(orb);
      const options = title && title !== state.last ? THOUGHTS[title] : undefined;
      state.wait = 0.25;
      if (!title || !options) continue;
      if (open(orb, options[state.turn++ % options.length], s, page, orbs)) {
        state.last = title;
        state.wait = s.pause * (0.7 + ((i * 37) % 10) / 16);
      }
    }
    for (const orb of rest.keys()) if (!orbs.includes(orb)) rest.delete(orb);

    thoughts = thoughts.filter((thought) => {
      thought.clock += dt;
      const { clock, right, height, gap, modules, lines } = thought;
      // Carried off the page, its orb gone, or rolled over the headline: it ends there.
      const box = boxOf(thought);
      const lost = box.left < -10 || box.top < -10 || box.right > page.width + 10 || box.bottom > page.height + 10 || overlap(box, page.keep) > 300;
      if (lost || !orbs.includes(thought.orb)) thought.ends = Math.min(thought.ends, clock);
      const gone = (clock - thought.ends) / LEAVE;
      if (gone >= 1) {
        close(thought);
        return false;
      }
      const going = 1 - ease(gone);
      const follow = 1 - Math.exp(-dt * 5);
      thought.x += (thought.orb.x - thought.x) * follow;
      thought.y += (thought.orb.y - thought.y) * follow;
      thought.layer.style.opacity = String(going);

      const places = modules.map((module, i) => {
        const since = clock - module.starts - (i ? DRAW : 0);
        const done = clock >= module.done;
        const [doing, finished] = module.step;
        const text = (done ? finished : doing).toUpperCase();
        const typed = since < 0 ? 0 : done ? text.length : Math.min(text.length, Math.floor(since * s.charactersPerSecond));
        const shown = text.slice(0, typed);
        if (module.shown !== shown) module.text.textContent = module.shown = shown;
        module.element.dataset.done = String(done);
        // The box opens with its first letter, and grows or shrinks to what it comes to say.
        const settle = ease((clock - module.done) / 0.3);
        const full = done ? module.width[0] + (module.width[1] - module.width[0]) * settle : module.width[0];
        const width = full * ease(since / 0.4);
        const x = thought.x + thought.dx + right * INSETS[i] * s.size - (right > 0 ? 0 : width);
        const y = thought.y + thought.dy + i * (height + gap);
        module.element.style.visibility = since > 0 ? "visible" : "hidden";
        module.element.style.width = `${width.toFixed(2)}px`;
        module.element.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
        return { x, y, width, full };
      });
      const draw = (line: SVGPathElement, d: string, starts: number, seconds: number) => {
        const drawn = ease((clock - starts) / seconds);
        line.setAttribute("d", d);
        line.style.strokeDashoffset = String(1 - drawn);
        line.style.opacity = drawn > 0 ? String(going) : "0";
      };
      // Straight down from each to the next, and around the outside from the first to the last.
      for (let i = 1; i < places.length; i++) {
        const x = thought.x + thought.dx + right * (INSETS[i] * s.size + s.size * 3.4);
        draw(lines[i - 1], `M${x.toFixed(2)} ${(places[i - 1].y + height).toFixed(2)}V${places[i].y.toFixed(2)}`, modules[i].starts, DRAW);
      }
      if (places.length > 2) {
        const edge = (i: number) => (right > 0 ? places[i].x + places[i].width : places[i].x);
        const out = Math.max(...places.map((_, i) => right * edge(i))) + s.size * 1.4;
        const [top, bottom] = [places[0].y + height / 2, places[2].y + height / 2];
        const r = Math.min(s.size * 0.5, 6);
        const sweep = right > 0 ? 1 : 0;
        draw(lines[2], `M${edge(0).toFixed(2)} ${top.toFixed(2)}H${(right * (out - r)).toFixed(2)}a${r} ${r} 0 0 ${sweep} ${right * r} ${r}V${(bottom - r).toFixed(2)}a${r} ${r} 0 0 ${sweep} ${-right * r} ${r}H${edge(2).toFixed(2)}`, modules[2].done, 0.8);
      }
      return true;
    });
  }

  function clear() {
    thoughts.forEach(close);
    thoughts = [];
    rest.clear();
  }

  return { update, clear, destroy() { clear(); svg.remove(); } };
}
