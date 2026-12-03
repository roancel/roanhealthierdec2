/** The frosted globes, drawn live on one canvas behind the research each lens shows: frost over the sky, a dark pool in each one's lower part that sloshes as it moves, glowing above, banded in colour at its edge, and a bright line round it. */

export const MAX_DISCS = 4;

export interface Disc {
  /** Its middle and radius, in page pixels. */
  x: number;
  y: number;
  r: number;
  /** How far the pool has been thrown, in shares of the radius, and how fast it is going, in its own sizes a second. */
  sloshX: number;
  sloshY: number;
  speed: number;
}

export interface GlassLook {
  frost: string;
  frosting: number;
  pool: string;
  poolSize: number;
  glow: string;
  glowing: number;
  reach: number;
  edgeInner: string;
  edgeMiddle: string;
  edgeOuter: string;
  edgeWidth: number;
  edgeStrength: number;
  rim: number;
  react: number;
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
uniform vec4 uSlosh[${MAX_DISCS}];
uniform vec3 uFrost, uPool, uGlow, uEdgeA, uEdgeB, uEdgeC;
uniform float uFrosting, uPoolSize, uGlowing, uReach, uEdgeWidth, uEdgeStrength, uRim, uReact;

float step2(float a, float b, float x) {
  float t = clamp((x - a) / (b - a), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

/** One globe: how much of what is behind still comes through (a), and the light it gives of its own (rgb), premultiplied. */
vec4 globe(vec2 at, vec4 disc, vec4 slosh) {
  vec2 p = (at - disc.xy) / disc.z;
  float r = length(p);
  float px = 1.0 / disc.z;
  float cover = clamp((1.0 - r) / px + 0.5, 0.0, 1.0);
  if (cover <= 0.0) return vec4(0.0, 0.0, 0.0, 1.0);
  float speed = slosh.z * uReact;

  // The pool is thrown against the way it is going: its surface tilts, it climbs the trailing side, and it rocks back as it settles.
  float tilt = clamp(slosh.x * 1.1, -0.9, 0.9);
  float c = cos(tilt), s = sin(tilt);
  vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  vec2 centre = vec2(0.0, 0.43) + vec2(0.0, clamp(slosh.y, -0.3, 0.3) - 0.06 * min(speed, 1.5));
  vec2 size = vec2(0.66, 0.5) * uPoolSize * vec2(1.0 + 0.08 * min(speed, 1.5), 1.0);
  vec2 off = (q - centre) / size;
  float len = length(off);
  float e = len - 1.0;
  float dir = off.y / max(len, 1e-3);
  // Soft where it meets the glow above, crisp below.
  float soft = mix(0.42, 0.035, step2(-0.7, 0.35, dir));
  float inside = 1.0 - step2(-soft, 0.015, e);
  // The glow above it, brighter and further while it moves.
  float lively = 1.0 + 0.9 * min(speed, 1.5);
  float glow = clamp(exp(-max(0.0, e) * uReach / lively) * (1.0 - inside) * step2(1.0, 0.2, -off.y + 0.6) * uGlowing * lively, 0.0, 1.0);
  // The band of colour round its lower edge: inner, middle, outer, then the frost. Wider while it moves.
  float width = uEdgeWidth * (1.0 + 0.8 * min(speed, 1.5));
  float t = clamp(e / width, 0.0, 1.0);
  vec3 ramp = t < 0.5 ? mix(uEdgeA, uEdgeB, t * 2.0) : mix(uEdgeB, uEdgeC, t * 2.0 - 2.0 * 0.5);
  float band = clamp(uEdgeStrength * step2(-0.25, 0.45, dir) * step2(-0.03, 0.01, e) * (1.0 - step2(0.55, 1.0, t)), 0.0, 1.0);

  float through = 1.0 - uFrosting;
  vec3 light = uFrosting * uFrost * (1.0 + 0.22 * pow(r, 4.0));
  light = light * (1.0 - glow) + glow * uGlow;
  through *= 1.0 - glow;
  light = light * (1.0 - band) + band * ramp;
  through *= 1.0 - band;
  light = light * (1.0 - inside) + inside * uPool * (0.7 + 0.3 * clamp(-off.y, 0.0, 1.0));
  through *= 1.0 - inside;
  // A little darker toward its edge, then a fine bright line.
  float dim = 1.0 - (0.5 * step2(0.86, 1.0, r) + 0.25 * step2(0.97, 1.0, r)) * 0.15;
  light *= dim;
  through *= dim;
  float line = uRim * (0.35 * step2(0.82, 0.985, r) + 0.65 * step2(0.965, 0.993, r));
  light = light * (1.0 - line) + line;
  through *= 1.0 - line;
  // Out at its edge, all of what is behind.
  return vec4(light * cover, 1.0 - (1.0 - through) * cover);
}

void main() {
  vec2 at = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uScale;
  vec3 light = vec3(0.0);
  float through = 1.0;
  for (int i = 0; i < ${MAX_DISCS}; i++) {
    if (i >= uCount) break;
    vec4 g = globe(at, uDisc[i], uSlosh[i]);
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
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const where = gl.getAttribLocation(program, "aAt");
  gl.enableVertexAttribArray(where);
  gl.vertexAttribPointer(where, 2, gl.FLOAT, false, 0, 0);
  const u = (name: string) => gl.getUniformLocation(program, name);
  const discs = new Float32Array(MAX_DISCS * 4);
  const sloshes = new Float32Array(MAX_DISCS * 4);

  let wasEmpty = false;
  return {
    draw(list: Disc[], look: GlassLook) {
      const scale = Math.min(2, devicePixelRatio || 1);
      const [w, h] = [Math.round(canvas.clientWidth * scale), Math.round(canvas.clientHeight * scale)];
      if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!list.length) {
        wasEmpty = true;
        return;
      }
      wasEmpty = false;
      list.slice(0, MAX_DISCS).forEach((d, i) => {
        discs.set([d.x, d.y, d.r, 0], i * 4);
        sloshes.set([d.sloshX, d.sloshY, d.speed, 0], i * 4);
      });
      gl.uniform2f(u("uSize"), w, h);
      gl.uniform1f(u("uScale"), scale);
      gl.uniform1i(u("uCount"), Math.min(MAX_DISCS, list.length));
      gl.uniform4fv(u("uDisc"), discs);
      gl.uniform4fv(u("uSlosh"), sloshes);
      for (const [name, hex] of [["uFrost", look.frost], ["uPool", look.pool], ["uGlow", look.glow], ["uEdgeA", look.edgeInner], ["uEdgeB", look.edgeMiddle], ["uEdgeC", look.edgeOuter]] as const) gl.uniform3fv(u(name), channels(hex));
      for (const [name, value] of [["uFrosting", look.frosting], ["uPoolSize", look.poolSize], ["uGlowing", look.glowing], ["uReach", look.reach], ["uEdgeWidth", look.edgeWidth], ["uEdgeStrength", look.edgeStrength], ["uRim", look.rim], ["uReact", look.react]] as const) gl.uniform1f(u(name), value);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    get empty() {
      return wasEmpty;
    },
    destroy() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
