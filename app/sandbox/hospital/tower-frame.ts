import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

import { createSceneFinish } from "./gradient/scene-finish";
import type { GradientSky } from "./gradient/sky";
import { fixtureGlow } from "./tower-glow";

export const trafficLayer = 1;
const glassLayer = 2;

// Cache the native, antialiased color frame and static opaque depth. Traffic still moves
// in world space, writes depth and passes behind real columns and laminated glass.
export function createTowerFrame(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.Camera,
  root: T.Group,
  panes: T.Material[],
  refractTraffic = false,
  finishSettings?: GradientSky["finish"],
) {
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    depthBuffer: true,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
    generateMipmaps: false,
  });
  const depthMaterial = new T.MeshDepthMaterial({ colorWrite: false });
  let image = new T.FramebufferTexture(1, 1);
  const screenMaterial = new T.ShaderMaterial({
    uniforms: { base: { value: image }, depth: { value: target.depthTexture } },
    depthFunc: T.AlwaysDepth,
    depthTest: true,
    depthWrite: true,
    toneMapped: false,
    vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `uniform sampler2D base,depth;varying vec2 st;
      void main(){gl_FragColor=texture2D(base,st);gl_FragDepth=texture2D(depth,st).r;}`,
  });
  const finish = finishSettings && createSceneFinish(finishSettings);
  const screen = new FullScreenQuad(screenMaterial);
  const view = new T.Matrix4(),
    lens = new T.Matrix4(),
    size = new T.Vector2();
  let dirty = true,
    glowEnabled = true;
  const glow = fixtureGlow(root);
  const lightMask: T.Light[] = [];
  scene.traverse((o) => {
    if (o instanceof T.Light) {
      o.layers.enable(trafficLayer);
      lightMask.push(o);
    }
  });
  root.traverse((o) => {
    if (o instanceof T.Mesh && panes.includes(o.material)) o.layers.enable(glassLayer);
  });
  for (const m of panes) {
    m.stencilRef = 1;
    m.stencilFunc = T.EqualStencilFunc;
    m.stencilWriteMask = 0;
  }
  const invisible: T.Object3D[] = [];
  const originals = new Map<T.Mesh, T.Material>();
  const cutouts = new Map<T.Material, T.MeshDepthMaterial>();
  function cacheDepth() {
    // Glass is composited after the robots. The distant district cannot occlude them.
    for (const obj of scene.children)
      if (obj !== root && obj.visible) {
        obj.visible = false;
        invisible.push(obj);
      }
    root.traverse((obj) => {
      if (!(obj instanceof T.Mesh) || !obj.visible) return;
      const material = obj.material;
      if (material.transparent) {
        obj.visible = false;
        invisible.push(obj);
        return;
      }
      originals.set(obj, material);
      if (material.alphaTest > 0.01) {
        let cutout = cutouts.get(material);
        if (!cutout) {
          cutout = new T.MeshDepthMaterial({
            colorWrite: false,
            map: material.map,
            alphaMap: material.alphaMap,
            alphaTest: material.alphaTest,
            side: material.side,
          });
          cutouts.set(material, cutout);
        }
        obj.material = cutout;
      } else obj.material = depthMaterial;
    });
    const needsShadow = renderer.shadowMap.needsUpdate;

    try {
      renderer.setRenderTarget(target);
      renderer.shadowMap.needsUpdate = false;
      renderer.render(scene, camera);
    } finally {
      for (const [mesh, material] of originals) mesh.material = material;
      originals.clear();
      invisible.forEach((o) => {
        o.visible = true;
      });
      invisible.length = 0;
      renderer.shadowMap.needsUpdate = needsShadow;
      renderer.setRenderTarget(null);
    }
  }
  return {
    invalidate() {
      dirty = true;
    },
    setGlow(on: boolean) {
      glowEnabled = on;
      dirty = true;
    },
    render() {
      camera.updateMatrixWorld();
      renderer.getDrawingBufferSize(size);
      if (size.x !== target.width || size.y !== target.height) {
        image.dispose();
        image = new T.FramebufferTexture(size.x, size.y);
        screenMaterial.uniforms.base.value = image;
        target.setSize(size.x, size.y);
        dirty = true;
      }
      // Asset loads can request a shadow bake between animation frames. Draw the
      // architecture first so the traffic-only pass can't replace its shadow map.
      const refresh = dirty || renderer.shadowMap.needsUpdate ||
        !view.equals(camera.matrixWorld) || !lens.equals(camera.projectionMatrix);
      const auto = renderer.autoClear,
        mask = camera.layers.mask;
      try {
        renderer.autoClear = true;
        if (refresh || refractTraffic) {
          camera.layers.set(0);
          // Moving figures must be in the transmission pass to appear blurred through the slabs.
          if (refractTraffic) camera.layers.enable(trafficLayer);
          renderer.render(scene, camera);
          if (refresh) cacheDepth();
          if (glowEnabled) glow.render(renderer, scene, camera, target.depthTexture!, size);
          if (!refractTraffic) renderer.copyFramebufferToTexture(image);
          view.copy(camera.matrixWorld);
          lens.copy(camera.projectionMatrix);
          dirty = false;
        } else screen.render(renderer);
        if (refractTraffic) return;
        renderer.autoClear = false;
        camera.layers.set(trafficLayer);
        renderer.render(scene, camera);
        // Only repaint the glass pixels covered by a visible moving object.
        for (const m of panes) m.stencilWrite = true;
        camera.layers.set(glassLayer);
        renderer.render(scene, camera);
        finish?.render(renderer, size);
      } finally {
        for (const m of panes) m.stencilWrite = false;
        camera.layers.mask = mask;
        renderer.autoClear = auto;
      }
    },
    dispose() {
      lightMask.forEach((o) => o.layers.disable(trafficLayer));
      cutouts.forEach((m) => m.dispose());
      finish?.dispose();
      glow.dispose();
      screen.dispose();
      screenMaterial.dispose();
      image.dispose();
      depthMaterial.dispose();
      target.dispose();
    },
  };
}
