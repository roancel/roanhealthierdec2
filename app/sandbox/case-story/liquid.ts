/**
 * The globes' glass, as liquid glass: nearly clear across the middle, with a bevel round the edge where it bends what is behind (see lens.ts) and catches the light.
 * Light from one angle: a fine bright line along the rim where it faces the light, fainter opposite, and a soft sheen on the bevel facing it; the bevel turned away a little darker.
 * No painted shine or glow inside. Drawn live on one canvas over the research behind, under what each globe shows.
 */

export const MAX_DISCS = 4;

export interface Disc {
  x: number;
  y: number;
  r: number;
}

export interface LiquidLook {
  frost: string;
  /** How much of the frost colour the body takes: little, as it is clear. */
  frosting: number;
  /** How bright the light along the rim and on the bevel. */
  edge: number;
  /** Where the light comes from, in degrees, 0 from the right, 90 from below, as the page goes. */
  light: number;
  /** How deep the bevel, as a share of the radius. */
  depth: number;
  /** How far the colours part through the bevel, as glass splits light at its edge. */
  dispersion: number;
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
uniform vec3 uFrost;
uniform float uFrosting, uEdge, uDepth, uDispersion;
uniform vec2 uLight;

vec4 globe(vec2 at, vec4 disc) {
  vec2 p = (at - disc.xy) / disc.z;
  float r = length(p);
  float px = 1.0 / disc.z;
  float cover = clamp((1.0 - r) / px + 0.5, 0.0, 1.0);
  if (cover <= 0.0) return vec4(0.0, 0.0, 0.0, 1.0);
  vec2 dir = r > 1e-5 ? p / r : vec2(0.0);
  // Through the bevel, 0 where the flat middle ends to 1 at the rim.
  float t = clamp((r - (1.0 - uDepth)) / uDepth, 0.0, 1.0);
  float curve = t * t;
  // Which way the edge faces: toward the light, or away.
  float facing = dot(dir, uLight);
  float toward = max(facing, 0.0);
  float away = max(-facing, 0.0);
  // The rim: a fine bright line just inside the edge, strongest facing the light, a weaker echo opposite, a trace all round.
  float line = exp(-pow((1.0 - r) / (1.4 * px + 0.0035), 2.0));
  float lobe = 0.18 + 0.82 * pow(toward, 2.5) + 0.42 * pow(away, 3.5);
  float rim = clamp(uEdge * line * lobe, 0.0, 1.0);
  // The bevel: a soft sheen where it faces the light, gathering toward the rim; turned away, the glass bends the deeper blue in.
  float sheen = uEdge * 0.2 * curve * (0.15 + 0.85 * pow(toward, 1.5));
  float shade = 0.22 * curve * pow(away, 1.2);
  // The colours parting toward the rim, as light split by the bevel: warm on its outer edge, cool just inside, strongest facing the light and opposite it.
  float band = uDispersion * curve * (0.35 + 0.65 * max(toward, away));
  float outer = smoothstep(0.86, 1.0, r) * (1.0 - smoothstep(0.985, 1.0, r));
  float inner = smoothstep(0.72, 0.9, r) * (1.0 - smoothstep(0.9, 0.97, r));
  vec3 split = band * (vec3(1.0, 0.45, 0.15) * outer * 0.9 + vec3(0.1, 0.45, 1.0) * inner * 0.7);
  vec3 light = uFrost * uFrosting + vec3(rim + sheen) + split;
  float through = (1.0 - uFrosting) * (1.0 - shade) * (1.0 - rim) * (1.0 - sheen * 0.5);
  return vec4(light * cover, 1.0 - (1.0 - through) * cover);
}

void main() {
  vec2 at = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uScale;
  vec3 light = vec3(0.0);
  float through = 1.0;
  for (int i = 0; i < ${MAX_DISCS}; i++) {
    if (i >= uCount) break;
    vec4 g = globe(at, uDisc[i]);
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

export function createLiquid(canvas: HTMLCanvasElement) {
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
    draw(list: Disc[], look: LiquidLook | null) {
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
      gl.uniform3fv(u("uFrost"), channels(look.frost));
      gl.uniform1f(u("uFrosting"), look.frosting);
      gl.uniform1f(u("uEdge"), look.edge);
      gl.uniform1f(u("uDepth"), Math.max(0.02, look.depth));
      gl.uniform1f(u("uDispersion"), look.dispersion);
      const a = (look.light * Math.PI) / 180;
      gl.uniform2f(u("uLight"), Math.cos(a), Math.sin(a));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
