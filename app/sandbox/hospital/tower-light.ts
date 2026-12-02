import * as T from "three";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { createAluminumFinishes } from "../aluminum";
import { buildGradientHorizon } from "./tower-horizon";
import { gradientSunOffset, type GradientSky } from "./gradient/sky";
import { ceilingLightInset, towerEnvelope } from "./gradient/footprint";
import { floorY, pitch } from "./building";
import { towerFloors, towerLeftAt, towerRoof } from "./tower";

export const towerLightDefaults = {
  settingSun: true,
  skyFill: true,
  skyReflections: true,
  wardLights: true,
  entranceLights: true,
  contactShadows: true,
  pavingReflections: true,
  riverReflections: true,
  fixtureGlow: true,
};
export type TowerLightSettings = typeof towerLightDefaults;

// Estimate the sun's penumbra from nearby caster depths in the baked orthographic map.
const sunShadowFilter = `
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  uniform vec2 sunShadowSpan; // width and depth of the shadow frustum in metres

  float sunShadow(sampler2D map, vec2 mapSize, float intensity, float bias, float radius, vec4 coord) {
    vec3 receiver = coord.xyz / coord.w;
    if (any(lessThan(receiver, vec3(0.))) || any(greaterThan(receiver, vec3(1.)))) return 1.;

    // Look across the edge as well as at its center so the lit side softens too.
    vec2 stepUV = vec2(3.) / mapSize;
    float gapSum = 0., blockers = 0.;
    for (int i = 0; i < 5; i++) {
      vec2 offset = vec2(0.);
      if (i == 1) offset.x = stepUV.x;
      if (i == 2) offset.x = -stepUV.x;
      if (i == 3) offset.y = stepUV.y;
      if (i == 4) offset.y = -stepUV.y;
      float depth = unpackRGBAToDepth(texture2D(map, receiver.xy + offset));
      float gap = (receiver.z + bias - depth) * sunShadowSpan.y;
      // Ignore depth differences from the receiving surface's own slope.
      float weight = smoothstep(0.12, 0.25, gap);
      gapSum += max(gap, 0.) * weight;
      blockers += weight;
    }
    float separation = gapSum / max(blockers, 1.);
    float texelsPerMetre = mapSize.x / sunShadowSpan.x;
    float spread = min(separation * 0.0046 * texelsPerMetre, 1.8);
    return getShadow(map, mapSize, intensity, bias, radius + spread, coord);
  }
#endif`;

export function lightTower(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  invalidate: () => void,
  manager: T.LoadingManager,
  gradient = false,
  environmentSky?: GradientSky,
) {
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.97;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = gradient ? T.PCFShadowMap : T.PCFSoftShadowMap;
  RectAreaLightUniformsLib.init();
  const sunStrength = gradient ? 4.6 : 0.97;
  const sun = new T.DirectionalLight(gradient ? "#fff1df" : "#ffd1a0", sunStrength);
  sun.target.position.set(0, towerRoof * 0.5, 0);
  if (gradient) sun.position.addVectors(sun.target.position, gradientSunOffset);
  else sun.position.set(36, towerRoof * 0.5 + 11, 17);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -23, right: 23, bottom: -26, top: 26, near: 0.5, far: 94 });
  sun.shadow.camera.updateProjectionMatrix();
  if (gradient) sun.shadow.radius = 1.25;
  const shadowLens = sun.shadow.camera;
  const sunShadowSpan = { value: new T.Vector2(shadowLens.right - shadowLens.left, shadowLens.far - shadowLens.near) };
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.00012;
  const skyColor = environmentSky ? "#a9dcff" : gradient ? "#dceaff" : "#d3e4ff";
  const sky = new T.HemisphereLight(skyColor, gradient ? "#aaa9a3" : "#67524b", 0.6);
  scene.add(sky, sun, sun.target);
  // Broad front fill from the bright cloud banks reaches the shaded furniture.
  const cloudFill = environmentSky ? new T.DirectionalLight("#fff6e9") : null;
  if (cloudFill) {
    cloudFill.position.set(-0.55, 0.72, 1);
    scene.add(cloudFill);
  }
  let environment: T.WebGLRenderTarget | undefined;
  let alive = true;
  let settings = towerLightDefaults;
  const skyDiffuse = { value: 1 },
    skyGloss = { value: 1 };
  const linked = new WeakSet<T.Material>();
  function bindMaterials() {
    scene.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      for (const material of Array.isArray(obj.material) ? obj.material : [obj.material]) {
        if (!(material instanceof T.MeshStandardMaterial) || linked.has(material)) continue;
        linked.add(material);
        const previous = material.onBeforeCompile.bind(material),
          key = material.customProgramCacheKey();
        material.customProgramCacheKey = () => key + (gradient ? "-split-sky-soft-sun" : "-split-sky");
        material.onBeforeCompile = (shader, engine) => {
          previous(shader, engine);
          if (gradient) {
            shader.uniforms.sunShadowSpan = sunShadowSpan;
            shader.fragmentShader = shader.fragmentShader
              .replace("#include <shadowmap_pars_fragment>", "#include <shadowmap_pars_fragment>\n" + sunShadowFilter)
              .replace("#include <lights_fragment_begin>", T.ShaderChunk.lights_fragment_begin)
              .replace("getShadow( directionalShadowMap", "sunShadow( directionalShadowMap");
          }
          shader.uniforms.skyDiffuse = skyDiffuse;
          shader.uniforms.skyGloss = skyGloss;
          const maps = T.ShaderChunk.lights_fragment_maps
            .replace("iblIrradiance += getIBLIrradiance", "iblIrradiance += skyDiffuse * getIBLIrradiance")
            .replaceAll("radiance += getIBL", "radiance += skyGloss * getIBL")
            .replace("clearcoatRadiance += getIBLRadiance", "clearcoatRadiance += skyGloss * getIBLRadiance");
          shader.fragmentShader =
            "uniform float skyDiffuse,skyGloss;\n" +
            shader.fragmentShader.replace("#include <lights_fragment_maps>", maps);
        };
        material.needsUpdate = true;
      }
    });
  }
  const placeholder = new T.Texture();
  const shell = createAluminumFinishes(placeholder);
  // The satellite model and the architecture share the real sky and the same roughness-dependent IBL.
  shell.satin.envMap = null;
  // Sample the same shader and uniforms as the facade, including live cloud edits.
  const skyScene = environmentSky ? new T.Scene() : null;
  const horizon = skyScene && environmentSky ? buildGradientHorizon(skyScene, environmentSky) : null;
  function refreshSkyEnvironment() {
    if (!skyScene) return;
    const pmrem = new T.PMREMGenerator(renderer);
    const previous = environment;
    environment = pmrem.fromScene(skyScene);
    scene.environment = environment.texture;
    previous?.dispose();
    pmrem.dispose();
  }
  if (!environmentSky) {
    scene.environmentRotation.y = -0.27 * Math.PI * 2;
    new RGBELoader(manager).load("/tower/dusk-1k.hdr", (hdr) => {
      if (!alive) {
        hdr.dispose();
        return;
      }
      const pmrem = new T.PMREMGenerator(renderer);
      environment = pmrem.fromEquirectangular(hdr);
      scene.environment = environment.texture;
      pmrem.dispose();
      hdr.dispose();
      invalidate();
    });
  }
  // A floor sees its own luminaires at a fixed position. Reuse pairs of lights as floors enter view.
  const { left, right, back, front } = towerEnvelope;
  const centerX = (left + right) / 2;
  const emitterWidth = right - left - (front - back);
  const ceiling = Array.from({ length: 14 }, () =>
    new T.RectAreaLight("#ffd5a5", 4.4, gradient ? emitterWidth : 2, gradient ? 0.15 : 0.72),
  );
  const desk = new T.RectAreaLight("#ffe0b1", 6.6, 9.3, 1.75);
  desk.position.set(-1.2, 3.03, 5.26);
  desk.lookAt(-1.2, 0.02, 4.12);
  const porch = new T.RectAreaLight("#ffd29e", 5.5, 5.3, 0.9);
  porch.position.set(0.13, towerRoof + 1.9, -0.64);
  porch.lookAt(0.13, towerRoof, 1.3);
  const uplights = [
    [-10.4, 0.54, 7.6],
    [12.8, 0.58, 4.65],
  ].map(([x, y, z]) => {
    const light = new T.SpotLight("#ffcf88", 38, 8, 0.6, 0.72, 2);
    light.position.set(x, y, z + 1.3);
    light.target.position.set(x, y + 3, z - 0.18);
    scene.add(light, light.target);
    return light;
  });
  scene.add(...ceiling, desk);
  if (!gradient) scene.add(porch);
  let lastHeight = Infinity;
  function update(height: number) {
    if (height === lastHeight) return;
    lastHeight = height;
    const floor = (height - floorY(0)) / pitch;
    const middle = T.MathUtils.clamp(Math.round(floor), 3, towerFloors - 4);
    ceiling.forEach((light, i) => {
      const level = middle + Math.floor(i / 2) - 3,
        y = floorY(level);
      if (gradient) {
        // Approximate the closed diffuser with two long emitters aimed inward.
        const z = i % 2 === 0 ? front - ceilingLightInset : back + ceilingLightInset;
        light.position.set(centerX, floorY(level + 1) - 0.5, z);
        light.lookAt(centerX, y + 0.45, (back + front) / 2);
      } else {
        const bay = (level + (i % 2) * 2) % 3;
        const wardLeft = towerLeftAt(level, false);
        const x = wardLeft + ((bay + 0.5) * (4.57 - wardLeft)) / 3;
        light.position.set(x + 0.2, y + 2.78, -0.08);
        light.lookAt(x - 0.25, y + 0.66, -2.21);
      }
      light.color.set(i % 2 === 0 ? "#ffd19a" : "#ffdfb9");
      light.intensity = settings.wardLights
        ? (i % 2 === 0 ? 11.0 : 6.7) * (1 - T.MathUtils.smoothstep(Math.abs(floor - level), 2.69, 3.5))
        : 0;
    });
  }
  return {
    shell: shell.satin,
    update,
    bindMaterials,
    refreshSkyEnvironment,
    apply(next: TowerLightSettings) {
      settings = next;
      sun.intensity = next.settingSun ? sunStrength : 0;
      sky.intensity = next.skyFill ? (gradient ? 0.65 : 0.43) : 0;
      if (cloudFill) cloudFill.intensity = next.skyFill ? 1.15 : 0;
      scene.environmentIntensity = environmentSky ? 0.83 : gradient ? 0.46 : 0.62;
      skyDiffuse.value = next.skyFill ? 1 : 0;
      skyGloss.value = next.skyReflections ? 1 : 0;
      desk.intensity = next.entranceLights ? 6.6 : 0;
      porch.intensity = next.wardLights ? 5.5 : 0;
      uplights.forEach((light) => {
        light.intensity = next.entranceLights ? 38 : 0;
      });
      const height = lastHeight;
      lastHeight = Infinity;
      if (Number.isFinite(height)) update(height);
    },
    dispose() {
      alive = false;
      scene.environment = null;
      horizon?.dispose();
      environment?.dispose();
      placeholder.dispose();
      shell.dispose();
      sun.shadow.dispose();
    },
  };
}
