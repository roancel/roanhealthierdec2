/**
 * What each globe shows of the research, bent as a rounded glass lens bends it: magnified, then bending smoothly more and more toward the rim,
 * where it is pulled from outside the globe and squeezed in. (The colours parting at the rim are drawn with the glass, in liquid.ts: far cheaper there.)
 * Each globe has its own copy of the research, lined up with the page, scaled up about its middle, cut round, and pushed through displacement maps made for a globe of any size.
 * (After reticle-flat's refract.ts; this one for the case story's liquid glass.)
 */

let made = 0;

/**
 * The bend, for each point of the globe, as two maps: a coarse one and a fine one for what the coarse one's 256 steps miss, so the research comes through sharp, never stepped.
 * The magnifying itself is done by scaling the copy (see place), so the text stays crisp; the maps only carry the bend of a dome, rounded all the way out:
 * nothing at the middle, growing smoothly, strongest at the rim, with no crease anywhere.
 * Each map: where each point shows, as an offset in red and green, in shares of the box, over the range given.
 */
function lensMaps(magnify: number, depth: number, bend: number, coarse: number, fine: number) {
  const N = 768;
  const make = () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = N;
    const g = canvas.getContext("2d")!;
    return { canvas, g, image: g.createImageData(N, N) };
  };
  const [one, two] = [make(), make()];
  // How sharply it rounds off toward the rim: the deeper, the further in the bend begins.
  const p = Math.min(4, Math.max(0.7, 0.35 / Math.max(0.02, depth)));
  const cap = 1 - Math.sqrt(1 - 0.985);
  // How far past where it would be, magnified, each point is drawn from, at the rim, in radii of the magnified copy.
  const K = magnify * (1 + bend) - 1;
  const byte = (v: number) => Math.round(255 * Math.min(1, Math.max(0, v)));
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = ((i + 0.5) / N) * 2 - 1;
      const y = ((j + 0.5) / N) * 2 - 1;
      const r = Math.hypot(x, y);
      let k = 0;
      if (r > 1e-6) {
        const rr = Math.min(1, r);
        const G = ((1 - Math.sqrt(1 - 0.985 * rr * rr)) / cap) ** p;
        k = (K * G) / r;
      }
      const o = (j * N + i) * 4;
      // In shares of the box, which is twice the radius across.
      [x * k / 2, y * k / 2].forEach((d, c) => {
        const b1 = byte(0.5 + d / coarse);
        const rest = d - coarse * (b1 / 255 - 0.5);
        one.image.data[o + c] = b1;
        two.image.data[o + c] = byte(0.5 + rest / fine);
      });
      one.image.data[o + 2] = two.image.data[o + 2] = 128;
      one.image.data[o + 3] = two.image.data[o + 3] = 255;
    }
  }
  return [one, two].map(({ canvas, g, image }) => {
    g.putImageData(image, 0, 0);
    return canvas.toDataURL();
  });
}

export function createLens(stage: HTMLElement, source: HTMLElement) {
  let range = [1, 0.01];
  let magnified = 1;
  const id = `liquid-lens-${++made}`;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.position = "absolute";
  stage.append(svg);
  let lastKey = "";

  /**
   * The filter: the coarse map, then the fine one. One bend for all colours: parting the colours here would take the filter three times over,
   * and it runs on the processor each frame, so the colour at the rim is drawn with the glass instead (liquid.ts).
   */
  const build = ([coarse, fine]: string[]) => {
    const image = (href: string, name: string) => `<feImage x="0" y="0" width="1" height="1" preserveAspectRatio="none" href="${href}" result="${name}" />`;
    svg.innerHTML = `<filter id="${id}" x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">
      ${image(coarse, "m")}${image(fine, "f")}
      <feDisplacementMap in="SourceGraphic" in2="m" scale="${range[0]}" xChannelSelector="R" yChannelSelector="G" result="a" />
      <feDisplacementMap in="a" in2="f" scale="${range[1]}" xChannelSelector="R" yChannelSelector="G" />
    </filter>`;
  };

  interface Lens {
    outer: HTMLDivElement;
    inner: HTMLDivElement;
  }
  let lenses: Lens[] = [];
  let shown = true;
  let opacity = 1;
  // Only the very edge softened, for a clean cut: liquid glass shows what it bends right out to the rim.
  const fade = "radial-gradient(closest-side, #000 97%, transparent 100%)";

  const make = (): Lens => {
    const outer = document.createElement("div");
    Object.assign(outer.style, { position: "absolute", left: "0", top: "0", borderRadius: "50%", overflow: "hidden", pointerEvents: "none", mixBlendMode: "plus-lighter", filter: `url(#${id})` });
    const inner = document.createElement("div");
    Object.assign(inner.style, { position: "absolute", left: "0", top: "0" });
    const copy = source.cloneNode(true) as HTMLElement;
    for (const name of ["mask-image", "-webkit-mask-image", "mix-blend-mode", "opacity", "visibility"]) copy.style.removeProperty(name);
    copy.setAttribute("aria-hidden", "true");
    inner.append(copy);
    outer.append(inner);
    // Next to the research it copies: over the glass, under the dials.
    (lenses.at(-1)?.outer ?? source).after(outer);
    return { outer, inner };
  };

  return {
    /** The copies made to match the research as it is set now: its colours, its size. */
    sync(planeClass: string) {
      const original = source.querySelector<HTMLElement>(`.${planeClass}`);
      if (!original) return;
      for (const lens of lenses) for (const plane of lens.inner.querySelectorAll<HTMLElement>(`.${planeClass}`)) plane.style.cssText = original.style.cssText;
    },
    look(on: boolean, magnify: number, through: number, depth: number, bend: number) {
      shown = on;
      opacity = through;
      const key = [magnify, depth, bend].map((v) => v.toFixed(3)).join("|");
      if (key !== lastKey) {
        lastKey = key;
        magnified = Math.max(0.2, magnify);
        // The coarse range: enough for the strongest bend; the fine one, a step of the coarse one and a little over.
        const most = Math.abs(magnified * (1 + bend) - 1) / 2;
        const coarse = 2 * most * 1.04 + 0.01;
        range = [coarse, (coarse / 255) * 1.25];
        build(lensMaps(magnified, depth, bend, range[0], range[1]));
      }
      for (const lens of lenses) this.style(lens.outer);
    },
    style(outer: HTMLElement) {
      outer.style.display = shown ? "" : "none";
      outer.style.opacity = String(opacity);
      outer.style.maskImage = fade;
      outer.style.setProperty("-webkit-mask-image", fade);
    },
    /** Each globe's copy where the globe is, as big, the research inside lined up with the page. */
    place(list: { x: number; y: number; r: number; dy?: number }[]) {
      const before = lenses.length;
      while (lenses.length < list.length) {
        const lens = make();
        this.style(lens.outer);
        lenses.push(lens);
      }
      while (lenses.length > list.length) lenses.pop()!.outer.remove();
      const [w, h] = [stage.clientWidth, stage.clientHeight];
      list.forEach(({ x, y, r, dy = 0 }, i) => {
        const { outer, inner } = lenses[i];
        const size = `${(r * 2).toFixed(2)}px`;
        if (outer.style.width !== size) outer.style.width = outer.style.height = size;
        outer.style.transform = `translate(${(x - r).toFixed(2)}px, ${(y - r).toFixed(2)}px)`;
        if (inner.style.width !== `${w}px`) [inner.style.width, inner.style.height] = [`${w}px`, `${h}px`];
        // Magnified about the globe's middle, as a scale so the text stays sharp; shifted by dy where the research inside scrolls on, as when hovered.
        inner.style.transformOrigin = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
        inner.style.transform = `translate(${(r - x).toFixed(2)}px, ${(r - y + dy).toFixed(2)}px) scale(${magnified})`;
      });
      return lenses.length > before;
    },
    destroy() {
      for (const lens of lenses) lens.outer.remove();
      lenses = [];
      svg.remove();
    },
  };
}
