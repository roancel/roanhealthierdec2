/**
 * What each globe shows of the research, bent by the glass: magnified in the middle and squeezed toward the rim, as a ball of glass bends what is behind it.
 * Each globe has its own copy of the research, lined up with the page, cut round, and pushed through one displacement map made for a ball of any size.
 */

let made = 0;

/** The map: for each point of the ball, where on the research it shows, as an offset in red and green. */
function lensMap(magnify: number, spread: number) {
  const N = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = N;
  const g = canvas.getContext("2d")!;
  const image = g.createImageData(N, N);
  const inward = 1 - 1 / magnify;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = ((i + 0.5) / N) * 2 - 1;
      const y = ((j + 0.5) / N) * 2 - 1;
      const r = Math.hypot(x, y);
      // Where it comes from, as a share of the radius: nearer the middle in the middle, catching up by the rim.
      const k = r < 1 ? 1 / magnify + inward * r ** 3 - 1 : 0;
      // In shares of the box, which is twice the radius across.
      const [dx, dy] = [(x * k) / 2, (y * k) / 2];
      const o = (j * N + i) * 4;
      image.data[o] = Math.round(255 * Math.min(1, Math.max(0, 0.5 + dx / spread)));
      image.data[o + 1] = Math.round(255 * Math.min(1, Math.max(0, 0.5 + dy / spread)));
      image.data[o + 2] = 128;
      image.data[o + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

export function createRefraction(stage: HTMLElement, source: HTMLElement) {
  const SPREAD = 0.5;
  const id = `globe-lens-${++made}`;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.position = "absolute";
  svg.innerHTML = `<filter id="${id}" x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">
    <feImage x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map" />
    <feDisplacementMap in="SourceGraphic" in2="map" scale="${SPREAD}" xChannelSelector="R" yChannelSelector="G" />
  </filter>`;
  stage.append(svg);
  const feImage = svg.querySelector("feImage")!;
  let lastMagnify = -1;

  interface Lens {
    outer: HTMLDivElement;
    inner: HTMLDivElement;
  }
  let lenses: Lens[] = [];
  let shown = true;
  let opacity = 1;
  let fade = "";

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
    look(on: boolean, magnify: number, through: number, sharp: number) {
      shown = on;
      opacity = through;
      // Clear in the middle, fading toward the rim, as the lens did.
      fade = `radial-gradient(closest-side, #000 ${(sharp * 100).toFixed(1)}%, rgb(0 0 0 / 0.55) ${(((sharp + 1) / 2) * 100).toFixed(1)}%, transparent 100%)`;
      if (Math.abs(magnify - lastMagnify) > 1e-3) {
        lastMagnify = magnify;
        feImage.setAttribute("href", lensMap(magnify, SPREAD));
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
    place(list: { x: number; y: number; r: number }[]) {
      const before = lenses.length;
      while (lenses.length < list.length) {
        const lens = make();
        this.style(lens.outer);
        lenses.push(lens);
      }
      while (lenses.length > list.length) lenses.pop()!.outer.remove();
      const [w, h] = [stage.clientWidth, stage.clientHeight];
      list.forEach(({ x, y, r }, i) => {
        const { outer, inner } = lenses[i];
        const size = `${(r * 2).toFixed(2)}px`;
        if (outer.style.width !== size) outer.style.width = outer.style.height = size;
        outer.style.transform = `translate(${(x - r).toFixed(2)}px, ${(y - r).toFixed(2)}px)`;
        if (inner.style.width !== `${w}px`) [inner.style.width, inner.style.height] = [`${w}px`, `${h}px`];
        inner.style.transform = `translate(${(r - x).toFixed(2)}px, ${(r - y).toFixed(2)}px)`;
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
