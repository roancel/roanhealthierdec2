/**
 * The globes, drawn live on one canvas behind the research each lens shows. Each is a mirrored ball reflecting one landscape all around the page:
 * a frosted sky going pink toward the horizon, a sun, water lit by the sunset just below the horizon, and dark ground.
 * Nothing in it is animated: what an orb shows follows only from where it is, seen from where the viewer is, so as one moves the world turns inside it.
 */

export const MAX_DISCS = 4;

export interface Disc {
  /** Its middle and radius, in page pixels. */
  x: number;
  y: number;
  r: number;
}

export interface GlassLook {
  frost: string;
  frosting: number;
  pool: string;
  glow: string;
  glowing: number;
  reach: number;
  edgeInner: string;
  edgeMiddle: string;
  edgeOuter: string;
  edgeWidth: number;
  edgeStrength: number;
  rim: number;
  horizon: number;
  ridge: number;
  sunAngle: number;
  sunHeight: number;
  sunSize: number;
  viewer: number;
  distance: number;
}

const VERTEX = `
attribute vec2 aAt;
void main() { gl_Position = vec4(aAt, 0.0, 1.0); }
`;

const FRAGMENT = `
precision highp float;
uniform vec2 uSize;
uniform float uScale;
uniform int uCount;
uniform vec4 uDisc[${MAX_DISCS}];
uniform vec3 uFrost, uPool, uGlow, uEdgeA, uEdgeB, uEdgeC, uSun;
uniform float uFrosting, uGlowing, uReach, uEdgeWidth, uEdgeStrength, uRim, uHorizon, uRidge, uSunAz, uSunSize, uViewer, uDistance;
const float PI = 3.14159265;

float step2(float a, float b, float x) {
  float t = clamp((x - a) / (b - a), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

/** How high the horizon is, all the way round: level, or a gentle ridge. */
float skyline(float a) {
  return uHorizon + uRidge * 0.09 * (0.5 * sin(3.0 * a + 1.0) + 0.3 * sin(7.0 * a + 2.3) + 0.2 * sin(13.0 * a + 4.1));
}

/** The landscape, looking one way: the light it gives (rgb) and how much of what is behind the glass still comes through (a). Up is +y; into the page is -z. */
vec4 landscape(vec3 d) {
  float e = asin(clamp(d.y, -1.0, 1.0));
  float a = atan(d.x, -d.z);
  float above = e - skyline(a);
  // The sunset is ahead, into the page; behind the viewer it is only dusk.
  float ahead = step2(0.3, -0.7, d.z);
  // The sunset lights the water ahead only, a little more toward the sun's side.
  float toSun = abs(mod(a - uSunAz + PI, 2.0 * PI) - PI);
  float lit = ahead * ahead * mix(0.75, 1.0, exp(-toSun * toSun / 1.5));
  // The sky: frost, going pink toward the horizon, and the sun.
  float sun = exp(-pow(acos(clamp(dot(d, uSun), -1.0, 1.0)) / uSunSize, 2.0));
  float glow = clamp(exp(-max(above, 0.0) * uReach) * uGlowing * mix(0.45, 1.0, ahead) + sun * uGlowing, 0.0, 1.0);
  vec3 skyLight = uFrosting * uFrost * (1.0 - glow) + glow * uGlow;
  float skyThrough = (1.0 - uFrosting) * (1.0 - glow);
  // Below it: water lit by the sunset near the horizon, outer to inner going down, then dark ground.
  float t = max(-above, 0.0) / uEdgeWidth;
  vec3 ramp = t < 0.5 ? mix(uEdgeC, uEdgeB, t * 2.0) : mix(uEdgeB, uEdgeA, t * 2.0 - 1.0);
  float band = clamp(uEdgeStrength * lit * (1.0 - step2(0.7, 1.4, t)), 0.0, 1.0);
  vec3 ground = mix(uPool, ramp, band);
  // Crisp ahead, hazy behind.
  float soft = mix(0.2, 0.012, ahead);
  float sky = step2(-soft, soft, above);
  return vec4(mix(ground, skyLight, sky), skyThrough * sky);
}

/** One globe: the light it gives (rgb, premultiplied) and how much of what is behind still comes through (a). */
vec4 globe(vec2 at, vec4 disc, vec2 page) {
  vec2 p = (at - disc.xy) / disc.z;
  float r = length(p);
  float cover = clamp((1.0 - r) * disc.z + 0.5, 0.0, 1.0);
  if (cover <= 0.0) return vec4(0.0, 0.0, 0.0, 1.0);
  // Where on the ball this is, and which way it faces, in page pixels with the middle of the window at the origin.
  vec3 n = vec3(p.x, -p.y, sqrt(max(0.0, 1.0 - r * r)));
  // Seen square on from side to side, so the landscape always sits centred on it; only its height on the page changes the view.
  vec3 middle = vec3(0.0, page.y * 0.5 - disc.y, 0.0);
  vec3 surface = middle + n * disc.z;
  // Seen from the viewer, in front of the middle of the window; mirrored off the ball.
  vec3 view = normalize(surface - vec3(0.0, 0.0, uViewer * page.y));
  vec3 bounce = reflect(view, n);
  // Toward a landscape this far off: the nearer, the more it slides by as the ball goes.
  vec4 seen = landscape(normalize(bounce * uDistance * page.y + surface));
  vec3 light = seen.rgb;
  float through = seen.a;
  // A little darker toward its edge, then a fine bright line.
  float dim = 1.0 - (0.5 * step2(0.86, 1.0, r) + 0.25 * step2(0.97, 1.0, r)) * 0.15;
  light *= dim;
  through *= dim;
  float line = uRim * (0.35 * step2(0.82, 0.985, r) + 0.65 * step2(0.965, 0.993, r));
  light = light * (1.0 - line) + line;
  through *= 1.0 - line;
  return vec4(light * cover, 1.0 - (1.0 - through) * cover);
}

void main() {
  vec2 page = uSize / uScale;
  vec2 at = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uScale;
  vec3 light = vec3(0.0);
  float through = 1.0;
  for (int i = 0; i < ${MAX_DISCS}; i++) {
    if (i >= uCount) break;
    vec4 g = globe(at, uDisc[i], page);
    light = light * g.a + g.rgb;
    through *= g.a;
  }
  gl_FragColor = vec4(light, 1.0 - through);
}
`;

function channels(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const radians = (degrees: number) => (degrees * Math.PI) / 180;

export function createGlass(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const where = gl.getAttribLocation(program, "aAt");
  gl.enableVertexAttribArray(where);
  gl.vertexAttribPointer(where, 2, gl.FLOAT, false, 0, 0);
  const u = (name: string) => gl.getUniformLocation(program, name);
  const discs = new Float32Array(MAX_DISCS * 4);

  return {
    draw(list: Disc[], look: GlassLook | null) {
      const scale = Math.min(2, devicePixelRatio || 1);
      const [w, h] = [Math.round(canvas.clientWidth * scale), Math.round(canvas.clientHeight * scale)];
      if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!list.length || !look) return;
      list.slice(0, MAX_DISCS).forEach((d, i) => discs.set([d.x, d.y, d.r, 0], i * 4));
      gl.uniform2f(u("uSize"), w, h);
      gl.uniform1f(u("uScale"), scale);
      gl.uniform1i(u("uCount"), Math.min(MAX_DISCS, list.length));
      gl.uniform4fv(u("uDisc"), discs);
      for (const [name, hex] of [["uFrost", look.frost], ["uPool", look.pool], ["uGlow", look.glow], ["uEdgeA", look.edgeInner], ["uEdgeB", look.edgeMiddle], ["uEdgeC", look.edgeOuter]] as const) gl.uniform3fv(u(name), channels(hex));
      const [az, el] = [radians(look.sunAngle), radians(look.sunHeight)];
      gl.uniform3f(u("uSun"), Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
      const values: [string, number][] = [
        ["uFrosting", look.frosting], ["uGlowing", look.glowing], ["uReach", look.reach], ["uEdgeWidth", radians(look.edgeWidth)], ["uEdgeStrength", look.edgeStrength], ["uRim", look.rim],
        ["uHorizon", radians(look.horizon)], ["uRidge", look.ridge], ["uSunAz", az], ["uSunSize", radians(look.sunSize)], ["uViewer", look.viewer], ["uDistance", look.distance],
      ];
      for (const [name, value] of values) gl.uniform1f(u(name), value);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
