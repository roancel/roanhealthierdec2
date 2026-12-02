import * as T from "three";
import { createHalftonePanel, sceneFinishSettings } from "../scene-finish";
import type { DialConfig } from "dialkit/vanilla";
import { createSettingsKit } from "../../../settings-kit";

const controls = {
  "cloud seed": [2, 0, 3, 1],
  "cloud brightness (%)": [94, 0, 100, 1],
  "cloud blur (%)": [0, 0, 100, 1],
  "glass sky reflection (%)": [91, 0, 300, 1],
  "interior saturation (%)": [160, 0, 200, 1],
} satisfies DialConfig;

const finishControls = {
  halftone: false,
  "film grain (%)": [0, 0, 100, 1],
} satisfies DialConfig;

function configureClouds(clouds: T.Texture) {
  // Filter coverage-weighted sRGB, then decode after unpremultiplying in the
  // shader. Transparent texels won't darken the edges of a blurred cloud.
  clouds.colorSpace = T.NoColorSpace;
  clouds.premultiplyAlpha = true;
  clouds.wrapS = T.RepeatWrapping;
  return clouds;
}

function cloudUrl(seed: number) {
  return `/tower/cloud-studies/baked-cumulus${seed === 0 ? "" : `-${seed}`}.webp`;
}

export function createBakedStudy(manager: T.LoadingManager, sceneFinishes = false) {
  let activeSeed = controls["cloud seed"][0];
  let requestedSeed = activeSeed;
  let disposed = false;
  const bakedCumulus = { value: configureClouds(new T.TextureLoader(manager).load(cloudUrl(activeSeed))) };
  // Edits refresh the reflection probes through invalidate, independently of scene startup.
  const variantLoader = new T.TextureLoader();
  const shadowLift = { value: controls["cloud brightness (%)"][0] / 100 };
  const cloudBlur = { value: controls["cloud blur (%)"][0] / 100 };
  const glassReflection = { value: controls["glass sky reflection (%)"][0] / 100 };
  const interiorSaturation = { value: controls["interior saturation (%)"][0] / 100 };
  const finish = sceneFinishes ? sceneFinishSettings(finishControls["film grain (%)"][0] / 100) : undefined;
  return {
    finish,
    illuminatesTower: true,
    glassReflection,
    interiorSaturation,
    uniforms: { bakedCumulus, shadowLift, cloudBlur },
    connectControls(invalidate: (skyChanged: boolean) => void) {
      const panel = { ...controls, ...(sceneFinishes ? finishControls : {}) };
      const kit = createSettingsKit("Baked cumulus", panel, "hospital-baked-cumulus", true);
      let halftonePanel: ReturnType<typeof createHalftonePanel> | undefined;
      kit.subscribe(values => {
        const seed = values["cloud seed"];
        if (seed !== requestedSeed) {
          requestedSeed = seed;
          if (seed !== activeSeed) {
            variantLoader.load(cloudUrl(seed), texture => {
              if (disposed || seed !== requestedSeed || seed === activeSeed) {
                texture.dispose();
                return;
              }
              bakedCumulus.value.dispose();
              bakedCumulus.value = configureClouds(texture);
              activeSeed = seed;
              invalidate(true);
            }, undefined, () => {
              if (!disposed && seed === requestedSeed) kit.setValue("cloud seed", activeSeed);
            });
          }
        }
        const brightness = values["cloud brightness (%)"] / 100;
        const blur = values["cloud blur (%)"] / 100;
        const saturation = values["interior saturation (%)"] / 100;
        if (finish) {
          finish.grain.value = Number(values["film grain (%)"]) / 100;
          finish.halftone = Boolean(values.halftone);
          if (finish.halftone && !halftonePanel) {
            halftonePanel = createHalftonePanel(finish, () => invalidate(false));
          } else if (!finish.halftone && halftonePanel) {
            halftonePanel.destroy();
            halftonePanel = undefined;
          }
        }
        const skyChanged = brightness !== shadowLift.value || blur !== cloudBlur.value;
        shadowLift.value = brightness;
        cloudBlur.value = blur;
        glassReflection.value = values["glass sky reflection (%)"] / 100;
        interiorSaturation.value = saturation;
        invalidate(skyChanged);
      });
      return { destroy() { halftonePanel?.destroy(); kit.destroy(); } };
    },
    shader: `
      uniform sampler2D bakedCumulus;
      uniform float shadowLift, cloudBlur;
      vec4 sampleBakedCloud(vec2 uv) {
        if (cloudBlur <= 0.0) return texture2D(bakedCumulus, uv);

        // Blur in panorama space so a cloud and its reflection stay in focus together.
        vec2 size = vec2(textureSize(bakedCumulus, 0));
        float radius = 48.0 * cloudBlur * cloudBlur;
        vec2 stepUV = vec2(radius) / size;
        float lod = log2(max(radius, 1.0));
        vec4 sum = vec4(0.0);
        for (int y = -1; y <= 1; ++y) {
          for (int x = -1; x <= 1; ++x) {
            float weight = (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0);
            sum += weight * textureLod(bakedCumulus, uv + vec2(x, y) * stepUV, lod);
          }
        }
        return sum / 16.0;
      }
      vec3 sampleStudySky(vec3 direction, vec3 clearSky) {
        vec3 d = normalize(direction);
        vec2 st = vec2(0.5 + atan(d.x, -d.z) * 0.1591549431,
                       0.5 + asin(clamp(d.y, -1.0, 1.0)) * 0.3183098862);
        vec4 cloud = sampleBakedCloud(st);
        // Undo the bake's half exposure, then fill the shadows up toward white.
        vec3 color = cloud.rgb / max(cloud.a, 0.0001);
        vec3 light = sRGBTransferEOTF(vec4(color, 1.0)).rgb * 2.0;
        light += shadowLift * max(vec3(1.0) - light, vec3(0.0));
        return mix(clearSky, light, cloud.a);
      }
    `,
    dispose() {
      disposed = true;
      bakedCumulus.value.dispose();
    },
  };
}
