import * as THREE from "three";
import { SHEET } from "./sheet-size";
import { channels } from "./orb-tint";

/** What the petri dish is drawn from: the lens's place on the screen (page pixels), its radius there, the panel's values, and the orb gradient's (the lens takes its strip). */
export interface PetriFrame {
  x: number;
  y: number;
  radius: number;
  /** Page pixels to the orbs' units (a phone 768 tall), for the strip's spacing. */
  unit: number;
  /** How fast it is going, page pixels a second (for its lean). */
  vx: number;
  vy: number;
  values: PetriValues;
  strip: StripValues;
}

export interface PetriValues {
  /** Degrees the camera looks down at the field (90, straight down), and turned about it. */
  elevation: number;
  azimuth: number;
  /** The disk: its thickness and the rounding of its edge, as shares of its radius; how strongly it bends. */
  thickness: number;
  bevel: number;
  ior: number;
  /** The field: how faint its research is, how strong under the lens, how much the lens magnifies it, and its size on the plane. */
  faint: number;
  reveal: number;
  magnify: number;
  fieldScale: number;
  /** The grid on the field: how strong, and how far apart its lines (page pixels). */
  grid: number;
  gridSize: number;
  /** The disk's shadow on the field and the bright crescent of light it gathers. */
  shadow: number;
  caustic: number;
  /** Degrees it leans into its way at full pace. */
  lean: number;
  /** The wall: its width on the top face (a share of the radius), and how much light it carries (edge-lit, bright white, as the end of a glass tube). */
  rim: number;
  rimGlow: number;
  /** How far the colors split as the glass bends them (chromatic aberration). */
  aberration: number;
  /** How bright the studio is in the glass (its reflections). */
  gloss: number;
  accent: string;
}

/** The orb gradient's Strip, as the orbs on Glass strip (inverse) see it. */
export interface StripValues {
  gradientTop: string;
  stripDark: string;
  stripNavy: string;
  stripBlue: string;
  stripSliverColor: string;
  stripCore: number;
  stripReach: number;
  stripLower: number;
  stripSoft: number;
  stripSliver: number;
  stripSliverAt: number;
  stripSliverWidth: number;
  gradientScale: number;
  gradientInner: number;
  gradientDispersion: number;
  chartInk: string;
}

const fieldVertex = /* glsl */ `
  varying vec2 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fieldFragment = /* glsl */ `
  uniform sampler2D uSheet;
  uniform vec2 uSheetSize;
  uniform vec2 uLens;
  uniform float uRadius, uFaint, uReveal, uMagnify, uShadow, uCaustic, uHave, uGrid, uGridSize, uUnit;
  uniform vec2 uLight, uUp;
  uniform vec3 uAccent, uInk;
  uniform float uFar;
  // The strip (Orb gradient › Strip).
  uniform vec3 uTop, uDark, uNavy, uBlue, uSliverColor;
  uniform float uCore, uReach, uLower, uSoft, uSliver, uSliverAt, uSliverWidth, uScale, uInner, uDispersion;
  varying vec2 vWorld;

  /** Ink (x) and what is marked (y) at a place on the plane: the sheet printed black and red on white, repeated. */
  vec2 inkAt(vec2 p) {
    if (uHave < 0.5) return vec2(0.0);
    // Down the sheet is toward the reader (+z), and the canvas texture runs up: so z is turned over, or the print reads mirrored.
    vec3 c = texture2D(uSheet, fract(vec2(p.x, -p.y) / uSheetSize + 0.5)).rgb;
    return vec2(1.0 - c.g, clamp(c.r - c.g, 0.0, 1.0));
  }

  /** The strip, as on the orbs: d pixels from its middle (> 0 below). */
  vec3 strip(float d) {
    float L = max(40.0, uScale * uUnit);
    d = (fract(d / L + 0.5) - 0.5) * L;
    float core = max(0.5, uCore * L);
    float reach = max(1.0, uReach * L) * (d > 0.0 ? uLower : 1.0);
    float out_ = abs(d) - core;
    vec3 c = mix(uBlue, uNavy, smoothstep(0.0, 0.55 * reach, out_));
    c = mix(c, uDark, smoothstep(0.3 * reach, reach, out_));
    float soft = max(0.5, uSoft * core);
    c = mix(uTop, c, smoothstep(-soft, soft, out_));
    float sx = (out_ - uSliverAt * core) / max(0.5, uSliverWidth * L);
    return mix(c, uSliverColor, exp(-sx * sx) * uSliver);
  }

  float gridLine(vec2 p) {
    vec2 g = abs(fract(p / uGridSize + 0.5) - 0.5) * uGridSize;
    float w = fwidth(p.x) + fwidth(p.y);
    return 1.0 - smoothstep(0.0, 0.9 * w, min(g.x, g.y));
  }

  void main() {
    vec2 d = vWorld - uLens;
    float r = length(d) / uRadius;
    float inside = 1.0 - smoothstep(0.985, 1.0, r);

    // Outside the lens: black, the grid and the research in white, faint.
    vec2 ink = inkAt(vWorld);
    vec3 color = vec3(1.0) * ink.x * uFaint + vec3(1.0) * gridLine(vWorld) * uGrid;
    // Its shadow, cast away from the light, soft; and the light it gathers, a bright crescent toward the far side of it.
    float s = length(vWorld - (uLens - uLight * uRadius * 0.12)) / uRadius;
    color *= 1.0 - uShadow * (1.0 - smoothstep(0.85, 1.25, s));
    float c = length(vWorld - (uLens + uLight * uRadius * 0.1)) / uRadius;
    float crescent = exp(-pow((c - 0.97) / 0.05, 2.0)) * smoothstep(-0.2, 0.6, dot(normalize(d + 1e-4), uLight));
    color += vec3(0.85, 0.92, 1.0) * crescent * uCaustic * (1.0 - inside);

    // Under the lens, as the orbs on Glass strip inverse: plain glass in the middle (the research crisp, magnified, ink on white), the strip
    // toward the edge, bending tighter toward the rim (as through curved glass) and splitting into its colors there.
    if (inside > 0.0) {
      vec2 seen = uLens + d / uMagnify;
      vec2 sharp = inkAt(seen);
      vec3 page = mix(vec3(0.985), mix(uInk, uAccent * 0.85, sharp.y / max(sharp.x, 1e-3)), clamp(sharp.x * 1.15 * uReveal, 0.0, 1.0));
      page = mix(page, uInk, gridLine(seen) * uGrid * 1.2);
      // Across the lens, up the screen (the strip lies across the screen, as on the orbs); bent tighter toward the rim.
      float across = dot(d, uUp) / uRadius;
      float bend = 1.0 / sqrt(max(0.08, 1.0 - 0.82 * r * r));
      vec3 band;
      for (int k = 0; k < 3; k++) {
        float spread = 1.0 + (float(k) - 1.0) * uDispersion * 6.0 * r * r;
        band[k] = strip(-across * bend * spread * uRadius * 1.6)[k];
      }
      float outer = uInner > 0.0 ? smoothstep(uInner, mix(uInner, 0.9, 0.65), r) : 1.0;
      vec3 lens = mix(page, band, outer);
      color = mix(color, lens, inside);
    }
    // The plane gives way to the dark far off.
    color *= 1.0 - smoothstep(uFar * 0.6, uFar, length(vWorld - uLens * 0.25));
    gl_FragColor = vec4(color, 1.0);
  }
`;

/** A flat glass disk, turned on a lathe: flat faces, the edge rounded. */
function diskGeometry(radius: number, thickness: number, bevel: number) {
  const h = Math.max(0.5, thickness);
  const b = Math.min(h * 0.5, Math.max(0.01, bevel));
  const points: THREE.Vector2[] = [new THREE.Vector2(0, 0)];
  const arc = (cx: number, cy: number, from: number, to: number) => {
    for (let k = 0; k <= 12; k++) {
      const t = from + ((to - from) * k) / 12;
      points.push(new THREE.Vector2(cx + Math.cos(t) * b, cy + Math.sin(t) * b));
    }
  };
  points.push(new THREE.Vector2(radius - b, 0));
  arc(radius - b, b, -Math.PI / 2, 0);
  arc(radius - b, h - b, 0, Math.PI / 2);
  points.push(new THREE.Vector2(0, h));
  return new THREE.LatheGeometry(points, 192);
}

/** The disk's wall, turned on a lathe: a band of glass round its edge, its top and bottom faces (width w), its outside rounded, its inside straight. */
function rimGeometry(radius: number, thickness: number, bevel: number, width: number) {
  const h = Math.max(0.5, thickness);
  const b = Math.min(h * 0.5, Math.max(0.01, bevel));
  const w = Math.min(radius * 0.9, Math.max(b + 0.5, width));
  const points: THREE.Vector2[] = [new THREE.Vector2(radius - w, 0), new THREE.Vector2(radius - b, 0)];
  const arc = (cx: number, cy: number, from: number, to: number) => {
    for (let k = 0; k <= 12; k++) {
      const t = from + ((to - from) * k) / 12;
      points.push(new THREE.Vector2(cx + Math.cos(t) * b, cy + Math.sin(t) * b));
    }
  };
  arc(radius - b, b, -Math.PI / 2, 0);
  arc(radius - b, h - b, 0, Math.PI / 2);
  points.push(new THREE.Vector2(radius - w, h), new THREE.Vector2(radius - w, 0));
  return new THREE.LatheGeometry(points, 192);
}

/** A studio for the glass to reflect, crisp: black, with hard-edged light panels (a large softbox up and to the left, strip lights either side, a floor card). */
function studio() {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x000000);
  const panel = (w: number, h: number, intensity: number, at: [number, number, number]) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(intensity, intensity, intensity), side: THREE.DoubleSide }));
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  panel(6, 4, 6, [-6, 9, -4]);
  panel(1.2, 9, 3, [9, 4, 2]);
  panel(1.2, 9, 2.2, [-9, 4, 5]);
  panel(8, 2, 1.2, [0, 10, 8]);
  panel(10, 10, 0.25, [0, -9, 0]);
  return room;
}

/** The petri dish: the research laid flat on a plane seen from above at an angle, and the lens a disk of glass sliding across it. */
export function createPetri(host: HTMLCanvasElement) {
  const canvas = document.createElement("canvas");
  canvas.className = host.className;
  canvas.setAttribute("aria-hidden", "true");
  host.after(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio));
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(0x000000, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const pmrem = new THREE.PMREMGenerator(renderer);
  // No blur: the panels' edges stay hard in the glass, so it reads polished, not frosted.
  const environment = pmrem.fromScene(studio(), 0).texture;
  scene.environment = environment;

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -20000, 20000);

  const uniforms = {
    uSheet: { value: null as THREE.Texture | null },
    uSheetSize: { value: new THREE.Vector2(SHEET.width, SHEET.height) },
    uLens: { value: new THREE.Vector2() },
    uRadius: { value: 100 },
    uFaint: { value: 0.07 },
    uReveal: { value: 0.85 },
    uMagnify: { value: 1.3 },
    uShadow: { value: 0.6 },
    uCaustic: { value: 0.35 },
    uHave: { value: 0 },
    uGrid: { value: 0.06 },
    uGridSize: { value: 48 },
    uUnit: { value: 1 },
    uLight: { value: new THREE.Vector2(0.6, 0.8) },
    uUp: { value: new THREE.Vector2(0, -1) },
    uAccent: { value: new THREE.Color("#3a7fe0") },
    uInk: { value: new THREE.Color("#16140d") },
    uFar: { value: 3000 },
    uTop: { value: new THREE.Color() },
    uDark: { value: new THREE.Color() },
    uNavy: { value: new THREE.Color() },
    uBlue: { value: new THREE.Color() },
    uSliverColor: { value: new THREE.Color() },
    uCore: { value: 0.07 },
    uReach: { value: 0.2 },
    uLower: { value: 1.35 },
    uSoft: { value: 0.35 },
    uSliver: { value: 0.85 },
    uSliverAt: { value: 0 },
    uSliverWidth: { value: 0.004 },
    uScale: { value: 300 },
    uInner: { value: 0.5 },
    uDispersion: { value: 0.012 },
  };
  const fieldMaterial = new THREE.ShaderMaterial({ uniforms, vertexShader: fieldVertex, fragmentShader: fieldFragment });
  const field = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000), fieldMaterial);
  field.rotation.x = -Math.PI / 2;
  scene.add(field);

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0,
    transmission: 1,
    thickness: 20,
    ior: 1.5,
    clearcoat: 1,
    clearcoatRoughness: 0,
    specularIntensity: 1,
    envMapIntensity: 1.6,
    dispersion: 6,
    // A little blue where the glass is thick.
    attenuationColor: new THREE.Color("#9db8ff"),
    attenuationDistance: 400,
  });
  // The wall: edge-lit glass, bright white where it is seen edge-on, as the end of a tube; reflective, and splitting colors too.
  const wall = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.55,
    metalness: 0,
    roughness: 0,
    transmission: 0.5,
    thickness: 10,
    ior: 1.5,
    dispersion: 6,
    clearcoat: 1,
    clearcoatRoughness: 0,
    envMapIntensity: 1.6,
    side: THREE.DoubleSide,
  });
  const lens = new THREE.Group();
  const core = new THREE.Mesh(new THREE.BufferGeometry(), glass);
  const rimMesh = new THREE.Mesh(new THREE.BufferGeometry(), wall);
  lens.add(core, rimMesh);
  scene.add(lens);
  let shape = "";

  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const lean = new THREE.Vector2();

  /** Where a place on the screen (pixels from the top left) lies on the field. */
  const onField = (x: number, y: number, width: number, height: number) => {
    ray.setFromCamera(new THREE.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    return ray.ray.intersectPlane(ground, hit) ? hit.clone() : new THREE.Vector3();
  };
  // The shader writes what it is given straight to the screen: so the colors as they are written, not turned linear.
  const color = (target: THREE.Color, hex: string) => target.setRGB(...(channels(hex) as [number, number, number]), THREE.LinearSRGBColorSpace);

  return {
    setSheet(print: HTMLCanvasElement) {
      uniforms.uSheet.value?.dispose();
      const texture = new THREE.CanvasTexture(print);
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      texture.colorSpace = THREE.NoColorSpace;
      uniforms.uSheet.value = texture;
      uniforms.uHave.value = 1;
    },
    draw(frame: PetriFrame, dt: number) {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      if (canvas.width !== Math.round(width * renderer.getPixelRatio()) || canvas.height !== Math.round(height * renderer.getPixelRatio())) renderer.setSize(width, height, false);
      const v = frame.values;
      const e = frame.strip;
      // One unit a page pixel, across the screen; the camera up and round at its angles, looking at the middle of the field.
      Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 });
      const el = THREE.MathUtils.degToRad(Math.min(89.5, v.elevation));
      const az = THREE.MathUtils.degToRad(v.azimuth);
      camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(5000);
      camera.up.set(0, 1, 0);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      // The lens: its middle where the roller is, its radius the orb's.
      const at = onField(frame.x, frame.y, width, height);
      const radius = frame.radius;
      const key = `${Math.round(radius)}:${v.thickness}:${v.bevel}:${v.rim}`;
      if (key !== shape) {
        core.geometry.dispose();
        rimMesh.geometry.dispose();
        // The core inside the wall, a hair thinner, so the wall's faces read as its own.
        const inner = radius * (1 - Math.max(0.01, v.rim)) + 0.5;
        core.geometry = diskGeometry(inner, radius * v.thickness * 0.97, radius * v.thickness * 0.2);
        core.position.y = radius * v.thickness * 0.015;
        rimMesh.geometry = rimGeometry(radius, radius * v.thickness, radius * v.bevel, radius * v.rim);
        shape = key;
      }
      glass.ior = wall.ior = v.ior;
      glass.thickness = radius * v.thickness;
      wall.thickness = radius * v.rim;
      glass.envMapIntensity = wall.envMapIntensity = v.gloss;
      glass.dispersion = wall.dispersion = v.aberration;
      wall.emissiveIntensity = v.rimGlow;
      glass.attenuationDistance = radius * 2;
      // It leans a little into its way while moving, and settles flat.
      const ahead = onField(frame.x + frame.vx * 0.1, frame.y + frame.vy * 0.1, width, height).sub(at);
      const pace = Math.min(1, ahead.length() / Math.max(1, radius * 0.6));
      const target = new THREE.Vector2(ahead.x, ahead.z).normalize().multiplyScalar(pace * THREE.MathUtils.degToRad(v.lean));
      lean.lerp(Number.isFinite(target.x) ? target : new THREE.Vector2(), 1 - Math.exp(-dt * 6));
      lens.position.set(at.x, 0.5, at.z);
      lens.rotation.set(lean.y, 0, -lean.x);

      // Up the screen, on the field: for the strip to lie across the screen in the lens, as it does on the orbs.
      const up = onField(width / 2, height / 2 - 100, width, height).sub(onField(width / 2, height / 2, width, height));
      uniforms.uUp.value.set(up.x, up.z).normalize();
      uniforms.uLens.value.set(at.x, at.z);
      uniforms.uRadius.value = radius;
      uniforms.uFaint.value = v.faint;
      uniforms.uReveal.value = v.reveal;
      uniforms.uMagnify.value = v.magnify;
      uniforms.uShadow.value = v.shadow;
      uniforms.uCaustic.value = v.caustic;
      uniforms.uGrid.value = v.grid;
      uniforms.uGridSize.value = v.gridSize;
      color(uniforms.uAccent.value, v.accent);
      color(uniforms.uInk.value, e.chartInk);
      uniforms.uSheetSize.value.set(SHEET.width * v.fieldScale, SHEET.height * v.fieldScale);
      uniforms.uFar.value = Math.max(width, height) * 1.6;
      uniforms.uLight.value.set(Math.sin(az + Math.PI * 0.75), Math.cos(az + Math.PI * 0.75)).normalize();
      // The strip, as on the orbs (its scale against the orb's own: one strip-length to so many of its radius, as there).
      color(uniforms.uTop.value, e.gradientTop);
      color(uniforms.uDark.value, e.stripDark);
      color(uniforms.uNavy.value, e.stripNavy);
      color(uniforms.uBlue.value, e.stripBlue);
      color(uniforms.uSliverColor.value, e.stripSliverColor);
      Object.assign(uniforms.uCore, { value: e.stripCore });
      Object.assign(uniforms.uReach, { value: e.stripReach });
      Object.assign(uniforms.uLower, { value: e.stripLower });
      Object.assign(uniforms.uSoft, { value: e.stripSoft });
      Object.assign(uniforms.uSliver, { value: e.stripSliver });
      Object.assign(uniforms.uSliverAt, { value: e.stripSliverAt });
      Object.assign(uniforms.uSliverWidth, { value: e.stripSliverWidth });
      Object.assign(uniforms.uScale, { value: e.gradientScale });
      Object.assign(uniforms.uInner, { value: e.gradientInner });
      Object.assign(uniforms.uDispersion, { value: e.gradientDispersion });
      uniforms.uUnit.value = frame.unit;
      renderer.render(scene, camera);
    },
    show(on: boolean) {
      canvas.style.display = on ? "" : "none";
    },
    destroy() {
      uniforms.uSheet.value?.dispose();
      core.geometry.dispose();
      rimMesh.geometry.dispose();
      glass.dispose();
      wall.dispose();
      fieldMaterial.dispose();
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
