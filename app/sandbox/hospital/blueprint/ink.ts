import { ShaderMaterial } from "three";

// Each box face already has unit-square UVs. Stroke its four edges in screen
// space so zoom reveals the wards without introducing triangle diagonals.
export function createInkMaterial() {
  return new ShaderMaterial({
    vertexShader: `
      varying vec2 faceUv;
      varying vec3 paper;
      varying float depthWeight;
      void main() {
        faceUv = uv;
        paper = instanceColor;
        depthWeight = smoothstep(-2.8, 4.5, instanceMatrix[3].z);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      varying vec2 faceUv;
      varying vec3 paper;
      varying float depthWeight;
      void main() {
        vec2 edge = min(faceUv, 1. - faceUv) / max(fwidth(faceUv), vec2(0.00001));
        float weight = mix(0.52, 1.05, depthWeight);
        float stroke = 1. - smoothstep(weight - 0.5, weight + 0.5, min(edge.x, edge.y));
        gl_FragColor = vec4(mix(paper, vec3(0.), stroke), 1.);
        #include <colorspace_fragment>
      }
    `,
  });
}
