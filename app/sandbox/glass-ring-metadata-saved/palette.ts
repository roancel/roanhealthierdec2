import * as THREE from "three";

/** A color in OKLab, from display sRGB. */
function toLab(color: THREE.Color) {
  const { r, g, b } = color.clone().convertSRGBToLinear();
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    A: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    B: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

/** OKLab to display sRGB. */
function fromLab(l: number, a: number, b: number) {
  const p = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const q = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const t = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return new THREE.Color().setRGB(
    clamp(4.0767416621 * p - 3.3077115913 * q + 0.2309699292 * t),
    clamp(-1.2684380046 * p + 2.6097574011 * q - 0.3413193965 * t),
    clamp(-0.0041960863 * p - 0.7034186147 * q + 1.707614701 * t),
  ).convertLinearToSRGB();
}

/** The same color with its hue turned, its lightness moved and its chroma scaled; display sRGB. */
export function vary(color: THREE.Color, degrees: number, lighter = 0, chroma = 1) {
  const { L, A, B } = toLab(color);
  const turn = THREE.MathUtils.degToRad(degrees);
  return fromLab(
    L + lighter, (A * Math.cos(turn) - B * Math.sin(turn)) * chroma, (A * Math.sin(turn) + B * Math.cos(turn)) * chroma,
  );
}

/** Between two colors by way of the hues that lie between them, the short way around. */
export function mixHue(from: THREE.Color, to: THREE.Color, t: number) {
  const [a, b] = [toLab(from), toLab(to)];
  const start = Math.atan2(a.B, a.A);
  const away = Math.atan2(b.B, b.A) - start;
  const hue = start + (away - Math.PI * 2 * Math.round(away / (Math.PI * 2))) * t;
  const chroma = THREE.MathUtils.lerp(Math.hypot(a.A, a.B), Math.hypot(b.A, b.B), t);
  return fromLab(THREE.MathUtils.lerp(a.L, b.L, t), Math.cos(hue) * chroma, Math.sin(hue) * chroma);
}

const STEPS = 48;

/** The colors surrounding one circle, reduced to the harmonics the traced glass responds to. */
export function createPalette() {
  const mean = new THREE.Vector3();
  // cos, sin, cos 2, sin 2
  const harmonics = Array.from({ length: 4 }, () => new THREE.Vector3());
  // The same with nothing turned, so moving the colors only means turning these.
  const still = Array.from({ length: 4 }, () => new THREE.Vector3());

  /** One hue throughout: a loop of close neighbors, lighter on one side and deeper on the other. */
  function setColor(color: THREE.Color, variety: number) {
    const loop = [color, vary(color, variety, 0.02, 0.95), vary(color, 0, 0.05, 0.8), vary(color, -variety, -0.04)];
    mean.set(0, 0, 0);
    for (const harmonic of still) harmonic.set(0, 0, 0);
    for (let n = 0; n < STEPS; n++) {
      const t = (n / STEPS) * 4;
      const i = Math.floor(t);
      const mix = THREE.MathUtils.smoothstep(t - i, 0, 1);
      const from = loop[i];
      const to = loop[(i + 1) % 4];
      const rgb = [from.r + (to.r - from.r) * mix, from.g + (to.g - from.g) * mix, from.b + (to.b - from.b) * mix];
      const angle = (n / STEPS) * Math.PI * 2;
      const sample = new THREE.Vector3(rgb[0], rgb[1], rgb[2]);
      mean.addScaledVector(sample, 1 / STEPS);
      [Math.cos(angle), Math.sin(angle), Math.cos(2 * angle), Math.sin(2 * angle)].forEach((wave, h) => {
        still[h].addScaledVector(sample, (2 * wave) / STEPS);
      });
    }
  }

  /** Moves the colors around the circle, in turns. */
  function turn(turns: number) {
    for (let order = 1; order <= 2; order++) {
      const angle = turns * order * Math.PI * 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const at = (order - 1) * 2;
      harmonics[at].copy(still[at]).multiplyScalar(c).addScaledVector(still[at + 1], -s);
      harmonics[at + 1].copy(still[at + 1]).multiplyScalar(c).addScaledVector(still[at], s);
    }
  }

  return { mean, harmonics, setColor, turn };
}
