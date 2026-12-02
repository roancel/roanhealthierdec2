import * as THREE from "three";

/** Turns a color's hue by an angle in OKLab, so it keeps its lightness. Takes and returns display sRGB. */
function turnHue(color: THREE.Color, radians: number, target: THREE.Color) {
  const { r, g, b } = target.copy(color).convertSRGBToLinear();
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const A = x * Math.cos(radians) - y * Math.sin(radians);
  const B = x * Math.sin(radians) + y * Math.cos(radians);
  const p = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const q = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const t = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return target.setRGB(
    clamp(4.0767416621 * p - 3.3077115913 * q + 0.2309699292 * t),
    clamp(-1.2684380046 * p + 2.6097574011 * q - 0.3413193965 * t),
    clamp(-0.0041960863 * p - 0.7034186147 * q + 1.707614701 * t),
  ).convertLinearToSRGB();
}

const STEPS = 64;

/** Holds the loop of colors around the room, reduced to the harmonics the traced glass responds to. */
export function createPalette() {
  const turned = Array.from({ length: 4 }, () => new THREE.Color());
  const mean = new THREE.Vector3();
  // cos, sin, cos 2, sin 2
  const harmonics = Array.from({ length: 4 }, () => new THREE.Vector3());

  function update(colors: THREE.Color[], flow: number, hueAt: (index: number) => number) {
    colors.forEach((color, i) => turnHue(color, hueAt(i), turned[i]));
    mean.set(0, 0, 0);
    for (const harmonic of harmonics) harmonic.set(0, 0, 0);
    for (let n = 0; n < STEPS; n++) {
      const t = (n / STEPS) * 4;
      const i = Math.floor(t);
      const mix = THREE.MathUtils.smoothstep(t - i, 0, 1);
      const from = turned[i];
      const to = turned[(i + 1) % 4];
      const r = from.r + (to.r - from.r) * mix;
      const g = from.g + (to.g - from.g) * mix;
      const b = from.b + (to.b - from.b) * mix;
      const angle = (n / STEPS + flow) * Math.PI * 2;
      mean.x += r / STEPS;
      mean.y += g / STEPS;
      mean.z += b / STEPS;
      [Math.cos(angle), Math.sin(angle), Math.cos(2 * angle), Math.sin(2 * angle)].forEach((wave, h) => {
        harmonics[h].x += (2 * r * wave) / STEPS;
        harmonics[h].y += (2 * g * wave) / STEPS;
        harmonics[h].z += (2 * b * wave) / STEPS;
      });
    }
  }

  /** The color of the room at a place around it, in turns, as it stands now. */
  function at(turns: number, flow: number, target: THREE.Color) {
    const t = ((((turns - flow) % 1) + 1) % 1) * 4;
    const i = Math.floor(t) % 4;
    return target.lerpColors(turned[i], turned[(i + 1) % 4], THREE.MathUtils.smoothstep(t - Math.floor(t), 0, 1));
  }

  return { mean, harmonics, update, at };
}
