import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

import type { DialConfig } from "dialkit/vanilla";
import { createSettingsKit } from "../../settings-kit";

import { paperHalftone } from "./halftone";

const halftoneControls = {
  "dot size (%)": [28, 0, 95, 1],
  "print contrast (%)": [100, 50, 160, 1],
  "black ink gain (%)": [-15, -100, 100, 1],
} satisfies DialConfig;

export function sceneFinishSettings(grain: number) {
  return {
    halftone: false,
    grain: { value: grain },
    dotSize: { value: halftoneControls["dot size (%)"][0] / 100 },
    printContrast: { value: halftoneControls["print contrast (%)"][0] / 100 },
    blackGain: { value: halftoneControls["black ink gain (%)"][0] / 100 },
  };
}
export type SceneFinishSettings = ReturnType<typeof sceneFinishSettings>;

export function createHalftonePanel(settings: SceneFinishSettings, redraw: () => void) {
  const kit = createSettingsKit("CMYK halftone", halftoneControls, "hospital-baked-cmyk");
  kit.subscribe(values => {
    settings.dotSize.value = values["dot size (%)"] / 100;
    settings.printContrast.value = values["print contrast (%)"] / 100;
    settings.blackGain.value = values["black ink gain (%)"] / 100;
    redraw();
  });
  return kit;
}

export function createSceneFinish(settings: SceneFinishSettings) {
  // Sample the finished sRGB canvas separately from the ungraded architecture cache.
  let composite: T.FramebufferTexture | undefined;
  const image = { value: null as T.Texture | null };
  const material = new T.ShaderMaterial({
    uniforms: { composite: image, grain: settings.grain },
    depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 st; void main() { st = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform sampler2D composite;
      uniform float grain;
      varying vec2 st;

      // Two independent noise samples produce fine monochrome grain with few extremes.
      // Anchor it to framebuffer pixels so a paused frame stays completely still.
      uint hash(uint x) {
        x ^= x >> 16u;
        x *= 0x7feb352du;
        x ^= x >> 15u;
        x *= 0x846ca68bu;
        return x ^ (x >> 16u);
      }
      void main() {
        uvec2 pixel = uvec2(gl_FragCoord.xy);
        uint bits = hash(pixel.x + pixel.y * 0x9e3779b9u);
        float noise = (float(bits & 65535u) - float(bits >> 16u)) / 65535.0;
        vec4 scene = texture2D(composite, st);
        gl_FragColor = vec4(scene.rgb + vec3(noise * grain * 0.15), scene.a);
      }`,
  });
  const print = paperHalftone(settings, image);
  const quad = new FullScreenQuad(material);
  return {
    render(renderer: T.WebGLRenderer, size: T.Vector2) {
      if (settings.grain.value === 0 && !settings.halftone) return;
      if (!composite || composite.image.width !== size.x || composite.image.height !== size.y) {
        composite?.dispose();
        composite = new T.FramebufferTexture(size.x, size.y);
        image.value = composite;
      }
      renderer.copyFramebufferToTexture(composite);
      print.uniforms.u_imageAspectRatio.value = size.x / size.y;
      quad.material = settings.halftone ? print : material;
      quad.render(renderer);
    },
    dispose() {
      quad.dispose();
      print.dispose();
      material.dispose();
      composite?.dispose();
    },
  };
}
