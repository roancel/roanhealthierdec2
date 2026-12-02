import * as T from "three";
import type { SceneFinishSettings } from "./scene-finish";
import { createDialColorSetter } from "./dial-color";
import { createSettingsKit } from "../../settings-kit";
import type { DialConfig, ResolvedValues } from "dialkit/vanilla";

export const gradientSunOffset = new T.Vector3(23, 10, -43);

// Clear sky sampled beside the reference tower, above the distant skyline.
// Each center value sits between the brighter left sky and the shaded right side.
const stops = [
  { key: "upperSky", depth: 0, center: "#5d7ea5", edge: "#56769f" },
  { key: "midSky", depth: 0.25, center: "#7393bc", edge: "#6888b2" },
  { key: "horizon", depth: 0.53, center: "#8dabc8", edge: "#7c9dc4" },
  { key: "haze", depth: 0.76, center: "#adbbd0", edge: "#a3b4c9" },
  { key: "lowHaze", depth: 0.90, center: "#b6bfd0", edge: "#abb4c6" },
  { key: "lowerSky", depth: 1, center: "#b6bac8", edge: "#a6aec0" },
] as const;

const colorControl = (index: number) => ({ type: "color" as const, default: stops[index].center });
export const skyControls = {
  upperSky: colorControl(0),
  midSky: colorControl(1),
  horizon: colorControl(2),
  haze: colorControl(3),
  lowHaze: colorControl(4),
  lowerSky: colorControl(5),
  sunset: { type: "color", default: "#fff3e0" },
  cloudOpacity: [0.9, 0, 1, 0.01],
  horizonHeight: [0, -0.6, 0.6, 0.01],
  gradientTilt: [0, -0.6, 0.6, 0.01],
  sunsetStrength: [0.04, 0, 1, 0.01],
  sunsetWidthDegrees: [12, 3, 40, 1],
} satisfies DialConfig;

// Oklab expects linear-light sRGB, which is how Three stores these colors.
function toOklab({ r, g, b }: T.Color) {
  const l = Math.cbrt(0.4122214708*r + 0.5363325363*g + 0.0514459929*b);
  const m = Math.cbrt(0.2119034982*r + 0.6806995451*g + 0.1073969566*b);
  const s = Math.cbrt(0.0883024619*r + 0.2817188376*g + 0.6299787005*b);
  return new T.Vector3(
    0.2104542553*l + 0.7936177850*m - 0.0040720468*s,
    1.9779984951*l - 2.4285922050*m + 0.4505937099*s,
    0.0259040371*l + 0.7827717662*m - 0.8086757660*s,
  );
}

const rampWidth = 256;

export function createGradientSky(manager: T.LoadingManager) {
  const color = (hex: string) => ({ value: new T.Color(hex) });
  // Angular half-width at half the peak sunset intensity.
  const exponent = (degrees: number) => Math.log(0.5) / Math.log(Math.cos(T.MathUtils.degToRad(degrees)));
  const data = new Uint16Array(rampWidth * 2 * 4);
  const ramp = new T.DataTexture(data, rampWidth, 2, T.RGBAFormat, T.HalfFloatType);
  ramp.minFilter = ramp.magFilter = T.LinearFilter;
  const edgeOffsets = stops.map(stop => toOklab(new T.Color(stop.edge)).sub(toOklab(new T.Color(stop.center))));
  function updateRamp(centers: T.Vector3[]) {
    // Mirrored end knots give the cubic spline zero slope at both ends. Interior
    // knots share a tangent, so the transitions through the lower haze stay smooth.
    const depths = [-stops[1].depth, ...stops.map(s => s.depth), 2 - stops.at(-2)!.depth];
    for (let row = 0; row < 2; row++) {
      const knots = centers.map((center, i) => center.clone().addScaledVector(edgeOffsets[i], row ? 1 : -1));
      const samples = [knots[1], ...knots, knots.at(-2)!].flatMap(knot => knot.toArray());
      const curve = new T.CubicInterpolant(depths, samples, 3);
      for (let i = 0; i < rampWidth; i++) {
        const lab = curve.evaluate(i / (rampWidth - 1));
        const offset = 4 * (row * rampWidth + i);
        for (let c = 0; c < 3; c++) data[offset + c] = T.DataUtils.toHalfFloat(lab[c]);
        data[offset + 3] = T.DataUtils.toHalfFloat(1);
      }
    }
    ramp.needsUpdate = true;
  }
  updateRamp(stops.map(stop => toOklab(new T.Color(stop.center))));
  const clouds = new T.TextureLoader(manager).load("/tower/daylight-clouds.webp");
  clouds.colorSpace = T.SRGBColorSpace;
  clouds.wrapS = T.MirroredRepeatWrapping;
  const uniforms = {
    skyClouds: { value: clouds },
    cloudOpacity: { value: skyControls.cloudOpacity[0] },
    skyRamp: { value: ramp },
    skyProjection: { value: new T.Matrix4() },
    sunset: color(skyControls.sunset.default),
    horizonHeight: { value: skyControls.horizonHeight[0] }, gradientTilt: { value: skyControls.gradientTilt[0] },
    sunsetStrength: { value: skyControls.sunsetStrength[0] },
    sunsetExponent: { value: exponent(skyControls.sunsetWidthDegrees[0]) },
    sunDirection: { value: gradientSunOffset.clone().normalize() },
  };
  const setColor = createDialColorSetter();
  function apply(values: ResolvedValues<typeof skyControls>) {
    updateRamp(stops.map(stop => {
      const color = new T.Color();
      setColor(color, values[stop.key]);
      return toOklab(color);
    }));
    setColor(uniforms.sunset.value, values.sunset);
    uniforms.cloudOpacity.value = values.cloudOpacity;
    uniforms.horizonHeight.value = values.horizonHeight;
    uniforms.gradientTilt.value = values.gradientTilt;
    uniforms.sunsetStrength.value = values.sunsetStrength;
    uniforms.sunsetExponent.value = exponent(values.sunsetWidthDegrees);
  }
  function frame(camera: T.Camera) {
    camera.updateMatrixWorld();
    uniforms.skyProjection.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  }
  function connectControls(invalidate: () => void) {
    const kit = createSettingsKit("Sky gradient", skyControls, "hospital-gradient-sky", true);
    kit.subscribe(values => {
      apply(values);
      invalidate();
    });
    return kit;
  }
  return { uniforms, shader: gradientSkyShader, connectControls, frame, dispose() { ramp.dispose(); clouds.dispose(); } };
}

export interface GradientSky {
  illuminatesTower?: boolean;
  finish?: SceneFinishSettings;
  glassReflection?: T.IUniform<number>;
  interiorSaturation?: T.IUniform<number>;
  uniforms: Record<string, T.IUniform>;
  shader: string;
  connectControls?(invalidate: (skyChanged?: boolean) => void): { destroy(): void };
  frame?(camera: T.Camera): void;
  dispose(): void;
}
export type SkyFactory = (manager: T.LoadingManager) => GradientSky;

export const gradientSkyShader = `
  uniform sampler2D skyRamp, skyClouds;
  uniform float cloudOpacity;
  uniform mat4 skyProjection;
  uniform vec3 sunset, sunDirection;
  uniform float horizonHeight, gradientTilt, sunsetStrength, sunsetExponent;

  vec3 fromOklab(vec3 lab) {
    vec3 lms = lab.x + vec3(
      dot(lab.yz, vec2(0.3963377774, 0.2158037573)),
      dot(lab.yz, vec2(-0.1055613458, -0.0638541728)),
      dot(lab.yz, vec2(-0.0894841775, -1.2914855480)));
    lms = lms * lms * lms;
    return clamp(vec3(
      dot(lms, vec3(4.0767416621, -3.3077115913, 0.2309699292)),
      dot(lms, vec3(-1.2684380046, 2.6097574011, -0.3413193965)),
      dot(lms, vec3(-0.0041960863, -0.7034186147, 1.7076147010))), 0., 1.);
  }

  vec3 sampleSky(vec3 direction) {
    // Frame the reference to the viewport. Reflected rays use the same orientation;
    // rays looking behind the tower see the opposite half of the same sky.
    vec4 projected = skyProjection * vec4(direction, 0.);
    vec2 uv = projected.xy / max(abs(projected.w), 0.15);
    float depth = clamp(0.5 - 0.5 * uv.y + horizonHeight + gradientTilt * uv.x, 0., 1.);
    float side = clamp(0.5 + 0.5 * uv.x, 0., 1.);
    float rampU = (0.5 + ${rampWidth - 1}. * depth) / ${rampWidth}.;
    vec3 lab = texture2D(skyRamp, vec2(rampU, 0.25 + 0.5 * side)).rgb;
    float sunward = max(dot(direction, sunDirection), 0.);
    vec3 sky = mix(fromOklab(lab), sunset, sunsetStrength * pow(sunward, sunsetExponent));
    // Keep the left bank low in the sky so the hero copy has clear air behind it.
    float cloudBase = 0.36 * (1. - smoothstep(-0.4, 0.4, uv.x));
    float cloudDepth = (depth - cloudBase) / (1. - cloudBase);
    vec4 cloud = texture2D(skyClouds, vec2(0.5 + 0.5 * uv.x, 1. - cloudDepth));
    return mix(sky, cloud.rgb, cloud.a * cloudOpacity);
  }`;
