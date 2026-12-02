import * as T from "three";
import type { GradientSky } from "./gradient/sky";

// Use the actual neighborhood on either side of the pane. Three height samples let the
// horizon descend through the reflections as the camera travels down the building.
export function createTowerGlass(sky: GradientSky | null) {
  const heights = [3.8, 21.8, 42.2];
  const targets = heights.map(
    () =>
      new T.WebGLCubeRenderTarget(256, {
        type: T.HalfFloatType,
        generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter,
      }),
  );
  const gain = { value: 1 };
  function pane(absorption: string, density: number, exteriorSky?: GradientSky) {
    return new T.ShaderMaterial({
      transparent: true,
      toneMapped: !exteriorSky,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      uniforms: {
        ...(exteriorSky?.uniforms ?? {
          low: { value: targets[0].texture },
          middle: { value: targets[1].texture },
          high: { value: targets[2].texture },
        }),
        gain,
        glassReflection: exteriorSky?.glassReflection ?? { value: 1 },
        density: { value: density },
        tint: { value: new T.Color(absorption) },
      },
      vertexShader: `varying vec3 p,n;varying vec2 st;
        void main(){
          vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
          p=world.xyz;n=normalize(mat3(modelMatrix*instanceMatrix)*normal);st=uv;
          gl_Position=projectionMatrix*viewMatrix*world;
        }`,
      fragmentShader: `
        ${exteriorSky ? exteriorSky.shader : "uniform samplerCube low,middle,high;"}
        uniform vec3 tint;uniform float gain,density,glassReflection;varying vec3 p,n;varying vec2 st;
        void main(){
          vec3 eye=normalize(cameraPosition-p),face=normalize(n);
          if(dot(eye,face)<0.)face=-face;
          float ndv=max(dot(eye,face),0.);
          // Slight bow in a laminated pane bends reflections at the perimeter.
          vec2 bevel=(st-.5)*(.003+.007*pow(max(abs(st.x-.5),abs(st.y-.5))*2.,5.));
          vec3 r=reflect(-eye,normalize(face+vec3(bevel.x,bevel.y,0.)));
          ${exteriorSky ? "vec3 rgb = sampleSky(r);" : `vec3 rgb;
          if(p.y<21.8)rgb=mix(textureCube(low,r).rgb,textureCube(middle,r).rgb,smoothstep(3.8,21.8,p.y));
          else rgb=mix(textureCube(middle,r).rgb,textureCube(high,r).rgb,smoothstep(21.8,42.2,p.y));`}
          float f0 = ${exteriorSky?.illuminatesTower ? "0.145" : "0.082"};
          float fresnel=clamp((f0+(1.-f0)*pow(1.-ndv,5.))*gain*glassReflection,0.,1.);
          float absorption=density*(1.+.34*(1.-ndv));
          float alpha=fresnel+(1.-fresnel)*absorption;
          vec3 surface=(rgb*fresnel+tint*absorption*(1.-fresnel))/max(.001,alpha);
          gl_FragColor=vec4(surface,alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
  }
  const clear = sky ? pane("#a09f96", 0.062) : pane("#668182", 0.036),
    solar = pane("#24434b", 0.17),
    railing = pane("#587b78", 0.02);
  const exterior = sky ? pane(sky.illuminatesTower ? "#8ec8e3" : "#9ba7b1", 0.045, sky) : clear;
  const panes = sky ? [clear, solar, railing, exterior] : [clear, solar, railing];
  let captured = false;
  let local: T.WebGLRenderTarget | undefined;
  let metals: T.MeshStandardMaterial[] = [];
  function capture(renderer: T.WebGLRenderer, scene: T.Scene, finishedMetals: T.MeshStandardMaterial[], refresh = false) {
    if (captured && !refresh) return;
    captured = true;
    const hidden: T.Object3D[] = [];
    scene.traverse((obj) => {
      if (
        obj instanceof T.Mesh &&
        obj.visible &&
        (panes.includes(obj.material) || obj.material.transmission > 0 || obj.userData.planarReflection)
      ) {
        hidden.push(obj);
        obj.visible = false;
      }
    });
    const auto = renderer.shadowMap.autoUpdate,
      request = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = false;
    try {
      targets.forEach((target, i) => {
        const probe = new T.CubeCamera(0.25, 1400, target);
        probe.position.set(-0.85, heights[i], 2.28);
        probe.update(renderer, scene);
      });
      const pmrem = new T.PMREMGenerator(renderer);
      local = pmrem.fromCubemap(targets[1].texture, local);
      pmrem.dispose();
      metals = finishedMetals;
      for (const m of metals) {
        m.envMap = local.texture;
        m.envMapIntensity = gain.value;
        m.needsUpdate = true;
      }
    } finally {
      hidden.forEach((obj) => (obj.visible = true));
      renderer.shadowMap.autoUpdate = auto;
      renderer.shadowMap.needsUpdate = request;
    }
  }
  return {
    clear,
    solar,
    railing,
    exterior,
    panes,
    capture,
    set(on: boolean) {
      gain.value = on ? 1 : 0;
      metals.forEach((m) => {
        m.envMapIntensity = gain.value;
      });
    },
    dispose() {
      local?.dispose();
      targets.forEach((target) => target.dispose());
    },
  };
}
