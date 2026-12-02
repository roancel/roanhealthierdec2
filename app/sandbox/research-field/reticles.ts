import type { Orb } from "./orb-motion";
import { channels } from "./orb-tint";
import { THOUGHTS, type Step } from "./thought-copy";

export interface ReticleSettings {
  most: number;
  gap: number;
  band: number;
  sweep: number;
  typeSize: number;
  charactersPerSecond: number;
  hold: number;
  delay: number;
  colorA: string;
  colorB: string;
  ink: string;
  darkInk: string;
}

interface Reticle {
  orb: Orb;
  clock: number;
  ends: number;
  text: string;
  shown: number;
  /** What it was last drawn for: how much of its band was out. */
  drawn: string;
  /** The right quarter of the top, or the left. */
  right: boolean;
  group: SVGGElement;
  arc: SVGPathElement;
  track: SVGPathElement;
  type: SVGTextElement;
  words: SVGTextPathElement;
}

const SVG = "http://www.w3.org/2000/svg";
const OPEN = 0.8;
const CLOSE = 0.5;
const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 4;
let made = 0;

/** From the first angle to the second, in degrees clockwise from the top. */
function bow(radius: number, from: number, to: number) {
  const at = (degrees: number) => {
    const a = (degrees * Math.PI) / 180;
    return `${(Math.sin(a) * radius).toFixed(2)} ${(-Math.cos(a) * radius).toFixed(2)}`;
  };
  return `M${at(from)}A${radius.toFixed(2)} ${radius.toFixed(2)} 0 ${to - from > 180 ? 1 : 0} 1 ${at(to)}`;
}

/** A band along part of an orb, through which type loads about whatever it is rolling over. */
export function createReticles(container: HTMLElement) {
  const svg = document.createElementNS(SVG, "svg");
  container.append(svg);
  let reticles: Reticle[] = [];
  const turns = new WeakMap<Orb, number>();
  /** Those that have had their thought where they are. */
  const thought = new WeakMap<Orb, number>();
  const add = <K extends keyof SVGElementTagNameMap>(parent: Element, name: K) => parent.appendChild(document.createElementNS(SVG, name));

  function open(orb: Orb, index: number, steps: Step[], s: ReticleSettings) {
    const group = add(svg, "g");
    const arc = add(group, "path");
    const track = add(group, "path");
    track.id = `reticle-${made++}`;
    const type = add(group, "text");
    const words = add(type, "textPath");
    words.setAttribute("href", `#${track.id}`);
    const text = steps.map(([doing, done]) => `${doing} ${done}`).join("  ").toUpperCase();
    group.style.color = "transparent";
    reticles.push({ orb, clock: 0, ends: OPEN * 0.35 + text.length / s.charactersPerSecond + s.hold, text, shown: -1, drawn: "", right: index % 2 === 0, group, arc, track, type, words });
  }

  function update(dt: number, orbs: Orb[], titleAt: (orb: Orb) => string, orbOf: (view: Orb) => Orb, colors: string[], s: ReticleSettings) {
    container.style.setProperty("--reticle-ink", s.ink);
    for (const [i, view] of orbs.entries()) {
      const orb = orbOf(view);
      // Only once it has come to a stop, and once for each stop.
      if (!orb.resting || orb.since < s.delay || orb.free || thought.get(view) === orb.hops || reticles.length >= s.most) continue;
      if (reticles.some((reticle) => reticle.orb === view)) continue;
      const options = THOUGHTS[titleAt(view)];
      const turn = turns.get(view) ?? i;
      turns.set(view, turn + 1);
      thought.set(view, orb.hops);
      open(view, i, options[turn % options.length], s);
    }

    reticles = reticles.filter((reticle) => {
      reticle.clock += dt;
      const { orb, clock, group, arc, track, type, words } = reticle;
      const index = orbs.indexOf(orb);
      if (index < 0) reticle.ends = Math.min(reticle.ends, clock);
      const gone = (clock - reticle.ends) / CLOSE;
      if (gone >= 1) {
        // It may roll on.
        const done = index < 0 ? null : orbOf(orb);
        if (done) Object.assign(done, { free: true, since: 0 });
        group.remove();
        return false;
      }
      if (index >= 0) {
        const color = colors[index % colors.length];
        group.style.color = color;
        // Type is dark on a label too pale for it to be light.
        const [r, g, b] = channels(color);
        type.style.fill = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.68 ? s.darkInk : "";
      }
      const going = 1 - ease(gone);
      group.setAttribute("transform", `translate(${orb.x.toFixed(2)} ${orb.y.toFixed(2)})`);

      const radius = orb.radius + s.gap;
      const { band, typeSize: size } = s;
      const out = s.sweep * ease(clock / OPEN);
      const from = reticle.right ? 0 : -s.sweep;
      // It leaves the way it came: on from its beginning to its end.
      const [a, b] = [from + s.sweep * (1 - going), from + out];
      const key = `${radius.toFixed(1)},${band.toFixed(1)},${size.toFixed(1)},${a.toFixed(1)},${b.toFixed(1)}`;
      if (key !== reticle.drawn) {
        reticle.drawn = key;
        const middle = radius + band / 2;
        arc.setAttribute("d", b - a > 0.2 ? bow(middle, a, b) : "");
        arc.style.strokeWidth = `${band.toFixed(2)}px`;
        track.setAttribute("d", b - a > 0.2 ? bow(middle - size * 0.35, a, b) : "M0 0");
        type.style.fontSize = `${size.toFixed(2)}px`;
        type.style.letterSpacing = `${(size * 0.04).toFixed(2)}px`;
      }

      const typed = Math.max(0, Math.min(reticle.text.length, (clock - OPEN * 0.35) * s.charactersPerSecond));
      const letters = Math.floor(typed);
      if (letters !== reticle.shown) {
        reticle.shown = letters;
        words.textContent = reticle.text.slice(0, letters);
      }
      // It writes itself until the band is full; from there on it runs through, the newest letter at the end.
      const advance = size * 0.64;
      const room = ((b - a) * Math.PI * (radius + band / 2 - size * 0.35)) / 180;
      const pad = size * 0.75;
      words.setAttribute("startOffset", Math.min(pad, room - pad - typed * advance).toFixed(2));
      return true;
    });
  }

  function clear() {
    // Cut short, a thought is had again.
    for (const { orb } of reticles) thought.delete(orb);
    for (const { group } of reticles) group.remove();
    reticles = [];
  }

  return { update, clear, destroy() { clear(); svg.remove(); } };
}
