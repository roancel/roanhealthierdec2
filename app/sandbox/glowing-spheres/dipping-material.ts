import * as THREE from "three";
import type { LampPalette } from "./palettes";
import { MAX_PEER_SPHERES, SHARED_PATTERN_GLSL } from "./pattern-shader";

export { MAX_PEER_SPHERES };

export type SpherePatternMode =
  | "Rich gradient"
  | "Geometric mosaic"
  | "Vertical stripes"
  | "Six-pole rings"
  | "Mixed arrangements"
  | "Graphic circles"
  | "Hemisphere & quarters"
  | "Dipped stripes";

export function patternModeToIndex(mode: SpherePatternMode): number {
  if (mode === "Mixed arrangements") return 0;
  if (mode === "Graphic circles") return 1;
  if (mode === "Hemisphere & quarters") return 2;
  if (mode === "Six-pole rings") return 4;
  if (mode === "Vertical stripes") return 5;
  if (mode === "Geometric mosaic") return 6;
  if (mode === "Rich gradient") return 7;
  return 3;
}

export interface PeerReflectionState {
  /** World-space (x, y, z, radius); radius <= 0 marks a hidden slot */
  spheres: THREE.Vector4[];
  /** World-space local +Y axis of each sphere */
  upAxes: THREE.Vector3[];
  /** World-space local +X axis of each sphere (reconstructs full 3D rolled local space) */
  rightAxes: THREE.Vector3[];
  /** Per-sphere pattern seed (negative marks pure opal-white head mode) */
  seeds: number[];
  baseColors: THREE.Color[];
  band1Colors: THREE.Color[];
  band2Colors: THREE.Color[];
  band3Colors: THREE.Color[];
}

export function createPeerReflectionState(): PeerReflectionState {
  return {
    spheres: Array.from({ length: MAX_PEER_SPHERES }, () => new THREE.Vector4(0, -100, 0, 0)),
    upAxes: Array.from({ length: MAX_PEER_SPHERES }, () => new THREE.Vector3(0, 1, 0)),
    rightAxes: Array.from({ length: MAX_PEER_SPHERES }, () => new THREE.Vector3(1, 0, 0)),
    seeds: Array.from({ length: MAX_PEER_SPHERES }, (_, i) => i + 1),
    baseColors: Array.from({ length: MAX_PEER_SPHERES }, () => new THREE.Color("#ffffff")),
    band1Colors: Array.from({ length: MAX_PEER_SPHERES }, () => new THREE.Color("#ffffff")),
    band2Colors: Array.from({ length: MAX_PEER_SPHERES }, () => new THREE.Color("#888888")),
    band3Colors: Array.from({ length: MAX_PEER_SPHERES }, () => new THREE.Color("#222222")),
  };
}

export interface DippingUniforms {
  uBaseColor: { value: THREE.Color };
  uBand1Color: { value: THREE.Color };
  uBand2Color: { value: THREE.Color };
  uBand3Color: { value: THREE.Color };
  uGlow: { value: number };
  uContrast: { value: number };
  uLayerGradient: { value: number };
  uWarmth: { value: number };
  uEdgeSoftness: { value: number };
  uArtisanal: { value: number };
  uBandShift: { value: number };
  uHeadBoost: { value: number };
  uIsHead: { value: number };
  uPatternMode: { value: number };
  uPatternSeed: { value: number };
  uPatternTime: { value: number };
  uPatternFlow: { value: number };
  uFixedTopCap: { value: number };
  uGradientEase: { value: THREE.Vector4 };
  uGradientStops: { value: THREE.Vector4 };
  uGradientStyle: { value: THREE.Vector4 };
  uSolidOpal: { value: number };
  uSceneBg: { value: THREE.Color };
  uBgLuminance: { value: number };
  uSelfIndex: { value: number };
  uPeerReflection: { value: number };
  uPeerSpheres: { value: THREE.Vector4[] };
  uPeerUpAxes: { value: THREE.Vector3[] };
  uPeerRightAxes: { value: THREE.Vector3[] };
  uPeerSeeds: { value: number[] };
  uPeerBaseColors: { value: THREE.Color[] };
  uPeerBand1Colors: { value: THREE.Color[] };
  uPeerBand2Colors: { value: THREE.Color[] };
  uPeerBand3Colors: { value: THREE.Color[] };
}

export interface DippingMaterialHandle {
  material: THREE.MeshPhysicalMaterial;
  uniforms: DippingUniforms;
  applyPalette: (palette: LampPalette) => void;
  dispose: () => void;
}

/**
 * Blown-glass illuminated lamp material supporting three seamless 3D surface patterns:
 * - Graphic circles (0): randomized big overlapping translucent circular glazes
 * - Hemisphere & quarters (1): mix-and-match 1 hemisphere + 2 quarter-sphere color blocks
 * - Dipped stripes (2): classic concentric horizontal bands
 *
 * Renders a zero-specular inner painted layer under an ultra-smooth dielectric clearcoat
 * glass shell with real-time analytical ray-traced reflections of neighboring Spheros.
 */
export function createDippingMaterial(
  palette: LampPalette,
  envMap: THREE.Texture,
  peerState: PeerReflectionState,
  selfIndex: number,
  options: { isHead?: boolean; seed?: number } = {},
): DippingMaterialHandle {
  const isHead = options.isHead ?? false;
  const uniforms: DippingUniforms = {
    uBaseColor: { value: new THREE.Color(palette.base) },
    uBand1Color: { value: new THREE.Color(palette.band1) },
    uBand2Color: { value: new THREE.Color(palette.band2) },
    uBand3Color: { value: new THREE.Color(palette.band3) },
    uGlow: { value: 1.12 },
    uContrast: { value: 1.0 },
    uLayerGradient: { value: 1.0 },
    uWarmth: { value: 0.45 },
    uEdgeSoftness: { value: 0.0035 },
    uArtisanal: { value: 0.35 },
    uBandShift: { value: isHead ? 0.02 : 0.0 },
    uHeadBoost: { value: isHead ? 1.03 : 1.0 },
    uIsHead: { value: isHead ? 1.0 : 0.0 },
    uPatternMode: { value: 0 },
    uPatternSeed: { value: options.seed ?? selfIndex + 1 },
    uPatternTime: { value: 0 },
    uPatternFlow: { value: 1 },
    uFixedTopCap: { value: 1 },
    uGradientEase: { value: new THREE.Vector4(0.28, 0.14, 0.72, 0.86) },
    uGradientStops: { value: new THREE.Vector4(0.34, 0.67, 0.48, 0.62) },
    uGradientStyle: { value: new THREE.Vector4(0.19, 0.0, -0.04, 0.24) },
    uSolidOpal: { value: 0 },
    uSceneBg: { value: new THREE.Color("#1b1b21") },
    uBgLuminance: { value: 0.015 },
    uSelfIndex: { value: selfIndex },
    uPeerReflection: { value: 1.0 },
    uPeerSpheres: { value: peerState.spheres },
    uPeerUpAxes: { value: peerState.upAxes },
    uPeerRightAxes: { value: peerState.rightAxes },
    uPeerSeeds: { value: peerState.seeds },
    uPeerBaseColors: { value: peerState.baseColors },
    uPeerBand1Colors: { value: peerState.band1Colors },
    uPeerBand2Colors: { value: peerState.band2Colors },
    uPeerBand3Colors: { value: peerState.band3Colors },
  };

  const material = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    emissive: "#000000",
    roughness: 0.96,
    metalness: 0.0,
    specularIntensity: 0.0,
    ior: 1.52,
    reflectivity: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.026,
    envMap,
    envMapIntensity: 1.35,
  });

  material.customProgramCacheKey = () => "dipping-light-glass-v25-rolling-gradient";

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vDipLocalPos;
        varying vec3 vDipWorldPos;
        varying vec3 vDipWorldNormal;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vDipLocalPos = position;
        vDipWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        vDipWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        #define MAX_PEER_SPHERES ${MAX_PEER_SPHERES}
        varying vec3 vDipLocalPos;
        varying vec3 vDipWorldPos;
        varying vec3 vDipWorldNormal;
        uniform vec3 uBaseColor;
        uniform vec3 uBand1Color;
        uniform vec3 uBand2Color;
        uniform vec3 uBand3Color;
        uniform float uGlow;
        uniform float uContrast;
        uniform float uLayerGradient;
        uniform float uWarmth;
        uniform float uEdgeSoftness;
        uniform float uArtisanal;
        uniform float uBandShift;
        uniform float uHeadBoost;
        uniform float uIsHead;
        uniform int uPatternMode;
        uniform float uPatternSeed;
        uniform float uPatternTime;
        uniform float uPatternFlow;
        uniform float uFixedTopCap;
        uniform vec4 uGradientEase;
        uniform vec4 uGradientStops;
        uniform vec4 uGradientStyle;
        uniform float uSolidOpal;
        uniform vec3 uSceneBg;
        uniform float uBgLuminance;
        uniform int uSelfIndex;
        uniform float uPeerReflection;
        uniform vec4 uPeerSpheres[MAX_PEER_SPHERES];
        uniform vec3 uPeerUpAxes[MAX_PEER_SPHERES];
        uniform vec3 uPeerRightAxes[MAX_PEER_SPHERES];
        uniform float uPeerSeeds[MAX_PEER_SPHERES];
        uniform vec3 uPeerBaseColors[MAX_PEER_SPHERES];
        uniform vec3 uPeerBand1Colors[MAX_PEER_SPHERES];
        uniform vec3 uPeerBand2Colors[MAX_PEER_SPHERES];
        uniform vec3 uPeerBand3Colors[MAX_PEER_SPHERES];

        ${SHARED_PATTERN_GLSL}

        // Exact analytical ray-traced reflection of neighboring glowing Spheros on the glass shell.
        vec3 tracePeerGlassReflection(vec3 worldPos, vec3 worldNormal, vec3 bulbTint, float contrastAmt) {
          if (uPeerReflection <= 0.001) return vec3(0.0);
          vec3 viewDir = normalize(cameraPosition - worldPos);
          vec3 reflDir = reflect(-viewDir, worldNormal);
          vec3 rayOrigin = worldPos + worldNormal * 0.003;

          float closestT = 1e6;
          float hitEdge = 0.0;
          bool hasHit = false;
          bool hitOwnPair = false;
          bool hitIsHead = false;
          vec4 hitSph = vec4(0.0);
          vec3 hitUp = vec3(0.0, 1.0, 0.0);
          vec3 hitRight = vec3(1.0, 0.0, 0.0);
          float hitSeed = 1.0;
          vec3 hitBase = vec3(0.0);
          vec3 hitBand1 = vec3(0.0);
          vec3 hitBand2 = vec3(0.0);
          vec3 hitBand3 = vec3(0.0);

          for (int i = 0; i < MAX_PEER_SPHERES; i++) {
            if (i == uSelfIndex) continue;
            vec4 sph = uPeerSpheres[i];
            if (sph.w <= 0.001) continue;

            vec3 oc = rayOrigin - sph.xyz;
            float b = dot(oc, reflDir);
            float c = dot(oc, oc) - sph.w * sph.w;
            float disc = b * b - c;
            if (disc > 0.0) {
              float root = sqrt(disc);
              float t = -b - root;
              if (t > 0.01 && t < closestT) {
                closestT = t;
                hitEdge = smoothstep(0.0, 0.28, root / sph.w);
                hasHit = true;
                hitOwnPair = (i - uSelfIndex == 5) || (uSelfIndex - i == 5);
                hitIsHead = i >= 5;
                hitSph = sph;
                hitUp = uPeerUpAxes[i];
                hitRight = uPeerRightAxes[i];
                hitSeed = uPeerSeeds[i];
                hitBase = uPeerBaseColors[i];
                hitBand1 = uPeerBand1Colors[i];
                hitBand2 = uPeerBand2Colors[i];
                hitBand3 = uPeerBand3Colors[i];
              }
            }
          }

          if (!hasHit) return vec3(0.0);

          vec3 hitPos = rayOrigin + reflDir * closestT;
          vec3 hitNormal = normalize(hitPos - hitSph.xyz);

          // Reconstruct exact local 3D point on the rolled peer sphere so 3D patterns reflect accurately.
          vec3 peerUp = normalize(hitUp);
          vec3 peerRight = normalize(hitRight);
          vec3 peerFwd = normalize(cross(peerRight, peerUp));
          vec3 hitLocal = normalize(vec3(dot(hitNormal, peerRight), dot(hitNormal, peerUp), dot(hitNormal, peerFwd)));

          PatternSample ps = evalSpherePattern(
            hitLocal,
            hitNormal,
            abs(hitSeed),
            uPatternMode,
            hitIsHead,
            hitSeed < 0.0,
            false,
            0.015,
            0.0,
            0.0,
            hitBase,
            hitBand1,
            hitBand2,
            hitBand3,
            contrastAmt,
            uLayerGradient,
            uPatternTime,
            uPatternFlow,
            uFixedTopCap,
            uGradientEase,
            uGradientStops,
            uGradientStyle
          );

          vec3 rAlbedo = pow(max(ps.albedo, vec3(0.0001)), vec3(1.0 + ps.chromaPull * uLayerGradient));
          float hitFacing = clamp(dot(hitNormal, -reflDir), 0.0, 1.0);
          float rCore = mix(0.62, 1.12, pow(hitFacing, 0.6));
          vec3 rFilter = mix(bulbTint, mix(vec3(1.0), bulbTint, 0.62), ps.colorMask);

          float distFalloff = 1.0 / (1.0 + 0.012 * closestT * closestT);
          float pairBalance = hitOwnPair ? 0.52 : 1.08;

          float nv = clamp(dot(worldNormal, viewDir), 0.0, 1.0);
          float glassFresnel = mix(0.15, 0.84, pow(1.0 - nv, 2.5));

          return rAlbedo * rFilter * ps.trans * ps.bandGrad * rCore * uGlow * glassFresnel * distFalloff * pairBalance * hitEdge * uPeerReflection;
        }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        vec3 dipPeerRefl = vec3(0.0);
        vec3 dipRoomFresnel = vec3(0.0);
        {
          vec3 dipP = normalize(vDipLocalPos);
          vec3 wNormal = normalize(vDipWorldNormal);
          float contrastAmt = clamp(uContrast, 0.0, 1.4);

          PatternSample ps = evalSpherePattern(
            dipP,
            wNormal,
            uPatternSeed,
            uPatternMode,
            uIsHead > 0.5,
            uSolidOpal > 0.5,
            true,
            uEdgeSoftness,
            uArtisanal,
            uBandShift,
            uBaseColor,
            uBand1Color,
            uBand2Color,
            uBand3Color,
            contrastAmt,
            uLayerGradient,
            uPatternTime,
            uPatternFlow,
            uFixedTopCap,
            uGradientEase,
            uGradientStops,
            uGradientStyle
          );

          vec3 shadedAlbedo = pow(max(ps.albedo, vec3(0.0001)), vec3(1.0 + ps.chromaPull * uLayerGradient));

          vec3 dipNormal = normalize(normal);
          vec3 dipView = normalize(vViewPosition);
          float ndotv = clamp(dot(dipNormal, dipView), 0.0, 1.0);

          // Adapt inner grazing falloff to the live scene background:
          // - Dark scenes keep deeper rim contrast (0.50 -> 1.14).
          // - Light / white scenes keep a balanced grazing floor (0.78 -> 1.02) so edges stay crisp
          //   and sculptural against white without either dark inner shadows OR blown-out invisible rims.
          float lightMix = smoothstep(0.08, 0.68, uBgLuminance);
          float rimFloor = mix(0.50, 0.78, lightMix);
          float coreProfile = mix(rimFloor, mix(1.14, 1.02, lightMix), pow(ndotv, 0.62));

          // Vertical bulb falloff stays gentle on 3D patterns, minimal on rolling body gradients,
          // and stronger on horizontal stripes.
          float dipH = wNormal.y * 0.5 + 0.5;
          float verticalWeight = uPatternMode == 3 ? 0.9 : (uPatternMode == 7 && uIsHead < 0.5 ? 0.12 : 0.35);
          float bulbGrad = mix(1.0, mix(1.06, mix(0.80, 0.50, contrastAmt), smoothstep(0.18, 0.96, dipH)), verticalWeight);

          vec3 bulbTint = evalKelvinBulb(uWarmth);
          vec3 bulbFilter = mix(mix(vec3(1.0), bulbTint, 0.82), mix(vec3(1.0), bulbTint, 0.62), ps.colorMask);
          vec3 internalColor = shadedAlbedo * bulbFilter;

          // Keep pastel and colored silhouettes clearly legible on white & blue sky.
          vec3 coreRadiance = internalColor * ps.trans * ps.bandGrad * coreProfile * bulbGrad * uGlow * uHeadBoost;

          // Subtle blown-glass rim catchlight tinted by the sphere's own pigment so edges stay defined.
          float glassEdge = pow(1.0 - ndotv, 4.6);
          vec3 darkRim = mix(shadedAlbedo * 0.48, bulbTint * 0.95, 0.32);
          vec3 lightRim = mix(shadedAlbedo * 0.72, uSceneBg * 0.85, 0.25);
          vec3 rimGlass = mix(darkRim, lightRim, lightMix) * glassEdge * mix(0.14 + 0.20 * (1.0 - ps.darkMask), 0.10, lightMix);

          // Restrained room-color Fresnel reflection on the clearcoat: eliminates dark-room black rim
          // on light/colored scenes while keeping sphere edges crisp and well-defined against white.
          dipRoomFresnel = mix(uSceneBg * 0.78, shadedAlbedo * 0.55 + uSceneBg * 0.35, lightMix)
            * mix(0.05, 0.34, lightMix);

          dipPeerRefl = tracePeerGlassReflection(vDipWorldPos, wNormal, bulbTint, contrastAmt) * mix(0.42, 1.0, ps.colorMask);

          diffuseColor.rgb = shadedAlbedo * mix(0.14, 0.22, lightMix);
          totalEmissiveRadiance = coreRadiance + rimGlass * uGlow;
        }`,
      )
      .replace(
        "outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;",
        "outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc * mix(1.0, 0.48, smoothstep(0.08, 0.68, uBgLuminance)) ) + ( clearcoatSpecularDirect * 0.04 + clearcoatSpecularIndirect + dipRoomFresnel * Fcc + dipPeerRefl ) * material.clearcoat;",
      );
  };

  return {
    material,
    uniforms,
    applyPalette(next: LampPalette) {
      uniforms.uBaseColor.value.set(next.base);
      uniforms.uBand1Color.value.set(next.band1);
      uniforms.uBand2Color.value.set(next.band2);
      uniforms.uBand3Color.value.set(next.band3);
    },
    dispose() {
      material.dispose();
    },
  };
}
