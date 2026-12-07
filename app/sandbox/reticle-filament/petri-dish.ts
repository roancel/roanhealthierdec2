import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { SHEET } from "./sheet-size";

/** What the petri dish is drawn from: the lens's place on the screen (page pixels), its radius there, and the panel's values. */
export interface PetriFrame {
  x: number;
  y: number;
  radius: number;
  /** How fast it is going, page pixels a second (for its lean). */
  vx: number;
  vy: number;
  values: PetriValues;
}

export interface PetriValues {
  /** Degrees the camera looks down at the field (35.26 is true isometric), and turned about it. */
  elevation: number;
  azimuth: number;
  /** The disk: its thickness and the rounding of its edges, as shares of its radius; how strongly it bends. */
  thickness: number;
  bevel: number;
  ior: number;
  /** The field: how faint its research is, how bright under the lens, how much the lens magnifies it, and its size on the plane. */
  faint: number;
  reveal: number;
  magnify: number;
  fieldScale: number;
  /** The disk's shadow on the field and the bright crescent of light it gathers. */
  shadow: number;
  caustic: number;
  /** Degrees it leans into its way at full pace. */
  lean: number;
  accent: string;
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
  uniform float uRadius, uFaint, uReveal, uMagnify, uShadow, uCaustic, uHave;
  uniform vec2 uLight;
  uniform vec3 uAccent;
  uniform float uFar;
  varying vec2 vWorld;

  /** Ink (r) and what is marked (g) at a place on the plane: the sheet printed black and red on white, repeated. */
  vec2 inkAt(vec2 p) {
    if (uHave < 0.5) return vec2(0.0);
    // Down the sheet is toward the reader (+z), and the canvas texture runs up: so z is turned over, or the print reads mirrored.
    vec3 c = texture2D(uSheet, fract(vec2(p.x, -p.y) / uSheetSize + 0.5)).rgb;
    float ink = 1.0 - c.g;
    return vec2(ink, clamp(c.r - c.g, 0.0, 1.0));
  }

  void main() {
    vec2 d = vWorld - uLens;
    float r = length(d) / uRadius;
    // Under the lens: the field magnified about its middle, and lit up; a soft edge just inside the rim.
    float inside = 1.0 - smoothstep(0.9, 1.0, r);
    vec2 seen = mix(vWorld, uLens + d / uMagnify, inside);
    vec2 ink = inkAt(seen);
    float strength = mix(uFaint, uReveal, inside);
    vec3 print_ = mix(vec3(1.0), uAccent, ink.y / max(ink.x, 1e-3));
    vec3 color = print_ * ink.x * strength;
    // Its shadow, cast away from the light, soft; and the light it gathers, a bright crescent toward the far side of it.
    float s = length(vWorld - (uLens - uLight * uRadius * 0.22)) / uRadius;
    color *= 1.0 - uShadow * (1.0 - smoothstep(0.75, 1.25, s)) * (1.0 - inside * 0.85);
    float c = length(vWorld - (uLens + uLight * uRadius * 0.18)) / uRadius;
    float crescent = exp(-pow((c - 0.86) / 0.07, 2.0)) * smoothstep(-0.2, 0.6, dot(normalize(d + 1e-4), uLight));
    color += vec3(0.85, 0.92, 1.0) * crescent * uCaustic;
    // The plane gives way to the dark far off.
    color *= 1.0 - smoothstep(uFar * 0.55, uFar, length(vWorld - uLens * 0.25));
    gl_FragColor = vec4(color, 1.0);
  }
`;

/** A flat glass disk, turned on a lathe: flat faces, the edge rounded. */
function diskGeometry(radius: number, thickness: number, bevel: number) {
  const h = Math.max(0.5, thickness);
  const b = Math.min(h * 0.5, Math.max(0.01, bevel));
  const points: THREE.Vector2[] = [new THREE.Vector2(0, 0)];
  const arc = (cx: number, cy: number, from: number, to: number) => {
    for (let k = 0; k <= 10; k++) {
      const t = from + ((to - from) * k) / 10;
      points.push(new THREE.Vector2(cx + Math.cos(t) * b, cy + Math.sin(t) * b));
    }
  };
  points.push(new THREE.Vector2(radius - b, 0));
  arc(radius - b, b, -Math.PI / 2, 0);
  arc(radius - b, h - b, 0, Math.PI / 2);
  points.push(new THREE.Vector2(0, h));
  return new THREE.LatheGeometry(points, 160);
}

/** The petri dish: the research laid flat on a plane seen from above at an angle, and the lens a disk of glass sliding across it. */
export function createPetri(host: HTMLCanvasElement) {
  const canvas = document.createElement("canvas");
  canvas.className = host.className;
  canvas.setAttribute("aria-hidden", "true");
  host.after(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environment = environment;

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -20000, 20000);

  const uniforms = {
    uSheet: { value: null as THREE.Texture | null },
    uSheetSize: { value: new THREE.Vector2(SHEET.width, SHEET.height) },
    uLens: { value: new THREE.Vector2() },
    uRadius: { value: 100 },
    uFaint: { value: 0.035 },
    uReveal: { value: 0.85 },
    uMagnify: { value: 1.3 },
    uShadow: { value: 0.6 },
    uCaustic: { value: 0.35 },
    uHave: { value: 0 },
    uLight: { value: new THREE.Vector2(0.6, 0.8) },
    uAccent: { value: new THREE.Color("#3a7fe0") },
    uFar: { value: 3000 },
  };
  const field = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000), new THREE.ShaderMaterial({ uniforms, vertexShader: fieldVertex, fragmentShader: fieldFragment }));
  field.rotation.x = -Math.PI / 2;
  scene.add(field);

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.02,
    transmission: 1,
    thickness: 20,
    ior: 1.5,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    specularIntensity: 1,
    envMapIntensity: 1.4,
    attenuationColor: new THREE.Color("#cfe2ff"),
    attenuationDistance: 600,
  });
  const lens = new THREE.Mesh(new THREE.BufferGeometry(), glass);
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
      // One unit a page pixel, across the screen; the camera up and round at its angles, looking at the middle of the field.
      Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 });
      const el = THREE.MathUtils.degToRad(v.elevation);
      const az = THREE.MathUtils.degToRad(v.azimuth);
      camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(5000);
      camera.up.set(0, 1, 0);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      // The lens: its middle where the roller is, its radius the orb's (as wide on the screen, the field foreshortened under it).
      const at = onField(frame.x, frame.y, width, height);
      const radius = frame.radius;
      const key = `${Math.round(radius)}:${v.thickness}:${v.bevel}`;
      if (key !== shape) {
        lens.geometry.dispose();
        lens.geometry = diskGeometry(radius, radius * v.thickness, radius * v.bevel);
        shape = key;
      }
      glass.ior = v.ior;
      glass.thickness = radius * v.thickness;
      // It leans a little into its way while moving, and settles flat.
      const ahead = onField(frame.x + frame.vx * 0.1, frame.y + frame.vy * 0.1, width, height).sub(at);
      const pace = Math.min(1, ahead.length() / Math.max(1, radius * 0.6));
      const target = new THREE.Vector2(ahead.x, ahead.z).normalize().multiplyScalar(pace * THREE.MathUtils.degToRad(v.lean));
      lean.lerp(Number.isFinite(target.x) ? target : new THREE.Vector2(), 1 - Math.exp(-dt * 6));
      lens.position.set(at.x, 0.5, at.z);
      lens.rotation.set(lean.y, 0, -lean.x);

      uniforms.uLens.value.set(at.x, at.z);
      uniforms.uRadius.value = radius;
      uniforms.uFaint.value = v.faint;
      uniforms.uReveal.value = v.reveal;
      uniforms.uMagnify.value = v.magnify;
      uniforms.uShadow.value = v.shadow;
      uniforms.uCaustic.value = v.caustic;
      uniforms.uAccent.value.set(v.accent);
      uniforms.uSheetSize.value.set(SHEET.width * v.fieldScale, SHEET.height * v.fieldScale);
      uniforms.uFar.value = Math.max(width, height) * 1.6;
      // The light from the upper left and behind, as the gloss on the orbs: its way across the field.
      uniforms.uLight.value.set(Math.sin(az + Math.PI * 0.75), Math.cos(az + Math.PI * 0.75)).normalize();
      renderer.render(scene, camera);
    },
    show(on: boolean) {
      canvas.style.display = on ? "" : "none";
    },
    destroy() {
      uniforms.uSheet.value?.dispose();
      lens.geometry.dispose();
      glass.dispose();
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
