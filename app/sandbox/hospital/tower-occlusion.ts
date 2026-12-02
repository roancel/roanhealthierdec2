import * as T from "three";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";

// Cache screen-space occlusion for static solids only. Moving robots still render at native
// resolution and never inherit silhouettes from a previous animation frame.
export function towerOcclusion(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  root: T.Group,
) {
  const pass = new GTAOPass(scene, camera, 1, 1);
  pass.output = GTAOPass.OUTPUT.Off;
  pass.updateGtaoMaterial({ radius: 1.12, thickness: 1.48, samples: 16, scale: 1.35, distanceFallOff: 0.78 });
  pass.updatePdMaterial({ radius: 4, samples: 12, rings: 2, depthPhi: 1.1 });
  const applied = new WeakSet<T.Material>();
  const ao = { value: pass.gtaoMap },
    enabled = { value: 1 },
    eye = { value: new T.Vector3() },
    viewport = { value: new T.Vector2() };
  let dirty = true;
  const lastView = new T.Matrix4(),
    lastLens = new T.Matrix4();
  function register(material: T.MeshStandardMaterial) {
    if (applied.has(material)) return;
    applied.add(material);
    const previous = material.onBeforeCompile.bind(material),
      key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + "-gtao";
    material.onBeforeCompile = (shader, engine) => {
      previous(shader, engine);
      Object.assign(shader.uniforms, { towerAO: ao, aoEnabled: enabled, aoEye: eye, aoViewport: viewport });
      shader.fragmentShader =
        `uniform sampler2D towerAO; uniform float aoEnabled;
        uniform vec2 aoViewport; uniform vec3 aoEye;\n` +
        shader.fragmentShader.replace(
          "#include <aomap_fragment>",
          `
        #include <aomap_fragment>
        if(aoEnabled>.5 && distance(cameraPosition,aoEye)<.001) {
          float cavity=clamp(texture2D(towerAO,gl_FragCoord.xy/aoViewport).r,.17,1.);
          reflectedLight.indirectDiffuse*=cavity;
          reflectedLight.indirectSpecular*=mix(.30,1.,cavity);
          reflectedLight.directDiffuse*=mix(.72,1.,cavity);
        }
      `,
        );
    };
    material.needsUpdate = true;
  }
  return {
    enable(on: boolean) {
      enabled.value = on ? 1 : 0;
      dirty = true;
    },
    invalidate() {
      dirty = true;
    },
    render() {
      if (!enabled.value) return;
      camera.updateMatrixWorld();
      if (!dirty && lastView.equals(camera.matrixWorld) && lastLens.equals(camera.projectionMatrix)) return;
      const target = renderer.getRenderTarget(),
        wasAuto = renderer.shadowMap.autoUpdate,
        needs = renderer.shadowMap.needsUpdate;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = false;
      const hidden: T.Object3D[] = [];
      for (const obj of scene.children)
        if (obj !== root && obj.visible) {
          obj.visible = false;
          hidden.push(obj);
        }
      root.traverse((obj) => {
        if (!(obj instanceof T.Mesh) || !obj.visible) return;
        const mat = obj.material;
        if (!(mat instanceof T.MeshStandardMaterial) || mat.transparent || mat.alphaTest > 0.01) {
          obj.visible = false;
          hidden.push(obj);
        } else register(mat);
      });
      renderer.getDrawingBufferSize(viewport.value);
      const w = Math.max(1, Math.round(viewport.value.x * 0.5)),
        h = Math.max(1, Math.round(viewport.value.y * 0.5));
      if (pass.width !== w || pass.height !== h) pass.setSize(w, h);
      try {
        // OUTPUT.Off leaves the denoised map in the pass' own target.
        pass.render(renderer, pass.gtaoRenderTarget, pass.pdRenderTarget, 0, false);
      } finally {
        for (const obj of hidden) obj.visible = true;
        renderer.setRenderTarget(target);
        renderer.shadowMap.autoUpdate = wasAuto;
        renderer.shadowMap.needsUpdate = needs;
      }
      eye.value.copy(camera.position);
      lastView.copy(camera.matrixWorld);
      lastLens.copy(camera.projectionMatrix);
      dirty = false;
    },
    dispose() {
      pass.dispose();
      // r170's pass leaves these two shader materials owned by the caller.
      pass.gtaoMaterial.dispose();
      pass.blendMaterial.dispose();
    },
  };
}
