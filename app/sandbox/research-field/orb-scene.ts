import * as THREE from "three";
import { type Camera, project } from "./camera";
import { FADE_STOPS, type Look, SHIFT } from "./look";
import { ICON_REACH, printIcons } from "./icons";
import { printRamp } from "./ramps";
import { MAX_ORBS } from "./orb-motion";
import { LAMP, PHOTON_REACH, PHOTON_SIZE, castPhotons } from "./photons";
import { SHEET } from "./sheet-size";

const num = (value: number) => value.toFixed(4);
const steps = FADE_STOPS.slice(1).map(([t, a], i) => {
  const [t0, a0] = FADE_STOPS[i];
  return `if (t < ${num(t)}) return mix(${num(a0)}, ${num(a)}, (t - ${num(t0)}) / ${num(t - t0)});`;
}).join("\n    ");

/** The room everything stands in: the printed floor, the balls on it and the lamps above it, for any line of sight. */
const world = /* glsl */ `
  precision highp float;
  precision highp int;
  uniform sampler2D uSheet, uPhotons;
  uniform mat3 uCamera;
  uniform vec2 uPage, uFade, uYaw;
  uniform vec3 uEye;
  uniform vec4 uOrbs[${MAX_ORBS}];
  uniform int uCount;
  uniform vec3 uLabels[${MAX_ORBS}];
  uniform vec3 uStains[${MAX_ORBS}];
  uniform float uColorText;
  uniform float uBright, uSoft, uCast;
  uniform float uDistance, uScale, uFrom, uInk, uPaper, uVeil, uEdges, uShadow, uReflect, uEdge, uIor, uReveal;

  const vec3 LAMP = normalize(vec3(${LAMP.map(num).join(", ")}));

  float veil(vec2 page) {
    float t = (length(page / uFade) - uFrom) / (1.0 - uFrom);
    if (t <= 0.0) return 1.0;
    ${steps}
    return 0.0;
  }
  // Into the room's own directions: the lamps stay where they are however the sheet is turned.
  vec2 yaw(vec2 v) { return vec2(v.x * uYaw.x + v.y * uYaw.y, -v.x * uYaw.y + v.y * uYaw.x); }

  /** The print alone, as light: 1 is bare paper. */
  vec3 print_(vec2 at, vec2 dx, vec2 dy, float ink, float reveal, vec4 hue) {
    vec2 k = vec2(1.0, -1.0) / (uScale * vec2(${num(SHEET.width)}, ${num(SHEET.height)}));
    vec2 uv = at * k + 0.5;
    uv.y += floor(uv.x) * ${num(SHIFT)};
    vec3 color = textureGrad(uSheet, uv, dx * k, dy * k).rgb;
    // The same strokes as strong as they were, in another color.
    float stroke = clamp((1.0 - dot(color, vec3(0.2126, 0.7152, 0.0722))) * 1.35, 0.0, 1.0);
    color = mix(color, mix(vec3(1.0), hue.rgb, stroke), hue.a);
    vec3 seen = uCamera * vec3(at, 0.0);
    vec2 onPage = seen.xy * uDistance / max(1.0, uDistance - seen.z);
    vec2 q = pow(abs(onPage) / (uPage * 0.5), vec2(2.6));
    float edges = smoothstep(1.0 - uEdges, 1.0, pow(q.x + q.y, 1.0 / 2.6));
    float hidden = 1.0 - (1.0 - veil(onPage) * uVeil) * (1.0 - edges);
    color = mix(vec3(1.0), color, ink * (1.0 - hidden * (1.0 - reveal)));
    return pow(color, vec3(2.2));
  }
  /** The color of the label of whichever ball lies over a place, and how far over it. */
  vec4 under(vec2 at) {
    vec4 hue = vec4(0.0);
    for (int i = 0; i < uCount; i++) {
      float over = (1.0 - smoothstep(0.82, 1.12, length(at - uOrbs[i].xy) / uOrbs[i].z)) * uColorText;
      if (over > hue.a) hue = vec4(uLabels[i], over);
    }
    return hue;
  }
  /** What light reaches the floor: the lamp's, past or through every ball, and the room's. */
  vec3 lit(vec2 at) {
    vec3 direct = vec3(1.0);
    float around = 1.0;
    for (int i = 0; i < uCount; i++) {
      vec2 q = yaw((at - uOrbs[i].xy) / uOrbs[i].z);
      float d2 = dot(q, q);
      if (d2 > 40.0) continue;
      around *= 1.0 - 0.42 / pow(1.0 + d2, 1.5);
      vec2 uv = q / ${num(2 * PHOTON_REACH)} + 0.5;
      if (all(greaterThan(uv, vec2(0.004))) && all(lessThan(uv, vec2(0.996)))) {
        vec4 lamp = textureLod(uPhotons, uv, 0.0);
        vec3 past = vec3(1.0 - lamp.a);
        // What came through the glass has its color.
        direct *= past + max(vec3(0.0), lamp.rgb - past) * uStains[i] * uCast;
      }
    }
    vec3 light = around * 0.5 + direct * 0.5;
    return mix(vec3(1.0), light, min(1.0, uShadow)) * mix(vec3(1.0), light, max(0.0, uShadow - 1.0));
  }
  float panel(vec3 d, vec3 to, vec2 size, float round, float soft) {
    float facing = dot(d, to);
    if (facing <= 0.02) return 0.0;
    vec3 u = normalize(cross(vec3(0.0, 0.0, 1.0), to)), v = cross(to, u);
    vec2 q = abs(vec2(dot(d, u), dot(d, v)) / facing) - size + round;
    float far = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - round;
    return 1.0 - smoothstep(-soft, soft, far);
  }
  /** A photographer's room: pale walls, black flags standing low around it, a big soft box, a strip and a back light. */
  vec3 studio(vec3 dir) {
    vec3 d = vec3(yaw(dir.xy), dir.z);
    float walls = mix(0.30, 0.92, smoothstep(0.0, 0.85, d.z));
    // The lamp lights its own side of the room more than the other.
    walls *= mix(1.0, 0.62 + 0.62 * (0.5 + 0.5 * dot(normalize(d.xy + 1e-4), normalize(LAMP.xy))), 1.0 - smoothstep(0.5, 1.0, d.z));
    float around = atan(d.y, d.x);
    float flags = smoothstep(-0.25, 0.35, sin(around * 2.0 + 0.5)) * smoothstep(0.02, 0.1, d.z) * (1.0 - smoothstep(0.22, 0.5, d.z));
    flags += 0.5 * smoothstep(0.35, 0.6, d.z) * (1.0 - smoothstep(0.62, 0.8, d.z)) * smoothstep(0.1, 0.7, sin(around + 0.4));
    walls *= 1.0 - min(1.0, uEdge * 1.6) * 0.8 * flags;
    vec3 light = vec3(walls) * vec3(0.985, 0.99, 1.0);
    float key = panel(d, LAMP, vec2(0.34, 0.22), 0.12 + 0.1 * uSoft, 0.03 + 0.26 * uSoft);
    key *= mix(1.0, key, uSoft);
    light = mix(light, vec3(25.0, 24.6, 24.0) * mix(1.0, 0.62, uSoft) * uReflect * mix(0.7, 1.0, smoothstep(-0.2, 0.9, d.y - d.x)), key);
    light += vec3(9.0, 9.2, 9.6) * uReflect * panel(d, normalize(vec3(0.80, -0.56, 0.22)), vec2(0.5, 0.06), 0.05, 0.02 + 0.12 * uSoft) * mix(0.8, 0.5, uSoft);
    light += vec3(5.0) * uReflect * panel(d, normalize(vec3(0.1, 0.94, 0.34)), vec2(0.75, 0.10), 0.08, 0.04 + 0.14 * uSoft) * mix(1.0, 0.6, uSoft);
    light += vec3(2.5) * uReflect * panel(d, normalize(vec3(-0.7, -0.62, 0.36)), vec2(0.08, 0.22), 0.07, 0.04 + 0.12 * uSoft);
    return light;
  }
  /** The share of light the surface turns back. */
  float fresnel(float c, float ior) {
    float g = sqrt(max(0.0, ior * ior - 1.0 + c * c));
    float a = (c - g) / (c + g), b = (c * (g + c) - 1.0) / (c * (g - c) + 1.0);
    return clamp(0.5 * a * a * (1.0 + b * b), 0.0, 1.0);
  }
  vec3 floor_(vec3 o, vec3 d, float ink, float blur) {
    vec2 at = o.xy - d.xy * (o.z / min(d.z, -0.004));
    vec2 g = vec2(blur, 0.0) / max(0.15, -d.z);
    return mix(vec3(0.97), print_(at, g.xy, g.yx, ink, uReveal, under(at)) * lit(at), smoothstep(0.004, 0.12, -d.z));
  }
  vec3 plain(vec3 o, vec3 d) {
    return d.z < -0.004 ? floor_(o, d, uInk, 1.4) : studio(d);
  }
  /** Looking out from one ball: another ball, glass too, or the floor, or the room. */
  vec3 look(vec3 o, vec3 d, int self) {
    float best = 1e9;
    int found = -1;
    for (int i = 0; i < uCount; i++) {
      if (i == self) continue;
      vec3 c = o - uOrbs[i].xyw;
      float b = dot(c, d), q = b * b - dot(c, c) + uOrbs[i].z * uOrbs[i].z;
      if (q <= 0.0) continue;
      float t = -b - sqrt(q);
      if (t > 0.5 && t < best) { best = t; found = i; }
    }
    if (found < 0 || (d.z < 0.0 && -o.z / d.z < best)) return plain(o, d);
    vec3 center = uOrbs[found].xyw;
    float radius = uOrbs[found].z;
    vec3 at = o + d * best;
    vec3 n = (at - center) / radius;
    float f = fresnel(max(0.02, -dot(d, n)), uIor);
    vec3 t = refract(d, n, 1.0 / uIor);
    vec3 far = n - 2.0 * dot(n, t) * t;
    vec3 out_ = refract(t, -far, uIor);
    return mix(plain(center + far * radius, out_), studio(reflect(d, n)), f) * 0.97;
  }
  vec3 shown(vec3 light) { return pow(clamp(light, 0.0, 1.0), vec3(1.0 / 2.2)); }
`;

const floorVertex = /* glsl */ `
  out vec2 vAt;
  void main() {
    vAt = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const floorFragment = /* glsl */ `
  ${world}
  in vec2 vAt;
  out vec4 outColor;
  void main() {
    outColor = vec4(shown(print_(vAt, dFdx(vAt), dFdy(vAt), uPaper, 0.0, under(vAt)) * lit(vAt)), 1.0);
  }
`;

const ballVertex = /* glsl */ `
  uniform vec4 uBall;
  out vec3 vAt;
  void main() {
    vAt = uBall.xyw + position * uBall.z;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const ballFragment = /* glsl */ `
  ${world}
  in vec3 vAt;
  out vec4 outColor;
  uniform vec4 uBall;
  uniform vec3 uTint;
  uniform sampler2D uRamps;
  uniform float uRich, uSoftEdge, uWave, uBend;
  uniform float uBlend, uLean, uAngle;
  uniform int uSelf, uIcon;
  uniform sampler2D uIcons;
  uniform vec3 uIconColor;
  uniform float uIconSize;

  uniform float uDispersion, uMagnify, uColor, uDensity;

  void main() {
    vec3 center = uBall.xyw;
    float radius = uBall.z;
    vec3 ray = normalize(vAt - uEye);
    vec3 eye = (uEye - center) / radius;
    float b = dot(eye, ray);
    vec3 nearest = eye - ray * b;
    float r = length(nearest);
    vec3 n = normalize(nearest * min(1.0, 0.9996 / max(r, 1e-4)) - ray * sqrt(max(0.0, 1.0 - r * r)));
    float facing = clamp(-dot(ray, n), 0.0, 1.0);
    float f = fresnel(facing, uIor);

    // Through it, as each color goes. What lies straight behind the middle stays there, and is magnified about itself.
    vec3 through = normalize(-eye);
    vec2 middle = through.xy / max(0.2, -through.z);
    float spread = 1.0 / (uMagnify * max(0.12, 2.0 / uIor - 1.0));
    vec3 color = vec3(0.0);
    vec3 beyond = vec3(0.0);
    vec3 t, far;
    vec3 icon = vec3(0.0);
    // It stands across the middle of the ball, square to the reader.
    vec3 right = vec3(1.0, 0.0, 0.0) * uCamera, up = vec3(0.0, 1.0, 0.0) * uCamera, toUs = vec3(0.0, 0.0, 1.0) * uCamera;
    for (int c = 0; c < 3; c++) {
      float ior = uIor + (float(c) - 1.0) * uDispersion;
      t = refract(ray, n, 1.0 / ior);
      far = n - 2.0 * dot(n, t) * t;
      vec3 o = refract(t, -far, ior);
      vec2 foot = far.xy + o.xy / max(0.04, -o.z) * (far.z + 1.02);
      foot = middle + (foot - middle) * spread;
      if (uIcon >= 0) {
        vec3 met = n - t * (dot(n, toUs) / min(dot(t, toUs), -0.05));
        // Part of the way it would be seen if it only stood there, and part of the way type on the paper is.
        vec3 asType = vec3(foot - middle, 0.0) * uMagnify;
        vec2 uv = mix(vec2(dot(met, right), -dot(met, up)) * uIor, vec2(dot(asType, right), -dot(asType, up)), uBend) / uIconSize;
        vec2 cell = clamp(uv / ${num(2 * ICON_REACH)} + 0.5, 0.01, 0.99);
        cell = (cell + vec2(float(uIcon % 2), float(uIcon / 2))) * 0.5;
        icon[c] = textureGrad(uIcons, cell, dFdx(cell), dFdy(cell)).r;
      }
      vec2 dx = dFdx(foot), dy = dFdy(foot);
      dx *= min(1.0, 0.7 / max(1e-5, length(dx)));
      dy *= min(1.0, 0.7 / max(1e-5, length(dy)));
      vec2 at = center.xy + foot * radius;
      // The type goes the way it was; the light on the paper goes the way light goes.
      vec2 true_ = center.xy + (far.xy + o.xy / max(0.04, -o.z) * (far.z + 1.0)) * radius;
      // Besides the lamp, the whole bright room fills the ball, and most where the lamp comes out of it.
      vec2 away = -normalize(vec2(LAMP.x * uYaw.x - LAMP.y * uYaw.y, LAMP.x * uYaw.y + LAMP.y * uYaw.x));
      vec3 filled = mix(lit(true_), vec3(1.0), 0.88) * (1.0 + 0.06 * dot((uCamera * n).xy, (uCamera * vec3(away, 0.0)).xy));
      vec3 paper = print_(at, dx * radius, dy * radius, uInk, uReveal, vec4(uLabels[uSelf], uColorText)) * filled;
      float seen = smoothstep(0.08, 0.5, -o.z);
      if (c == 0 && seen < 1.0) beyond = look(center + far * radius, o, uSelf);
      color[c] = mix(seen < 1.0 ? beyond : paper, paper, seen)[c];
      // Another ball in the way is seen before the paper is.
      if (c == 1) {
        for (int i = 0; i < uCount; i++) {
          if (i == uSelf) continue;
          vec3 from = center + far * radius - uOrbs[i].xyw;
          float h = dot(from, o), q = h * h - dot(from, from) + uOrbs[i].z * uOrbs[i].z;
          if (q > 0.0 && -h - sqrt(q) > 0.5 && (o.z >= 0.0 || -(center.z + far.z * radius) / o.z > -h - sqrt(q))) color = look(center + far * radius, o, uSelf);
        }
      }
    }
    // Glass is never quite nothing: it takes a little on the way, a trace more red than blue.
    float way = -2.0 * dot(n, t);
    vec3 takes = vec3(1.0, 0.82, 0.72) * uDensity;
    // Where in the ball this line of sight mostly runs, along the way its color changes.
    vec3 within = uCamera * mix(n, 0.5 * (n + far), 0.35);
    float run = clamp(0.5 + dot(within.xy, vec2(cos(uAngle), sin(uAngle))) * 0.5 / max(0.15, uBlend), 0.0, 1.0);
    run = run * run * (3.0 - 2.0 * run);
    vec3 stained = -log(clamp(uTint, 0.015, 1.0)) * uColor * 0.8 * mix(1.0, 2.9 * pow(run, 1.9), uLean);
    vec3 passed = exp(-(takes + stained) * way);
    color *= (1.0 - f) * (1.0 - f) * passed * uBright;

    // Its color, deep in the glass: from clear, through a thin bleed of color, to black.
    vec3 ramp = vec3(1.0);
    if (uRich > 0.0) {
      // It keeps to the edge of the ball, whole all the way around: broad at the bottom, thinner and thinner up the sides.
      vec2 disc = (uCamera * n).xy;
      float around = atan(disc.x, -disc.y) + 0.10 * sin(uWave);
      float low = 0.5 + 0.5 * cos(around);
      float wide = uSoftEdge * 0.86 * pow(low, 1.35) * (1.0 + 0.07 * sin(around * 2.0 + uWave * 1.3) * low);
      // By how far around the ball it has turned from us, rather than how far across, so that it does not crowd at the rim.
      float out_ = mix(r, 1.0 - acos(min(r, 1.0)) / 1.5708, 0.8);
      float along = 1.0 - (1.0 - out_) / max(wide, 0.001);
      ramp = pow(textureLod(uRamps, vec2(clamp(along, 0.001, 0.999), 0.5), 0.0).rgb, vec3(2.2));
      ramp = mix(vec3(1.0), ramp, uRich * smoothstep(0.02, 0.30, low));
      // At the very edge the glass would give back little of it; there the color is its own light.
      color = mix(color * ramp, ramp, 0.85 * uRich * smoothstep(0.5, 0.82, along) * smoothstep(0.02, 0.30, low));
    }
    float dark = 1.0 - dot(ramp, vec3(0.2126, 0.7152, 0.0722));

    // Some is turned back inside at the far wall, crosses again and comes out on this side: the second, upside-down room.
    vec3 t2 = reflect(t, -far);
    vec3 side = far - 2.0 * dot(far, t2) * t2;
    vec3 o2 = refract(t2, -side, uIor);
    color += (1.0 - f) * (1.0 - f) * f * passed * passed * look(center + side * radius, o2, uSelf);
    
    // Off the polished outside.
    vec3 off = look(center + n * radius, reflect(ray, n), uSelf);
    // Black stays black: only the lamps show on it, and not the pale walls.
    color += f * mix(off, off * 0.18 + max(vec3(0.0), off - 1.0) * 0.82, dark);
    // The icon is its own plain color, whatever the light; only the lamp's shine passes over it.
    color = mix(color, pow(uIconColor, vec3(2.2)) + f * max(vec3(0.0), off - 1.0), icon);
    outColor = vec4(shown(color), 1.0);
  }
`;

/** Real balls of glass on a real floor. Null where the browser cannot draw them. */
export function createOrbScene(canvas: HTMLCanvasElement) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  renderer.setClearColor(0xffffff, 1);
  const photons = new THREE.DataTexture(new Float32Array(PHOTON_SIZE * PHOTON_SIZE * 4).fill(1), PHOTON_SIZE, PHOTON_SIZE, THREE.RGBAFormat, THREE.FloatType);
  photons.minFilter = photons.magFilter = renderer.extensions.has("OES_texture_float_linear") ? THREE.LinearFilter : THREE.NearestFilter;
  const ramps = new THREE.CanvasTexture(printRamp());
  ramps.flipY = false;
  ramps.generateMipmaps = false;
  ramps.minFilter = THREE.LinearFilter;
  const icons = new THREE.CanvasTexture(printIcons());
  icons.flipY = false;
  icons.minFilter = THREE.LinearMipmapLinearFilter;
  icons.anisotropy = 8;
  let cast = "";
  let [before, pace, eased, fine] = [performance.now(), 16.7, 0, 1];
  let sheet: THREE.CanvasTexture | null = null;

  const shared = {
    uSheet: { value: null as THREE.Texture | null },
    uPhotons: { value: photons },
    uCamera: { value: new THREE.Matrix3() },
    uPage: { value: new THREE.Vector2() },
    uFade: { value: new THREE.Vector2() },
    uYaw: { value: new THREE.Vector2(1, 0) },
    uEye: { value: new THREE.Vector3() },
    uOrbs: { value: Array.from({ length: MAX_ORBS }, () => new THREE.Vector4()) },
    uCount: { value: 0 },
    uLabels: { value: Array.from({ length: MAX_ORBS }, () => new THREE.Vector3()) },
    uColorText: { value: 0 },
    uRamps: { value: ramps },
    uRich: { value: 0 }, uSoftEdge: { value: 1 }, uWave: { value: 0 }, uBend: { value: 0 },
    uBright: { value: 1 }, uBlend: { value: 1 }, uLean: { value: 0 }, uSoft: { value: 0 }, uCast: { value: 1 },
    uStains: { value: Array.from({ length: MAX_ORBS }, () => new THREE.Vector3(1, 1, 1)) },
    uIcons: { value: icons },
    uIconSize: { value: 1 },
    uDistance: { value: 1 }, uScale: { value: 1 }, uFrom: { value: 0 }, uInk: { value: 1 }, uPaper: { value: 1 }, uVeil: { value: 1 }, uEdges: { value: 0.3 },
    uShadow: { value: 1 }, uReflect: { value: 1 }, uEdge: { value: 0.4 }, uIor: { value: 1.5 }, uReveal: { value: 0 },
    uDispersion: { value: 0 }, uMagnify: { value: 1 }, uColor: { value: 0 }, uDensity: { value: 0.05 },
  };
  const scene = new THREE.Scene();
  const eye = new THREE.PerspectiveCamera(30, 1, 10, 40000);
  const stand = new THREE.Group();
  stand.matrixAutoUpdate = false;
  scene.add(stand);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(16000, 16000, 40, 40),
    new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: floorVertex, fragmentShader: floorFragment, uniforms: shared }),
  );
  floor.frustumCulled = false;
  // Last, so that nothing is worked out behind a ball.
  floor.renderOrder = 1;
  stand.add(floor);
  const sphere = new THREE.SphereGeometry(1, 160, 112);
  const balls = Array.from({ length: MAX_ORBS }, (_, i) => {
    const own = { uBall: { value: new THREE.Vector4() }, uTint: { value: new THREE.Vector3(1, 1, 1) },  uAngle: { value: 0 }, uSelf: { value: i }, uIcon: { value: -1 }, uIconColor: { value: new THREE.Vector3() } };
    const mesh = new THREE.Mesh(sphere, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: ballVertex, fragmentShader: ballFragment, uniforms: { ...shared, ...own } }));
    mesh.visible = false;
    stand.add(mesh);
    return { mesh, own };
  });

  return {
    maxTexture: renderer.capabilities.maxTextureSize,
    setSheet(print: HTMLCanvasElement) {
      sheet?.dispose();
      sheet = new THREE.CanvasTexture(print);
      sheet.flipY = false;
      sheet.wrapS = sheet.wrapT = THREE.RepeatWrapping;
      sheet.minFilter = THREE.LinearMipmapLinearFilter;
      sheet.anisotropy = renderer.capabilities.getMaxAnisotropy();
      shared.uSheet.value = sheet;
    },
    draw(orbs: { x: number; y: number; radius: number; tint: number[]; angle: number; label: number[]; icon: number; iconColor: number[] }[], look: Look) {
      if (!sheet) return;
      const key = `${look.refraction},${look.dispersion}`;
      if (key !== cast) {
        cast = key;
        photons.image.data.set(castPhotons(look.refraction, look.dispersion));
        photons.needsUpdate = true;
      }
      // Where it cannot keep up, a little less fine.
      const now = performance.now();
      const took = now - before;
      before = now;
      if (took < 120 && orbs.length) pace += (took - pace) * 0.04;
      if (pace > 18.2 && now - eased > 1200 && fine > 0.7) {
        fine -= 0.1;
        eased = now;
        pace = 16.7;
      }
      const ratio = Math.max(1, Math.min(devicePixelRatio, 2) * fine);
      if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
      const had = renderer.getSize(shared.uPage.value);
      if (had.x !== look.width || had.y !== look.height) renderer.setSize(look.width, look.height, false);
      shared.uPage.value.set(look.width, look.height);

      const { matrix: m, distance, turn }: Camera = look.camera;
      stand.matrix.set(m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1);
      stand.matrixWorldNeedsUpdate = true;
      eye.position.set(0, 0, distance);
      eye.near = Math.max(10, distance - 6000);
      eye.far = distance + 12000;
      eye.fov = (2 * Math.atan(look.height / 2 / distance) * 180) / Math.PI;
      eye.aspect = look.width / look.height;
      eye.updateProjectionMatrix();
      shared.uCamera.value.fromArray(m);
      shared.uEye.value.set(m[2] * distance, m[5] * distance, m[8] * distance);
      const b = (turn * Math.PI) / 180;
      shared.uYaw.value.set(Math.cos(b), Math.sin(b));
      const values = { uDistance: distance, uScale: look.scale, uFrom: look.fade.from, uInk: look.ink * Math.min(1, look.veil * 2), uPaper: look.paperInk, uVeil: look.veil, uEdges: look.edges, uShadow: look.shadow, uReflect: look.reflections, uEdge: look.edge, uIor: look.refraction, uReveal: look.reveal, uDispersion: look.dispersion, uMagnify: look.magnify, uColor: look.color, uDensity: look.density, uColorText: look.colorText, uBright: look.bright, uRich: look.rich, uSoftEdge: look.softEdge, uWave: look.wave, uBend: look.bend, uBlend: look.blend, uLean: look.lean, uSoft: look.softness, uCast: look.cast, uIconSize: look.iconSize };
      for (const [name, value] of Object.entries(values)) (shared[name as keyof typeof values] as { value: number }).value = value;
      shared.uFade.value.set(look.fade.rx, look.fade.ry);
      shared.uCount.value = orbs.length;
      balls.forEach(({ mesh, own }, i) => {
        const orb = orbs[i];
        mesh.visible = Boolean(orb);
        if (!orb) return;
        const [x, y] = [orb.x - look.width / 2, orb.y - look.height / 2];
        // x, y, how large, and how high its middle is.
        own.uBall.value.set(x, -y, orb.radius, orb.radius);
        shared.uOrbs.value[i].copy(own.uBall.value);
        shared.uLabels.value[i].fromArray(orb.label);
        own.uIcon.value = orb.icon;
        own.uIconColor.value.fromArray(orb.iconColor);
        // Only its hue: glass of a darker color is no darker for it.
        const fullest = Math.max(...orb.tint, 0.01);
        const tint = orb.tint.map((v) => v / fullest);
        own.uTint.value.fromArray(tint);
        own.uAngle.value = orb.angle;
        shared.uStains.value[i].set(...(tint.map((v) => Math.max(0.02, v) ** (look.rich ? 0.9 * look.rich : look.color * 2.6)) as [number, number, number]));
        mesh.position.set(x, -y, orb.radius);
        mesh.scale.setScalar(orb.radius);
        if (project(look.camera, x, y, orb.radius).depth > distance - orb.radius * 1.5) mesh.visible = false;
      });
      renderer.render(scene, eye);
    },
    destroy() {
      sheet?.dispose();
      ramps.dispose();
      icons.dispose();
      photons.dispose();
      sphere.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      for (const { mesh } of balls) mesh.material.dispose();
      renderer.dispose();
    },
  };
}
