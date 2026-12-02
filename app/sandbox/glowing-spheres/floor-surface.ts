import * as THREE from "three";
import type { PeerReflectionState } from "./dipping-material";
import { SHARED_PATTERN_GLSL } from "./pattern-shader";
import { CLEAR_SKY_SHADER_GLSL } from "./sky-backdrop";

export type FloorSurfaceMode = "Smoked glass" | "Mirror glass" | "Satin matte";
export type StageLayoutMode = "Open floor" | "Architectural shelf";

export function floorSurfaceToIndex(mode: FloorSurfaceMode): number {
  if (mode === "Smoked glass") return 0;
  if (mode === "Mirror glass") return 1;
  return 2;
}

export interface FloorUniforms {
  uSurfaceMode: { value: number };
  uIsShelf: { value: number };
  uShelfHalfSize: { value: THREE.Vector2 };
  uShelfCenter: { value: THREE.Vector2 };
  uFloorColor: { value: THREE.Color };
  uBackgroundColor: { value: THREE.Color };
  uFogDensity: { value: number };
  uAmbientFill: { value: number };
  uFloorLight: { value: number };
  uFloorReflections: { value: number };
  uHasSky: { value: number };
  uPatternMode: { value: number };
  uPatternTime: { value: number };
  uPatternFlow: { value: number };
  uFixedTopCap: { value: number };
  uGradientEase: { value: THREE.Vector4 };
  uGradientStops: { value: THREE.Vector4 };
  uGradientStyle: { value: THREE.Vector4 };
  uGlow: { value: number };
  uContrast: { value: number };
  uLayerGradient: { value: number };
  uWarmth: { value: number };
  uPeerSpheres: { value: THREE.Vector4[] };
  uPeerUpAxes: { value: THREE.Vector3[] };
  uPeerRightAxes: { value: THREE.Vector3[] };
  uPeerSeeds: { value: number[] };
  uPeerBaseColors: { value: THREE.Color[] };
  uPeerBand1Colors: { value: THREE.Color[] };
  uPeerBand2Colors: { value: THREE.Color[] };
  uPeerBand3Colors: { value: THREE.Color[] };
  uPeerLightColors: { value: THREE.Color[] };
}

export interface StageSystem {
  openFloor: THREE.Mesh;
  shelfGroup: THREE.Group;
  uniforms: FloorUniforms;
  setShelfDimensions: (width: number, depth: number, centerX: number, centerZ: number) => void;
  dispose: () => void;
}

/**
 * Builds a sleek edge-to-edge slab with a full 180-degree circular bullnose profile
 * along both the front and back edges (radius = thickness / 2).
 */
function createShelfBodyGeometry(width: number, depth: number, thickness: number): THREE.BufferGeometry {
  const r = thickness / 2;
  const halfFlatZ = Math.max(0.1, depth / 2 - r);
  const profile = new THREE.Shape();
  profile.absarc(halfFlatZ, -r, r, -Math.PI / 2, Math.PI / 2, false);
  profile.absarc(-halfFlatZ, -r, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  profile.closePath();

  const geo = new THREE.ExtrudeGeometry(profile, {
    depth: width,
    bevelEnabled: false,
    curveSegments: 28,
  });
  geo.translate(0, -0.0015, -width / 2);
  // Rotate so extrusion length runs edge-to-edge along X while the rounded pill profile spans Z and Y.
  geo.rotateY(Math.PI / 2);
  return geo;
}

function createShelfTopGeometry(width: number, depth: number, thickness: number): THREE.BufferGeometry {
  const flatDepth = Math.max(0.2, depth - thickness);
  const geo = new THREE.PlaneGeometry(width, flatDepth);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * Builds both the infinite open gallery floor and the floating beveled architectural shelf,
 * sharing a single analytical reflective glass/matte shader that mirrors every rolling Sphero
 * and hovering head with zero extra render passes and physically smooth diffuse area-light bounce.
 */
export function createStageSystem(peerState: PeerReflectionState): StageSystem {
  const uniforms: FloorUniforms = {
    uSurfaceMode: { value: 0 },
    uIsShelf: { value: 0 },
    uShelfHalfSize: { value: new THREE.Vector2(5.5, 4.15) },
    uShelfCenter: { value: new THREE.Vector2(0.2, -0.35) },
    uFloorColor: { value: new THREE.Color("#23232b") },
    uBackgroundColor: { value: new THREE.Color("#18181f") },
    uFogDensity: { value: 0.022 },
    uAmbientFill: { value: 0.65 },
    uFloorLight: { value: 0.55 },
    uFloorReflections: { value: 1.0 },
    uHasSky: { value: 0 },
    uPatternMode: { value: 0 },
    uPatternTime: { value: 0 },
    uPatternFlow: { value: 1 },
    uFixedTopCap: { value: 1 },
    uGradientEase: { value: new THREE.Vector4(0.28, 0.14, 0.72, 0.86) },
    uGradientStops: { value: new THREE.Vector4(0.34, 0.67, 0.48, 0.62) },
    uGradientStyle: { value: new THREE.Vector4(0.19, 0.0, -0.04, 0.24) },
    uGlow: { value: 1.12 },
    uContrast: { value: 1.0 },
    uLayerGradient: { value: 1.0 },
    uWarmth: { value: 0.45 },
    uPeerSpheres: { value: peerState.spheres },
    uPeerUpAxes: { value: peerState.upAxes },
    uPeerRightAxes: { value: peerState.rightAxes },
    uPeerSeeds: { value: peerState.seeds },
    uPeerBaseColors: { value: peerState.baseColors },
    uPeerBand1Colors: { value: peerState.band1Colors },
    uPeerBand2Colors: { value: peerState.band2Colors },
    uPeerBand3Colors: { value: peerState.band3Colors },
    uPeerLightColors: {
      value: Array.from({ length: 5 }, () => new THREE.Color("#ffffff")),
    },
  };

  const vertexShader = /* glsl */ `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const fragmentShader = /* glsl */ `
    precision highp float;
    varying vec3 vWorldPos;

    uniform int uSurfaceMode;
    uniform float uIsShelf;
    uniform vec2 uShelfHalfSize;
    uniform vec2 uShelfCenter;
    uniform vec3 uFloorColor;
    uniform vec3 uBackgroundColor;
    uniform float uFogDensity;
    uniform float uAmbientFill;
    uniform float uFloorLight;
    uniform float uFloorReflections;
    uniform float uHasSky;
    uniform int uPatternMode;
    uniform float uPatternTime;
    uniform float uPatternFlow;
    uniform float uFixedTopCap;
    uniform vec4 uGradientEase;
    uniform vec4 uGradientStops;
    uniform vec4 uGradientStyle;
    uniform float uGlow;
    uniform float uContrast;
    uniform float uLayerGradient;
    uniform float uWarmth;
    uniform vec4 uPeerSpheres[10];
    uniform vec3 uPeerUpAxes[10];
    uniform vec3 uPeerRightAxes[10];
    uniform float uPeerSeeds[10];
    uniform vec3 uPeerBaseColors[10];
    uniform vec3 uPeerBand1Colors[10];
    uniform vec3 uPeerBand2Colors[10];
    uniform vec3 uPeerBand3Colors[10];
    uniform vec3 uPeerLightColors[5];

    #include <common>
    ${SHARED_PATTERN_GLSL}
    ${CLEAR_SKY_SHADER_GLSL}

    void main() {
      vec3 viewVec = cameraPosition - vWorldPos;
      float camDist = length(viewVec);
      vec3 viewDir = viewVec / max(camDist, 0.0001);
      float nv = clamp(viewDir.y, 0.0, 1.0);

      // Base architectural surface illuminated by quiet overhead gallery fill.
      float bgLum = dot(uBackgroundColor, vec3(0.2126, 0.7152, 0.0722));
      float lightMode = smoothstep(0.22, 0.78, bgLum);
      vec2 glowOrigin = mix(uShelfCenter, vec2(uShelfCenter.x, -1.6), uIsShelf);
      float centerGlow = exp(-dot(vWorldPos.xz - glowOrigin, vWorldPos.xz - glowOrigin) * 0.0032);

      // On a deep glass shelf, give a natural studio perspective light gradient from back edge to front lip
      // so the surface reads as real light-catching architectural glass rather than a flat gray box.
      float depthU = clamp((vWorldPos.z - (uShelfCenter.y - uShelfHalfSize.y)) / max(uShelfHalfSize.y * 2.0, 0.01), 0.0, 1.0);
      float shelfGrad = mix(0.93, 1.04, smoothstep(0.0, 1.0, depthU));
      vec3 surfaceBase = uFloorColor * mix(0.42 + 0.58 * uAmbientFill, 0.88 + 0.14 * uAmbientFill, lightMode)
        * mix(0.76, 1.12, centerGlow) * mix(1.0, shelfGrad, uIsShelf);

      // Soft physical spherical area-light diffuse bounce + background-harmonized contact AO.
      vec3 bulbTint = evalKelvinBulb(uWarmth);
      vec3 diffuseBounce = vec3(0.0);
      float contactMask = 0.0;

      for (int i = 0; i < 5; i++) {
        vec4 sph = uPeerSpheres[i];
        if (sph.w <= 0.001) continue;
        vec2 d = vWorldPos.xz - sph.xz;
        float d2 = dot(d, d);
        float r = sph.w;

        // Smooth cosine-weighted spherical emitter irradiance across the plane.
        float form = pow(r / sqrt(d2 + r * r * 1.15), 2.35);
        vec3 lampCol = uPeerLightColors[i] * mix(vec3(1.0), bulbTint, 0.35);
        diffuseBounce += lampCol * form;

        // Soft, crisp contact occlusion directly where the sphere rests on the surface.
        float ao = exp(-d2 / (r * r * 0.42));
        contactMask = max(contactMask, ao);
      }

      float matteFactor = uSurfaceMode == 2 ? 1.18 : (uSurfaceMode == 0 ? 0.62 : 0.32);
      vec3 baseLit = surfaceBase + diffuseBounce * mix(0.42, 0.18, lightMode) * uFloorLight * matteFactor * (0.45 + 0.55 * uGlow);
      // Tint contact shadow as a richer darker shade of the background instead of muddy pure black.
      vec3 shadowColor = mix(baseLit * 0.28, uBackgroundColor * 0.66, smoothstep(0.08, 0.65, bgLum));
      float shadowStrength = mix(0.72, 0.36, smoothstep(0.15, 0.75, bgLum));
      vec3 litSurface = mix(baseLit, shadowColor, contactMask * shadowStrength);

      // Analytical real-time mirror / smoked-glass reflection of all visible bodies & hovering heads.
      vec3 reflDir = normalize(vec3(-viewDir.x, viewDir.y, -viewDir.z));
      vec3 rayOrigin = vWorldPos + vec3(0.0, 0.0015, 0.0);

      float closestT = 1e6;
      float hitEdge = 0.0;
      bool hasHit = false;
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
        vec4 sph = uPeerSpheres[i];
        if (sph.w <= 0.001) continue;

        vec3 oc = rayOrigin - sph.xyz;
        float b = dot(oc, reflDir);
        float c = dot(oc, oc) - sph.w * sph.w;
        float disc = b * b - c;
        if (disc > 0.0) {
          float root = sqrt(disc);
          float t = -b - root;
          if (t > 0.001 && t < closestT) {
            closestT = t;
            // Crisp right near contact; gently feathered for higher reflections like smoked architectural glass.
            float edgeWidth = uSurfaceMode == 1 ? 0.08 : (uSurfaceMode == 0 ? 0.18 : 0.45);
            hitEdge = smoothstep(0.0, edgeWidth, root / sph.w);
            hasHit = true;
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

      vec3 reflectedRadiance = vec3(0.0);
      float reflWeight = 0.0;
      if (hasHit && uFloorReflections > 0.001) {
        vec3 hitPos = rayOrigin + reflDir * closestT;
        vec3 hitNormal = normalize(hitPos - hitSph.xyz);

        vec3 peerUp = normalize(hitUp);
        vec3 peerRight = normalize(hitRight);
        vec3 peerFwd = normalize(cross(peerRight, peerUp));
        vec3 hitLocal = normalize(vec3(dot(hitNormal, peerRight), dot(hitNormal, peerUp), dot(hitNormal, peerFwd)));

        float contrastAmt = clamp(uContrast, 0.0, 1.4);
        PatternSample ps = evalSpherePattern(
          hitLocal,
          hitNormal,
          abs(hitSeed),
          uPatternMode,
          hitIsHead,
          hitSeed < 0.0,
          false,
          uSurfaceMode == 1 ? 0.008 : 0.016,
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
        float rCore = mix(mix(0.55, 0.76, lightMode), 1.08, pow(hitFacing, 0.65));
        vec3 rFilter = mix(bulbTint, mix(vec3(1.0), bulbTint, 0.62), ps.colorMask);

        reflectedRadiance = rAlbedo * rFilter * ps.trans * ps.bandGrad * rCore * uGlow;

        if (uSurfaceMode == 0) {
          // Smoked / architectural glass: smooth distance fade + dielectric Fresnel reflection.
          float fresnel = mix(0.26, 0.80, pow(1.0 - nv, 2.5));
          float distFade = exp(-closestT * 0.13);
          reflWeight = clamp(fresnel * distFade * hitEdge * uFloorReflections, 0.0, 0.92);
        } else if (uSurfaceMode == 1) {
          // Mirror glass: high clarity, crisp reflection extending gracefully to the hovering heads.
          float fresnel = mix(0.50, 0.94, pow(1.0 - nv, 2.0));
          float distFade = exp(-closestT * 0.045);
          reflWeight = clamp(fresnel * distFade * hitEdge * uFloorReflections, 0.0, 0.96);
        } else {
          // Satin matte: whisper-soft grazing sheen only.
          float fresnel = mix(0.04, 0.18, pow(1.0 - nv, 3.2));
          float distFade = exp(-closestT * 0.34);
          reflWeight = clamp(fresnel * distFade * hitEdge * uFloorReflections, 0.0, 0.45);
        }
      }

      // Physically accurate dielectric reflection compositing:
      // - On dark glass, additive radiance preserves glowing reflection richness.
      // - On light/sky glass, first reflect the live Baked Cumulus sky & clouds across the glass pane
      //   via dielectric Fresnel, then composite any Sphero reflection cleanly in front of the sky!
      vec3 lightSurface = litSurface;
      if (uHasSky > 0.5 && uFloorReflections > 0.001) {
        vec3 skyRefl = sampleClearSkyDir(reflDir) * 1.12;
        float skyFresnel = uSurfaceMode == 1
          ? mix(0.68, 0.96, pow(1.0 - nv, 1.8))
          : (uSurfaceMode == 0 ? mix(0.46, 0.88, pow(1.0 - nv, 2.2)) : mix(0.08, 0.24, pow(1.0 - nv, 3.0)));
        float skyMix = clamp(skyFresnel * clamp(uFloorReflections, 0.0, 1.4) * (1.0 - contactMask * 0.65), 0.0, 0.94);
        lightSurface = mix(litSurface, skyRefl, skyMix);
      }

      vec3 darkComposite = litSurface + reflectedRadiance * reflWeight;
      vec3 lightComposite = mix(lightSurface, reflectedRadiance, reflWeight * 0.82);
      vec3 finalCol = mix(darkComposite, lightComposite, lightMode);

      // Subtle crisp studio specular reflection on the top surface of the glass shelf (breaks up flat gray look).
      if (uIsShelf > 0.5) {
        float backHairline = smoothstep(0.975, 1.0, 1.0 - depthU);
        float frontSheen = smoothstep(0.84, 1.0, depthU) * (0.04 + 0.04 * (1.0 - nv));
        vec3 glassSheenCol = mix(vec3(0.55, 0.62, 0.72), vec3(1.0, 1.0, 1.0), lightMode);
        finalCol += glassSheenCol * (frontSheen * 0.55 + backHairline * mix(0.08, 0.16, lightMode));
      } else {
        float fogFactor = 1.0 - exp(-(uFogDensity * camDist) * (uFogDensity * camDist));
        finalCol = mix(finalCol, uBackgroundColor, clamp(fogFactor, 0.0, 1.0));
      }

      gl_FragColor = vec4(finalCol, 1.0);
    }
  `;

  const floorMaterial = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    vertexShader,
    fragmentShader,
    toneMapped: true,
  });

  // 1. Open infinite floor mesh.
  const openFloorGeo = new THREE.PlaneGeometry(240, 240);
  openFloorGeo.rotateX(-Math.PI / 2);
  const openFloor = new THREE.Mesh(openFloorGeo, floorMaterial);
  openFloor.position.y = 0;

  // 2. Edge-to-edge architectural shelf (reflective glass top + optical translucent glass bullnose edge).
  const shelfGroup = new THREE.Group();
  shelfGroup.visible = true;

  const glassEdgeVertexShader = /* glsl */ `
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const glassEdgeFragmentShader = /* glsl */ `
    precision highp float;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;

    uniform vec3 uFloorColor;
    uniform vec3 uBackgroundColor;
    uniform float uAmbientFill;
    uniform float uFloorLight;
    uniform float uFloorReflections;
    uniform float uGlow;
    uniform float uWarmth;
    uniform vec4 uPeerSpheres[10];
    uniform vec3 uPeerLightColors[5];

    vec3 evalKelvin(float warmth) {
      vec3 coolBulb = vec3(0.62, 0.84, 1.18);
      vec3 neutralBulb = vec3(1.02, 0.95, 0.84);
      vec3 amberBulb = vec3(1.24, 0.54, 0.13);
      return warmth < 0.4
        ? mix(coolBulb, neutralBulb, warmth / 0.4)
        : mix(neutralBulb, amberBulb, (warmth - 0.4) / 0.6);
    }

    void main() {
      vec3 N = normalize(vWorldNormal);
      vec3 V = normalize(cameraPosition - vWorldPos);
      float nv = clamp(dot(N, V), 0.0, 1.0);
      float fresnel = pow(1.0 - nv, 3.0);

      float bgLum = dot(uBackgroundColor, vec3(0.2126, 0.7152, 0.0722));
      float lightMix = smoothstep(0.18, 0.78, bgLum);

      // Edge-lit internal light piping: each glowing Sphero on the shelf transmits soft colored
      // light horizontally through the glass sheet out along the polished bullnose edge.
      vec3 bulbTint = evalKelvin(uWarmth);
      vec3 edgePipedLight = vec3(0.0);
      for (int i = 0; i < 5; i++) {
        vec4 sph = uPeerSpheres[i];
        if (sph.w <= 0.001) continue;
        float dx = vWorldPos.x - sph.x;
        float dz = vWorldPos.z - sph.z;
        float dist2 = dx * dx * 0.55 + dz * dz * 0.18;
        float spread = 1.0 / (1.0 + dist2 * 0.24);
        vec3 lampCol = uPeerLightColors[i] * mix(vec3(1.0), bulbTint, 0.35);
        edgePipedLight += lampCol * spread;
      }

      // Optical glass absorption across the 180-deg curved edge:
      // Distinct cool starphire/float-glass refraction band through the core (N.y ~ 0)
      // framed by crisp glossy top & bottom refraction lines — the unmistakable signature of real cut glass.
      float coreBand = exp(-N.y * N.y * 6.5);

      // On pure white / light backdrops: distinct cool starphire float-glass edge tint so the edge
      // clearly reads as physical polished glass thickness instead of blending into a flat gray box.
      // On colored backdrops: rich deeper translucent glass matching the background hue.
      // On dark backdrops: glossy dark smoked-glass edge catching clean rim highlights.
      vec3 whiteStarphire = vec3(0.68, 0.75, 0.77);
      vec3 clearGlassTint = mix(uBackgroundColor * 0.72, whiteStarphire, smoothstep(0.78, 0.98, bgLum));
      vec3 darkGlassTint = uFloorColor * (0.52 + 0.32 * uAmbientFill);
      vec3 glassBody = mix(darkGlassTint, clearGlassTint, lightMix);

      // Distinct internal total-reflection optical darkening strictly in the thick core of the bullnose.
      glassBody *= mix(1.0, mix(0.72, 0.76, lightMix), coreBand);

      // Crisp glossy top tangent specular highlight (overhead light catching the rounded top lip).
      vec3 L1 = normalize(vec3(-0.14, 0.90, 0.41));
      vec3 H1 = normalize(L1 + V);
      float upperSpec = pow(max(dot(N, H1), 0.0), 110.0);

      // Razor-clean horizontal glass rim highlight along the upper curve (N.y ~ 0.68).
      float lipHighlight = exp(-pow((N.y - 0.68) * 5.2, 2.0)) * (0.42 + 0.45 * fresnel);

      // Lower internal-reflection caustic glint along the underside curve (N.y ~ -0.58).
      float bottomCaustic = exp(-pow((N.y + 0.58) * 5.6, 2.0)) * (0.28 + 0.35 * fresnel);

      vec3 specColor = mix(vec3(0.92, 0.96, 1.0), vec3(1.0, 1.0, 1.0), lightMix);
      float reflBoost = 0.55 + 0.45 * clamp(uFloorReflections, 0.0, 1.5);

      vec3 col = glassBody;
      // Edge-lit Sphero light piped horizontally through the glass slab out into the rounded front edge.
      col += edgePipedLight * (0.18 + 0.16 * coreBand) * (0.35 + 0.65 * uFloorLight) * (0.45 + 0.55 * uGlow) * mix(1.0, 0.52, lightMix);
      // Crisp glossy glass specular & internal reflection glints.
      col += specColor * (upperSpec * 1.25 + lipHighlight * 0.78 + bottomCaustic * 0.48) * reflBoost;

      // Optical transparency: crisp & tangible in the refraction core, lighter at grazing edges.
      float alpha = clamp(mix(0.68, 0.94, coreBand * 0.65 + fresnel * 0.45 + lipHighlight * 0.35), 0.58, 0.98);

      gl_FragColor = vec4(col, alpha);
    }
  `;

  const shelfTrimMaterial = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    vertexShader: glassEdgeVertexShader,
    fragmentShader: glassEdgeFragmentShader,
    transparent: true,
    depthWrite: true,
    toneMapped: true,
  });

  const initialWidth = 220.0;
  const initialDepth = 24.0;
  const shelfThickness = 0.14;

  const shelfBody = new THREE.Mesh(
    createShelfBodyGeometry(initialWidth, initialDepth, shelfThickness),
    shelfTrimMaterial,
  );
  shelfBody.renderOrder = 2;

  const shelfTop = new THREE.Mesh(
    createShelfTopGeometry(initialWidth, initialDepth, shelfThickness),
    floorMaterial,
  );
  shelfTop.position.y = 0.0;

  shelfGroup.add(shelfBody, shelfTop);
  shelfGroup.position.set(0.0, 0, -7.8);

  let currentWidth = initialWidth;
  let currentDepth = initialDepth;

  return {
    openFloor,
    shelfGroup,
    uniforms,
    setShelfDimensions(width: number, depth: number, centerX: number, centerZ: number) {
      shelfGroup.position.set(centerX, 0, centerZ);
      uniforms.uShelfCenter.value.set(centerX, centerZ);
      uniforms.uShelfHalfSize.value.set(width / 2, (depth - shelfThickness) / 2);
      if (Math.abs(width - currentWidth) > 0.01 || Math.abs(depth - currentDepth) > 0.01) {
        currentWidth = width;
        currentDepth = depth;
        shelfBody.geometry.dispose();
        shelfTop.geometry.dispose();
        shelfBody.geometry = createShelfBodyGeometry(width, depth, shelfThickness);
        shelfTop.geometry = createShelfTopGeometry(width, depth, shelfThickness);
      }
    },
    dispose() {
      openFloorGeo.dispose();
      shelfBody.geometry.dispose();
      shelfTop.geometry.dispose();
      floorMaterial.dispose();
      shelfTrimMaterial.dispose();
    },
  };
}
