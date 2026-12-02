import * as THREE from "three";
import { studyDaylight } from "../hospital/gradient/clouds/daylight";

export const CLEAR_SKY_SHADER_GLSL = /* glsl */ `
${studyDaylight}

vec3 sampleClearSkyDir(vec3 direction) {
  return studyDaylightBlue(normalize(direction));
}
`;

export interface SkyBackdropHandle {
  mesh: THREE.Mesh;
  dispose: () => void;
}

/**
 * Builds the cloudless bright blue daylight sky gradient skybox in linear HDR space,
 * matching Baked Cumulus Tower's daylight blue ramp (#00a3ec -> #64cafb -> #bbdef5).
 */
export function createSkyBackdrop(): SkyBackdropHandle {
  const geometry = new THREE.BoxGeometry(2, 2, 2);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
    dithering: true,
    vertexShader: /* glsl */ `
      varying vec3 vRay;
      void main() {
        vRay = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = clip.xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <dithering_pars_fragment>
      varying vec3 vRay;

      ${CLEAR_SKY_SHADER_GLSL}

      void main() {
        vec3 skyLin = sampleClearSkyDir(vRay);
        // Gentle linear lift so NeutralToneMapping in OutputPass preserves crisp vivid daylight sky blue.
        gl_FragColor = vec4(skyLin * 1.12, 1.0);
        #include <dithering_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "Clear daylight sky";
  mesh.frustumCulled = false;
  mesh.renderOrder = -20;

  return {
    mesh,
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
