import type { Circle } from "./hover";
import { type Rgb, css, shareColors } from "./thread-color";
import { LINKS, inquiryOf } from "./inquiries";
import { type Box, type Corner, type Point, type Room, type Spot, corner, cornerAt, planBranch, planDetour, planLink, planThread } from "./thread-layout";

export interface ThreadSettings {
  modules: number;
  reach: number;
  branching: number;
  dwell: number;
  drawSpeed: number;
  charactersPerSecond: number;
  linger: number;
  most: number;
  size: number;
  weight: number;
  pale: number;
  spread: number;
  ink: string;
}

interface Module extends Spot {
  text: string;
  starts: number;
  typed: number;
  color: Rgb | null;
  element: HTMLSpanElement;
}

interface Line {
  from: Module | null;
  to: Module;
  starts: number;
  seconds: number;
  /** The link by which it reached another thread. */
  link: boolean;
  /** The corners it runs between, where those were chosen to find a way through. */
  corners?: [Corner, Corner];
  element: SVGLineElement;
  gradient: SVGLinearGradientElement;
}

interface Thread {
  circle: number;
  clock: number;
  leaving: number;
  modules: Module[];
  lines: Line[];
  /** Threads it is joined to go only when they all do, but one that must make way takes its links along. */
  layer: HTMLDivElement;
  group: SVGGElement;
}

const SVG = "http://www.w3.org/2000/svg";
const LEAVE = 1.6;
/** Sets off and arrives gently. */
const glide = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};
const ease = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** 3;
};

/** Threads of inquiry that grow from circles as they are visited, and find their way to one another. */
export function createThreads(container: HTMLElement, keep: () => Box[], colorOf: (circle: number) => Rgb) {
  const svg = document.createElementNS(SVG, "svg");
  svg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;overflow:visible";
  container.append(svg);
  const ruler = document.createElement("canvas").getContext("2d")!;
  let threads: Thread[] = [];
  let nextId = 0;
  let resting = { circle: -1, seconds: 0 };
  let quiet = 0;
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  const living = () => threads.filter((thread) => thread.leaving < 0);
  const allSpots = () => threads.flatMap((thread) => thread.modules);
  const rim = (circle: Circle, toward: Point): Point => {
    // Circles are measured with y up, the page with y down.
    const [x, y] = [circle.x, -circle.y];
    const length = Math.hypot(toward.x - x, toward.y - y) || 1;
    const reach = circle.radius * 0.94;
    return { x: x + ((toward.x - x) / length) * reach, y: y + ((toward.y - y) / length) * reach };
  };
  const ends = (line: Line, thread: Thread, circles: Circle[]): [Point, Point] => {
    if (line.corners && line.from) return [cornerAt(line.from, line.corners[0]), cornerAt(line.to, line.corners[1])];
    const from = line.from ? corner(line.from, line.to) : rim(circles[thread.circle], line.to);
    return [from, corner(line.to, line.from ?? from)];
  };

  const drawLine = (group: SVGGElement) => {
    const gradient = document.createElementNS(SVG, "linearGradient");
    gradient.id = `thread-${nextId++}`;
    gradient.setAttribute("gradientUnits", "userSpaceOnUse");
    for (const offset of ["0", "1"]) {
      const stop = document.createElementNS(SVG, "stop");
      stop.setAttribute("offset", offset);
      gradient.append(stop);
    }
    const element = document.createElementNS(SVG, "line");
    group.append(gradient, element);
    return { element, gradient };
  };

  /** Color spreads along lines that have been drawn; worked out anew only when another has. */
  let spreadKey = "";
  let spread: ReturnType<typeof shareColors> = new Map();
  function spreadColors(circles: Circle[]) {
    const active = threads.filter((thread) => thread.leaving < 0);
    const drawn = active.flatMap((thread) => thread.lines.filter((line) => thread.clock >= line.starts + line.seconds).map((line) => ({ line, thread })));
    const modules = active.flatMap((thread) => thread.modules.filter((module) => thread.clock >= module.starts));
    const key = `${drawn.length},${modules.map(({ id }) => id).join()}`;
    if (key === spreadKey) return spread;
    spreadKey = key;
    const links = drawn.flatMap(({ line }) => (line.from ? [[line.from.id, line.to.id] as [number, number]] : []));
    const sources = drawn.flatMap(({ line, thread }) => {
      if (line.from) return [];
      const start = rim(circles[thread.circle], line.to);
      return [{ circle: thread.circle, module: line.to.id, length: Math.hypot(start.x - line.to.x, start.y - line.to.y) }];
    });
    spread = shareColors(modules, links, sources);
    return spread;
  }

  function retire(thread: Thread) {
    if (thread.leaving < 0) thread.leaving = 0;
    // Links other threads made to it have nothing left to hold on to.
    for (const other of threads) {
      other.lines = other.lines.filter((line) => {
        if (other === thread || (!thread.modules.includes(line.to) && !(line.from && thread.modules.includes(line.from)))) return true;
        line.element.remove();
        line.gradient.remove();
        return false;
      });
      if (other === thread) continue;
      // Nor does a way around that no longer arrives anywhere.
      for (let bare = true; bare;) {
        const end = other.modules.find((module) => module.w === 0 && !other.lines.some((line) => line.from === module));
        bare = Boolean(end);
        other.lines = other.lines.filter((line) => {
          if (line.to !== end) return true;
          line.element.remove();
          line.gradient.remove();
          return false;
        });
        other.modules = other.modules.filter((module) => module !== end);
      }
    }
  }

  function begin(index: number, circles: Circle[], s: ThreadSettings, width: number, height: number) {
    const already = living().find((thread) => thread.circle === index);
    if (already || !circles[index].shown) return;
    const active = living();
    if (active.length >= s.most) retire(active[0]);

    ruler.font = `500 ${s.size}px "ABC Diatype Mono", ui-monospace, monospace`;
    const measure = (text: string) => ({
      w: Math.ceil(ruler.measureText(text.toUpperCase()).width + text.length * s.size * 0.04 + s.size * 0.85),
      h: Math.round(s.size * 1.38),
    });
    const shown = circles.filter((circle) => circle.shown);
    const inner = Math.min(...shown.map((circle) => Math.hypot(circle.x, circle.y) - circle.radius));
    const room: Room = { radius: Math.min(inner - 14, width / 2 - 10), keep: keep() };
    const { steps, branches } = inquiryOf(index);
    const widest = [...steps, ...LINKS].map(measure).reduce((a, b) => (a.w > b.w ? a : b));
    const spots = living().flatMap((thread) => thread.modules.filter((module) => module.w > 0)) as Spot[];
    const lines = living().flatMap((thread) => thread.lines.map((line) => ends(line, thread, circles)));
    const start = rim(circles[index], { x: 0, y: 0 });
    const plan = planThread(start, widest, room, spots, lines, s.modules, s.reach, random);
    if (!plan.spots.length) return;

    const layer = document.createElement("div");
    const group = document.createElementNS(SVG, "g");
    container.append(layer);
    svg.append(group);
    const thread: Thread = { circle: index, clock: 0, leaving: -1, modules: [], lines: [], layer, group };
    const addModule = (box: Box, text: string, starts: number) => {
      const element = document.createElement("span");
      layer.append(element);
      const module: Module = { ...box, ...measure(text), id: nextId++, text: text.toUpperCase(), starts, typed: -1, color: null, element };
      thread.modules.push(module);
      return module;
    };
    const addLine = (from: Module | null, to: Module, starts: number, link = false) => {
      const [a, b] = [from ? corner(from, to) : start, to];
      const { element, gradient } = drawLine(group);
      const line: Line = { from, to, starts, seconds: Math.hypot(a.x - b.x, a.y - b.y) / s.drawSpeed, link, element, gradient };
      thread.lines.push(line);
      return starts + line.seconds;
    };

    let time = 0;
    let previous: Module | null = null;
    plan.spots.forEach((box, i) => {
      const text = steps[i] ?? LINKS[(index + i) % LINKS.length];
      const module = addModule(box, text, 0);
      const arrives = addLine(previous, module, time);
      module.starts = arrives;
      // The next line sets off as this module is nearly written.
      time = arrives + (text.length / s.charactersPerSecond) * 0.85;
      previous = module;
    });
    if (plan.joins && previous) addLine(previous, plan.joins as Module, time, true);

    branches.forEach((text, n) => {
      if (random() > s.branching) return;
      const from = thread.modules[Math.min(n + 1, thread.modules.length - 1)];
      const others = [...spots, ...thread.modules];
      const sofar = [...lines, ...thread.lines.map((line) => ends(line, thread, circles))];
      const box = planBranch(from, measure(text), room, others, sofar, random);
      if (!box) return;
      const module = addModule(box, text, 0);
      module.starts = addLine(from, module, from.starts + from.text.length / s.charactersPerSecond + 0.15);
    });
    threads.push(thread);
    reachOut(room, circles, s);
  }

  /** Groups of threads that have not met look for the shortest clear way to each other, one line at a time. */
  function reachOut(room: Room, circles: Circle[], s: ThreadSettings) {
    for (let tries = 0; tries < 4; tries++) {
      const active = living();
      const group = new Map(active.map((thread, i) => [thread, i]));
      const owner = (module: Module) => active.find((thread) => thread.modules.includes(module));
      for (const thread of active) {
        for (const line of thread.lines) {
          const other = line.link ? owner(line.to) : undefined;
          if (!other || other === thread) continue;
          const [a, b] = [group.get(thread), group.get(other)];
          for (const [each, g] of group) if (g === b) group.set(each, a!);
        }
      }
      const lines = active.flatMap((thread) => thread.lines.map((line) => ends(line, thread, circles)));
      let made = false;
      for (const id of new Set(group.values())) {
        const own = active.filter((thread) => group.get(thread) === id).flatMap((thread) => thread.modules.filter((module) => module.w > 0));
        const others = active.filter((thread) => group.get(thread) !== id).flatMap((thread) => thread.modules.filter((module) => module.w > 0));
        if (!others.length) continue;
        const direct = planLink(own, others, room, lines, room.radius * 0.8);
        const around = direct ? null : planDetour(own, others, room, lines);
        const found = direct ?? around;
        if (!found) continue;
        const { from, to } = found;
        const thread = owner(from)!;
        const there = owner(to)!;
        // Not before both have been written.
        const ready = Math.max(thread.clock, from.starts + from.text.length / s.charactersPerSecond, thread.clock + to.starts + to.text.length / s.charactersPerSecond - there.clock);
        let starts = ready + 0.3;
        let last = from;
        for (const bend of [...(around?.bends ?? []), to]) {
          const joint = bend === to;
          // A bend is a module with nothing in it, so color runs through it like any other.
          const next: Module = joint ? to : { ...bend, w: 0, h: 0, id: nextId++, text: "", starts: 0, typed: -1, color: null, element: document.createElement("span") };
          const seconds = Math.hypot(last.x - next.x, last.y - next.y) / s.drawSpeed;
          thread.lines.push({ from: last, to: next, starts, seconds, link: joint, corners: direct?.corners, ...drawLine(thread.group) });
          starts += seconds;
          if (!joint) {
            next.starts = starts;
            thread.modules.push(next);
          }
          last = next;
        }
        made = true;
        break;
      }
      if (!made) return;
    }
  }

  function update(dt: number, hovered: number, circles: Circle[], s: ThreadSettings, width: number, height: number) {
    if (hovered !== resting.circle) resting = { circle: hovered, seconds: 0 };
    else resting.seconds += dt;
    if (hovered >= 0) {
      quiet = 0;
      if (resting.seconds >= s.dwell) begin(hovered, circles, s, width, height);
    } else quiet += dt;
    if (quiet > s.linger) for (const thread of living()) retire(thread);

    container.style.setProperty("--thread-size", `${s.size}px`);
    container.style.setProperty("--thread-ink", s.ink);
    container.style.setProperty("--thread-weight", String(s.weight));
    const [cx, cy] = [width / 2, height / 2];
    const colors = spreadColors(circles);
    for (const thread of threads) {
      for (const module of thread.modules) {
        if (thread.clock < module.starts) continue;
        const shares = colors.get(module.id);
        if (!shares?.length) continue;
        const goal: Rgb = [0, 0, 0];
        for (const { circle, share } of shares) colorOf(circle).forEach((v, i) => (goal[i] += v * share));
        // A module begins in its own circle's color, and takes on others' as they reach it.
        module.color ??= [...colorOf(thread.circle)];
        const step = 1 - Math.exp((-dt * 3) / s.spread);
        module.color = module.color.map((v, i) => v + (goal[i] - v) * step) as Rgb;
        module.element.style.backgroundColor = css(module.color, s.pale);
      }
    }
    threads = threads.filter((thread) => {
      thread.clock += dt;
      if (thread.leaving >= 0) {
        thread.leaving += dt;
        if (thread.leaving > LEAVE) {
          thread.layer.remove();
          thread.group.remove();
          return false;
        }
      }
      const going = thread.leaving < 0 ? 1 : 1 - ease(thread.leaving / LEAVE);
      thread.layer.style.opacity = thread.leaving < 0 ? "" : String(going);
      for (const line of thread.lines) {
        const [a, b] = ends(line, thread, circles);
        const drawn = glide((thread.clock - line.starts) / Math.max(0.01, line.seconds)) * going;
        const { element } = line;
        element.style.display = drawn > 0 ? "" : "none";
        if (drawn <= 0) continue;
        // It draws out from where it set off, and draws back into it.
        element.setAttribute("x1", String(a.x + cx));
        element.setAttribute("y1", String(a.y + cy));
        element.setAttribute("x2", String(a.x + cx + (b.x - a.x) * drawn));
        element.setAttribute("y2", String(a.y + cy + (b.y - a.y) * drawn));
        const [start, end] = [line.from?.color ?? colorOf(thread.circle), line.to.color ?? colorOf(thread.circle)];
        element.setAttribute("stroke", `url(#${line.gradient.id})`);
        // The color runs the whole way, however much of the line is drawn.
        ([["x1", a.x + cx], ["y1", a.y + cy], ["x2", b.x + cx], ["y2", b.y + cy]] as const).forEach(([name, value]) => line.gradient.setAttribute(name, String(value)));
        line.gradient.children[0].setAttribute("stop-color", css(start));
        line.gradient.children[1].setAttribute("stop-color", css(end));
      }
      for (const module of thread.modules) {
        const since = thread.clock - module.starts;
        let typed = since < 0 ? 0 : Math.min(module.text.length, 1 + Math.floor(since * s.charactersPerSecond));
        // Work still going on keeps its dots moving.
        if (typed === module.text.length && module.text.endsWith("...")) typed -= 2 - (Math.floor(since * 2.2) % 3);
        if (typed === module.typed) continue;
        module.typed = typed;
        module.element.textContent = module.text.slice(0, typed);
        const paint = module.element.style.backgroundColor;
        module.element.style.cssText = typed
          ? `left:${cx + module.x - module.w / 2}px;top:${cy + module.y - module.h / 2}px;width:${typed < module.text.length && since < module.text.length / s.charactersPerSecond ? Math.ceil((module.w * (typed + 1)) / (module.text.length + 1)) : module.w}px;height:${module.h}px;background-color:${paint}`
          : "display:none";
      }
      return true;
    });
    return living().length > 0;
  }

  function clear() {
    for (const thread of living()) retire(thread);
  }
  /** At once: the page has changed size, and nothing is where it was. */
  function drop() {
    for (const { layer, group } of threads) {
      layer.remove();
      group.remove();
    }
    threads = [];
  }
  function destroy() {
    drop();
    svg.remove();
  }

  return { update, clear, drop, destroy };
}
