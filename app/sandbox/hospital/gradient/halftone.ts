import * as T from "three";
import { HalftoneCmykTypes, halftoneCmykFragmentShader } from "@paper-design/shaders";
import type { SceneFinishSettings } from "./scene-finish";

// Run Paper's image filter directly against the live framebuffer in the same WebGL context.
export function paperHalftone(settings: SceneFinishSettings, image: T.IUniform<T.Texture | null>) {
  return new T.RawShaderMaterial({
    glslVersion: T.GLSL3,
    depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: {
      u_image: image, u_imageAspectRatio: { value: 1 },
      u_size: settings.dotSize, u_contrast: settings.printContrast, u_softness: { value: 0.8 },
      u_colorBack: { value: [0.985, 0.98, 0.957, 1] },
      u_colorC: { value: [0, 0.70, 1, 1] }, u_colorM: { value: [0.99, 0.31, 0.62, 1] },
      u_colorY: { value: [1, 0.85, 0, 1] }, u_colorK: { value: [0.137, 0.122, 0.125, 1] },
      u_type: { value: HalftoneCmykTypes.ink },
      u_gainK: settings.blackGain, u_gainC: { value: 0.3 }, u_gainM: { value: 0 }, u_gainY: { value: 0.2 },
      u_floodC: { value: 0.08 }, u_floodM: { value: 0 }, u_floodY: { value: 0 }, u_floodK: { value: 0 },
      u_grainSize: { value: 0.5 }, u_grainMixer: { value: 0 }, u_grainOverlay: settings.grain,
      u_gridNoise: { value: 0 }, u_noiseTexture: { value: null },
    },
    vertexShader: `in vec3 position; in vec2 uv; out vec2 v_imageUV;
      void main() { v_imageUV = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    // Three supplies the GLSL version directive.
    fragmentShader: halftoneCmykFragmentShader.replace(/^#version 300 es\s*/, ""),
  });
}
