import * as T from "three";
import { capsulePlan, towerEnvelope } from "./gradient/footprint";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { roundedFurniture } from "./gradient/curves";

type Triple = [number, number, number];
type Instance = { matrix: T.Matrix4; color: T.Color };
type Batch = { geometry: T.BufferGeometry; material: T.Material; instances: Instance[] };

// Batch by storey group so the renderer can cull the unseen part of the tower.
export class TowerFabric {
  readonly root = new T.Group();
  readonly cube = new T.BoxGeometry();
  readonly cushion = new RoundedBoxGeometry(1, 1, 1, 3, 0.13);
  readonly cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 32);
  readonly globe = new T.SphereGeometry(0.5, 24, 16);
  readonly plane = new T.PlaneGeometry();
  private readonly transform = new T.Object3D();
  private readonly roundedShapes = new Map<string, T.BufferGeometry>();
  private readonly batches = new Map<string, Batch>();
  readonly geometry = new Set<T.BufferGeometry>([this.cube, this.cushion, this.cylinder, this.globe, this.plane]);
  readonly materials = new Set<T.Material>();
  readonly textures = new Set<T.Texture>();

  put(
    shape: T.BufferGeometry,
    material: T.Material,
    at: Triple,
    size: Triple,
    tint = "#fff",
    rotation: Triple = [0, 0, 0],
  ) {
    const key = [Math.floor(at[1] / 10.35), shape.id, material.id].join("/");
    let batch = this.batches.get(key);
    if (!batch) this.batches.set(key, (batch = { geometry: shape, material, instances: [] }));
    this.geometry.add(shape);
    this.materials.add(material);
    this.transform.position.fromArray(at);
    this.transform.scale.fromArray(size);
    this.transform.rotation.set(...rotation);
    this.transform.updateMatrix();
    batch.instances.push({ matrix: this.transform.matrix.clone(), color: new T.Color(tint) });
  }

  box(material: T.Material, at: Triple, size: Triple, tint?: string, rotation?: Triple) {
    this.put(this.cube, material, at, size, tint, rotation);
  }

  roundedBox(material: T.Material, at: Triple, size: Triple, planRadius: number, edgeRadius: number, tint?: string, rotation?: Triple) {
    const key = [...size, planRadius, edgeRadius].join("/");
    let geometry = this.roundedShapes.get(key);
    if (!geometry) {
      geometry = roundedFurniture(...size, planRadius, edgeRadius);
      this.roundedShapes.set(key, geometry);
    }
    this.put(geometry, material, at, [1, 1, 1], tint, rotation);
  }

  flush() {
    for (const { geometry, material, instances } of this.batches.values()) {
      const mesh = new T.InstancedMesh(geometry, material, instances.length);
      instances.forEach(({ matrix, color }, index) => {
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, color);
      });
      mesh.castShadow = !material.transparent && !(material instanceof T.MeshBasicMaterial)
        && !(material instanceof T.MeshPhysicalMaterial && material.transmission > 0);
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.root.add(mesh);
    }
    this.batches.clear();
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse((child) => {
      if (child instanceof T.InstancedMesh) child.dispose();
    });
    this.geometry.forEach((value) => value.dispose());
    this.materials.forEach((value) => value.dispose());
    this.textures.forEach((value) => value.dispose());
  }
}

// Project scanned textures in metres. The material scale survives instancing and bevels.
function metricUV(material: T.MeshStandardMaterial, metres: number) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `
      #include <uv_vertex>
      vec3 p = (instanceMatrix * vec4(position,1.)).xyz;
      mat3 basis=mat3(instanceMatrix);
      vec3 n=abs(normalize(basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])))));
      vec2 st = (n.y > n.x && n.y > n.z ? p.xz : n.x > n.z ? p.zy : p.xy) / ${metres.toFixed(3)};
      vMapUv = st;
      #ifdef USE_BUMPMAP
        vBumpMapUv = st;
      #endif
      #ifdef USE_NORMALMAP
        vNormalMapUv = st;
      #endif
      #ifdef USE_ROUGHNESSMAP
        vRoughnessMapUv = st;
        vAoMapUv = st;
      #endif
    `,
    );
  };
  material.customProgramCacheKey = () => "tower-metric-" + metres;
}

export function interiorFloorFinish(stone: T.MeshStandardMaterial) {
  const material = stone.clone();
  const skyFill = { value: 1 };
  const matte = { value: 0 };
  // Cloning a Three.js material doesn't copy its shader hooks.
  const prepareStone = stone.onBeforeCompile.bind(stone);
  const key = stone.customProgramCacheKey();
  material.customProgramCacheKey = () => key + "-interior-floor";
  material.onBeforeCompile = (shader, renderer) => {
    prepareStone(shader, renderer);
    shader.uniforms.floorSkyFill = skyFill;
    shader.uniforms.floorMatte = matte;
    shader.vertexShader = "varying float walkingSurface;\n" + shader.vertexShader.replace(
      "#include <beginnormal_vertex>",
      `#include <beginnormal_vertex>
       walkingSurface = step(0.999, normal.y);`,
    );
    shader.fragmentShader = "varying float walkingSurface;\nuniform float floorSkyFill, floorMatte;\n" +
      shader.fragmentShader.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 1.0, walkingSurface * floorMatte);`)
      .replace("#include <lights_fragment_end>", `
        float fill = mix(1.0, floorSkyFill, walkingSurface);
        irradiance *= fill;
        iblIrradiance *= fill;
        #include <lights_fragment_end>`);
  };
  return { material, skyFill, matte };
}

export function towerMaterials(
  f: TowerFabric,
  invalidate: () => void,
  anisotropy: number,
  manager: T.LoadingManager,
  geometric = false,
) {
  const loader = new T.TextureLoader(manager);
  function texture(url: string, srgb = true) {
    const map = loader.load(url, () => {
      if (f.root.parent) invalidate();
    });
    if (srgb) map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = anisotropy;
    f.textures.add(map);
    return map;
  }
  function surface(name: string, metres: number, color: string, roughness: number, relief: number) {
    const base = texture("/tower/" + name + "-color.webp");
    const normal = texture("/tower/" + name + "-normal.webp", false);
    const arm = texture("/tower/" + name + "-arm.webp", false);
    for (const t of [base, normal, arm]) t.wrapS = t.wrapT = T.RepeatWrapping;
    const m = new T.MeshStandardMaterial({
      color,
      map: base,
      normalMap: normal,
      normalScale: new T.Vector2(relief, relief),
      aoMap: arm,
      aoMapIntensity: 0.48,
      roughnessMap: arm,
      roughness,
    });
    metricUV(m, metres);
    return m;
  }
  function whiteMineral() {
    const grain = texture("/tower/white-mineral-grain.webp");
    grain.wrapS = grain.wrapT = T.RepeatWrapping;
    const material = new T.MeshStandardMaterial({
      color: "#f0efeb", map: grain, bumpMap: grain, bumpScale: 0.006,
      roughness: 0.89, metalness: 0,
    });
    metricUV(material, 0.84);
    return material;
  }
  const stone = geometric ? whiteMineral() : surface("stone", 2.5, "#ece4d9", 0.88, 0.3);
  const facadeStone = geometric ? stone : stone.clone();
  if (!geometric) {
    facadeStone.color.set("#af8b69");
    metricUV(facadeStone, 2.5);
  }
  const terrazzo = geometric ? new T.MeshStandardMaterial({ color: "#ded0bb", roughness: 0.78 }) : surface("terrazzo", 2.3, "#e3d1b6", 0.66, 0.23);
  const paving = geometric ? new T.MeshStandardMaterial({ color: "#baaea3", roughness: 0.7 }) : surface("paving", 3.2, "#c4b8a6", 0.68, 0.52);
  const plaster = geometric ? new T.MeshStandardMaterial({ color: "#ecddca", roughness: 0.95 }) : surface("plaster", 2.8, "#f4ece3", 1, 0.18);
  const wood = new T.MeshStandardMaterial({ roughness: 0.55, color: geometric ? "#997b65" : "#99795e" });
  if (!geometric) {
    wood.map = texture("/tex/tower-oak.webp");
    wood.map.wrapS = wood.map.wrapT = T.RepeatWrapping;
    metricUV(wood, 2.4);
  }
  const bronze = new T.MeshStandardMaterial({ color: "#504b49", metalness: 0.77, roughness: 0.29 });
  const brass = new T.MeshStandardMaterial({ color: "#927e69", metalness: 0.78, roughness: 0.27 });
  const steel = new T.MeshStandardMaterial({ color: "#b9c1c1", metalness: 0.83, roughness: 0.27 });
  const paint = new T.MeshStandardMaterial({ roughness: 0.67, metalness: 0.04 });
  const linen = new T.MeshPhysicalMaterial({
    color: "#efe7d7",
    roughness: 0.96,
    sheen: 0.65,
    sheenRoughness: 0.86,
  });
  if (!geometric) {
    linen.map = texture("/tower/linen-color.webp");
    linen.normalMap = texture("/tex/linen_n.jpg", false);
    linen.normalScale.set(0.13, 0.13);
    for (const t of [linen.map, linen.normalMap]) t.wrapS = t.wrapT = T.RepeatWrapping;
    metricUV(linen, 0.64);
  }
  const strip = new T.MeshStandardMaterial({
    color: "#ead6b0",
    emissive: "#ffcf94",
    emissiveIntensity: 3.7,
    roughness: 0.34,
  });
  const globeLight = new T.MeshStandardMaterial({
    color: "#fff2cc",
    emissive: "#ffd29c",
    emissiveIntensity: 2.5,
    roughness: 0.32,
  });
  strip.userData.fixture = true;
  globeLight.userData.fixture = true;
  const soffit = new T.MeshStandardMaterial({ color: geometric ? "#b9bdbe" : "#8c796b", metalness: geometric ? 0.28 : 0.48, roughness: geometric ? 0.72 : 0.44 });
  soffit.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec2 sheet;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
      sheet=(instanceMatrix*vec4(position,1.)).xz;
      #include <project_vertex>
    `,
      );
    shader.fragmentShader =
      "varying vec2 sheet;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      vec2 pitch=sheet/.044;
      pitch.x+=mod(floor(pitch.y),2.)*.5;
      float dist=length(fract(pitch)-.5);
      float width=clamp(length(fwidth(sheet/.044))*.43,.035,.48);
      float hole=mix(1.-smoothstep(.225-width,.225+width,dist),.16,smoothstep(.22,.46,width));
      diffuseColor.rgb*=1.-hole*.83;
    `,
      );
  };
  const warmBounce = { value: 1 };
  const alcoves = geometric ? [] : [
    "library",
    "bedhead",
    "imaging",
    "travertine",
    "patient-ash",
    "consultation",
    "therapy",
    "diagnostic",
  ].map((id, index) => {
    const map = texture("/tower/" + id + ".webp");
    const material = new T.MeshStandardMaterial({
      map,
      emissiveMap: map,
      emissive: "#ffe2be",
      emissiveIntensity: 0.24,
      roughness: 0.74,
    });
    material.customProgramCacheKey = () => "joinery-wash-" + id;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.wardBounce = warmBounce;
      shader.fragmentShader =
        "uniform float wardBounce;\n" +
        shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          `
        #include <emissivemap_fragment>
        vec2 st=vMapUv;
        float down=1.-st.y;
        float spread=.050+.32*down;
        float x1=(st.x-.23)/spread,x2=(st.x-.77)/spread;
        float pool=(exp(-x1*x1)+exp(-x2*x2))*exp(-3.65*down);
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.0,.59,.27)*wardBounce*pool*${index === 2 ? ".92" : "1.63"};
      `,
        );
    };
    return material;
  });
  return {
    soffit,
    warmBounce,
    stone,
    facadeStone,
    terrazzo,
    paving,
    plaster,
    wood,
    bronze,
    brass,
    steel,
    paint,
    linen,
    strip,
    globeLight,
    alcoves,
    texture,
  };
}
export type TowerMaterials = ReturnType<typeof towerMaterials>;

// Keep the interior finishes separate from the paint and wood used in the courtyard.
export function tunableInteriorFinish(source: T.MeshStandardMaterial, saturation: T.IUniform<number>) {
  const finish = source.clone();
  finish.onBeforeCompile = shader => {
    shader.uniforms.interiorSaturation = saturation;
    shader.fragmentShader = "uniform float interiorSaturation;\n" + shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      if (interiorSaturation != 1.0) {
        vec3 pigment = sRGBTransferOETF(diffuseColor).rgb;
        float gray = dot(pigment, vec3(0.2126, 0.7152, 0.0722));
        pigment = clamp(mix(vec3(gray), pigment, interiorSaturation), 0.0, 1.0);
        diffuseColor.rgb = sRGBTransferEOTF(vec4(pigment, 1.0)).rgb;
      }`,
    );
  };
  finish.customProgramCacheKey = () => "tower-interior-saturation";
  return finish;
}

// The ceiling and party walls block the exterior hemisphere. Limit each real area light
// to its own storey; the LTC area-light model itself does not test geometry for visibility.
export function shelterMaterial(material: T.MeshStandardMaterial, capsule = false) {
  const { left, right, back, front } = towerEnvelope;
  const plan = capsulePlan(left, right, back, front);
  const original = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + "-ward-aperture-" + (capsule ? "capsule" : "stepped");
  material.onBeforeCompile = (shader, renderer) => {
    original(shader, renderer);
    shader.vertexShader =
      "varying vec3 wardPosition;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
      #ifdef USE_INSTANCING
        wardPosition=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #else
        wardPosition=(modelMatrix*vec4(transformed,1.)).xyz;
      #endif
      #include <project_vertex>
    `,
      );
    const lights = T.ShaderChunk.lights_fragment_begin.replace(
      "RE_Direct_RectArea( rectAreaLight,",
      `if(abs(dot(rectAreaLight.position-geometryPosition,viewMatrix[1].xyz)-1.765)<1.885)
       RE_Direct_RectArea( rectAreaLight,`,
    );
    shader.fragmentShader =
      "varying vec3 wardPosition;\n" +
      shader.fragmentShader.replace("#include <lights_fragment_begin>", lights).replace(
        "#include <lights_fragment_end>",
        `
        #include <lights_fragment_end>
        ${capsule ? `
        float spineX = clamp(wardPosition.x, ${plan.leftCenter.toFixed(4)}, ${plan.rightCenter.toFixed(4)});
        float radius = length(wardPosition.xz - vec2(spineX, ${plan.centerZ.toFixed(4)})) / ${plan.radius.toFixed(4)};
        float enclosed = step(.50,wardPosition.y)*(1.-step(41.91,wardPosition.y))*(1.-smoothstep(.985,1.015,radius));
        float skyAccess = mix(.22,1.,smoothstep(.25,.975,radius));` : `
        float storey=floor((wardPosition.y-.49)/3.45);
        float leftWall=storey>=9.?-8.9:(storey>=5.?-9.85:-10.95);
        float enclosed=step(.50,wardPosition.y)*(1.-step(41.91,wardPosition.y))
          *smoothstep(leftWall-.08,leftWall+.38,wardPosition.x)*(1.-smoothstep(9.85,10.15,wardPosition.x));
        float skyAccess=mix(.115,1.,smoothstep(-2.5,3.62,wardPosition.z));`}
        float access=mix(1.,skyAccess,enclosed);
        reflectedLight.indirectDiffuse*=access;
        reflectedLight.indirectSpecular*=mix(.40,1.,access);
      `,
      );
  };
}
