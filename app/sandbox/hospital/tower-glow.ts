import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Blur only the light emitted by visible fixtures. Keep every architectural edge and
// the DOM typography at the native antialiased resolution.
export function fixtureGlow(root: T.Group) {
  const source = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false });
  const horizontal = source.clone();
  const radiance = new T.Color(1, 0.63, 0.33);
  const mask = new T.ShaderMaterial({
    uniforms: { opaqueDepth: { value: null }, size: { value: new T.Vector2() }, radiance: { value: radiance } },
    vertexShader: `void main(){gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D opaqueDepth;uniform vec2 size;uniform vec3 radiance;
      void main(){float z=texture2D(opaqueDepth,gl_FragCoord.xy/size).r;
        if(gl_FragCoord.z>z+max(.000025,fwidth(gl_FragCoord.z)))discard;
        gl_FragColor=vec4(radiance,1.);}`,
  });
  mask.onBeforeRender = (_renderer, _scene, _camera, _geometry, object) => {
    if (object instanceof T.Mesh) {
      mask.uniforms.radiance.value = object.material.userData.glowColor ?? radiance;
      mask.uniformsNeedUpdate = true;
    }
  };
  const quad = new FullScreenQuad();
  const filter = new T.ShaderMaterial({
    uniforms: {
      lights: { value: source.texture },
      direction: { value: new T.Vector2() },
      outputGlow: { value: 0 },
    },
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    transparent: true,
    vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `uniform sampler2D lights;uniform vec2 direction;uniform float outputGlow;varying vec2 st;
      void main(){vec3 c=texture2D(lights,st).rgb*.227027;
        c+=(texture2D(lights,st+1.384615*direction).rgb+texture2D(lights,st-1.384615*direction).rgb)*.316216;
        c+=(texture2D(lights,st+3.230769*direction).rgb+texture2D(lights,st-3.230769*direction).rgb)*.070270;
        gl_FragColor=vec4(mix(c,1.-exp(-c*.55),outputGlow),1.);}`,
  });
  const lamps: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[] = [];
  root.traverse((obj) => {
    if (obj instanceof T.Mesh && obj.material.userData.fixture) {
      obj.layers.enable(3);
      lamps.push(obj);
    }
  });
  return {
    render(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.Camera, depth: T.DepthTexture, size: T.Vector2) {
      const w = Math.max(1, Math.ceil(size.x * 0.33)),
        h = Math.max(1, Math.ceil(size.y * 0.33));
      source.setSize(w, h);
      horizontal.setSize(w, h);
      mask.uniforms.opaqueDepth.value = depth;
      mask.uniforms.size.value.set(w, h);
      const original = camera.layers.mask,
        auto = renderer.autoClear;
      const hidden = lamps.filter((lamp) => lamp.material.emissiveIntensity === 0);
      hidden.forEach((lamp) => {
        lamp.visible = false;
      });
      try {
        renderer.autoClear = true;
        camera.layers.set(3);
        scene.overrideMaterial = mask;
        renderer.setRenderTarget(source);
        renderer.render(scene, camera);
        scene.overrideMaterial = null;
        quad.material = filter;
        filter.blending = T.NoBlending;
        filter.uniforms.lights.value = source.texture;
        filter.uniforms.direction.value.set(2.2 / w, 0);
        filter.uniforms.outputGlow.value = 0;
        renderer.setRenderTarget(horizontal);
        quad.render(renderer);
        filter.blending = T.AdditiveBlending;
        filter.uniforms.lights.value = horizontal.texture;
        filter.uniforms.direction.value.set(0, 2.2 / h);
        filter.uniforms.outputGlow.value = 1;
        renderer.autoClear = false;
        renderer.setRenderTarget(null);
        quad.render(renderer);
      } finally {
        scene.overrideMaterial = null;
        hidden.forEach((lamp) => {
          lamp.visible = true;
        });
        camera.layers.mask = original;
        renderer.autoClear = auto;
        renderer.setRenderTarget(null);
      }
    },
    dispose() {
      source.dispose();
      horizontal.dispose();
      mask.dispose();
      filter.dispose();
      quad.dispose();
    },
  };
}
