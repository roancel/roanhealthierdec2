import { type Camera, project } from "./camera";
import { SHEET } from "./sheet-size";

/** The middle fades as the page does: how much white, at which share of the way out. */
export const FADE_STOPS = [[0, 1], [0.15, 0.965], [0.35, 0.8], [0.55, 0.53], [0.75, 0.24], [0.9, 0.06], [1, 0]];

export interface Look {
  width: number;
  height: number;
  /** Page pixels to one of the sheet's. */
  scale: number;
  fade: { rx: number; ry: number; from: number };
  ink: number;
  refraction: number;
  dispersion: number;
  reflections: number;
  edge: number;
  shadow: number;
  magnify: number;
  reveal: number;
  camera: Camera;
  /** How strongly the glass is colored, none to fully. */
  color: number;
  /** How strong the sheet itself is, how far the clearing has opened, and how deep the edges fade. */
  paperInk: number;
  veil: number;
  edges: number;
}

/** How far down each column of sheets stands from the one before it, as a share of one. */
export const SHIFT = 0.37;

/** How far around an orb its shadow may fall, in radii. */
const MARGIN = 2.4;

const vertex = /* glsl */ `#version 300 es
  in vec2 corner;
  uniform vec2 uPage, uCenter;
  uniform float uSpan;
  out vec2 p;
  out vec2 vAt;
  void main() {
    p = corner * ${MARGIN.toFixed(2)};
    vAt = uCenter + p * uSpan;
    gl_Position = vec4(vAt / uPage * 2.0, 0.0, 1.0);
  }
`;

const steps = FADE_STOPS.slice(1).map(([t, a], i) => {
  const [t0, a0] = FADE_STOPS[i];
  return `if (t < ${t.toFixed(3)}) return mix(${a0.toFixed(3)}, ${a.toFixed(3)}, (t - ${t0.toFixed(3)}) / ${(t - t0).toFixed(3)});`;
}).join("\n    ");

/** A ball of clear glass lying on the sheet, seen from wherever the camera is and traced all the way through. */
const fragment = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 p;
  in vec2 vAt;
  out vec4 outColor;
  uniform sampler2D uSheet;
  uniform mat3 uCamera;
  uniform vec2 uPage, uPlace, uFade;
  uniform vec3 uTint;
  uniform float uDistance, uRadius, uScale, uFrom, uInk, uIor, uDispersion, uReflect, uEdge, uShadow, uMagnify, uReveal, uColor, uVeil, uEdges;
  uniform bool uFloor;

  const vec3 LIGHT = vec3(-0.44, 0.56, 0.70);

  float veil(vec2 page) {
    float t = (length(page / uFade) - uFrom) / (1.0 - uFrom);
    if (t <= 0.0) return 1.0;
    ${steps}
    return 0.0;
  }
  // The sheet under the ball, from where the ball touches it.
  vec3 page(vec2 foot, vec2 dx, vec2 dy) {
    vec2 at = uPlace + foot * uRadius;
    vec2 k = vec2(1.0, -1.0) / (uScale * vec2(${SHEET.width.toFixed(1)}, ${SHEET.height.toFixed(1)}));
    vec2 uv = at * k + 0.5;
    // The sheet goes on and on, each column of sheets a little further down than the last.
    uv.y += floor(uv.x) * ${SHIFT.toFixed(3)};
    vec3 ink = textureGrad(uSheet, uv, dx * uRadius * k, dy * uRadius * k).rgb;
    // The page fades where it is seen, whatever way the sheet lies.
    vec3 seen = uCamera * vec3(at, 0.0);
    vec2 onPage = seen.xy * uDistance / max(1.0, uDistance - seen.z);
    vec2 out_ = pow(abs(onPage) / (uPage * 0.5), vec2(2.6));
    float edges = smoothstep(1.0 - uEdges, 1.0, pow(out_.x + out_.y, 1.0 / 2.6));
    float hidden = 1.0 - (1.0 - veil(onPage) * uVeil) * (1.0 - edges);
    vec3 color = mix(vec3(1.0), ink, uInk * (1.0 - hidden * (1.0 - uReveal)));
    return color * (1.0 - (uFloor ? 0.0 : uShadow) * 0.08 * smoothstep(0.3, 1.3, length(foot - vec2(0.18, -0.22))));
  }
  float box(vec2 q, vec2 size, float round, float soft) {
    vec2 d = abs(q) - size + round;
    float far = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - round;
    return 1.0 - smoothstep(-soft, soft, far);
  }
  // A white studio with one soft oval lamp high on the left, and pale grey cards low around it.
  float room(vec3 d) {
    float light = mix(0.78, 1.0, smoothstep(-0.35, 0.6, d.z));
    float around = atan(d.y, d.x);
    float cards = smoothstep(0.15, 0.75, sin(around * 3.0 + 0.7)) * 0.5 + smoothstep(0.3, 0.9, sin(around * 5.0 - 1.1)) * 0.35;
    light -= cards * smoothstep(0.75, 0.1, abs(d.z + 0.12)) * 0.34;
    return light;
  }
  // Seen on the ball it follows the curve: longer around than across, brightest in its middle.
  float lamp(vec2 disc) {
    vec2 along = normalize(vec2(0.64, 0.77)), out_ = normalize(LIGHT.xy);
    float angle = atan(dot(disc, along), dot(disc, out_));
    vec2 q = vec2(angle * 0.62 / 0.30, (length(disc) - 0.64) / 0.105);
    float far = length(q);
    return (1.0 - smoothstep(0.62, 1.12, far)) * mix(0.72, 1.0, 1.0 - min(1.0, far)) + 0.16 * exp(-far * far * 0.28);
  }

  void main() {
    // In the ball's own terms: its middle at nothing, its radius one, the sheet just under it.
    vec3 center = vec3(uPlace, uFloor ? 0.0 : uRadius);
    vec3 ray = normalize(vec3(vAt, -uDistance)) * uCamera;
    vec3 eye = (vec3(0.0, 0.0, uDistance) * uCamera - center) / uRadius;
    if (uFloor) {
      vec2 floorAt = eye.xy + ray.xy * (-eye.z / min(ray.z, -1e-3));
      vec3 paper = page(floorAt, dFdx(floorAt), dFdy(floorAt));
      outColor = vec4(mix(vec3(1.0), paper, step(ray.z, -0.02)), 1.0);
      return;
    }
    float b = dot(eye, ray);
    vec3 nearest = eye - ray * b;
    float r = length(nearest);
    float px = fwidth(r);
    float cover = 1.0 - smoothstep(1.0 - px, 1.0 + px * 0.2, r);
    float h = sqrt(max(0.0, 1.0 - r * r));
    vec3 n = normalize(nearest * min(1.0, 0.9995 / max(r, 1e-4)) - ray * h);

    // Outside it, its shadow: darkest where it touches, lit through the middle where the glass gathers light.
    vec2 p0 = eye.xy + ray.xy * (-(eye.z + 1.0) / min(ray.z, -1e-3));
    float below = step(ray.z, -1e-3) * step(0.0, eye.z + 1.0);
    vec2 q = p0 - vec2(0.34, -0.43);
    float dark = 1.0 - smoothstep(0.35, 1.28, length(q));
    dark = dark * 0.34 + 0.24 * pow(1.0 - smoothstep(0.6, 1.16, length(p0 - vec2(0.05, -0.065))), 2.0);
    // Each color gathers a little further out than the last.
    vec3 pool;
    for (int c = 0; c < 3; c++) {
      vec2 at = p0 - vec2(0.60, -0.765) * (1.0 + 0.05 * (1.0 - float(c)));
      float across = dot(at, vec2(0.787, 0.617)), along = dot(at, vec2(0.617, -0.787));
      pool[c] = exp(-(across * across * 7.0 + (along - across * across * 0.9) * (along - across * across * 0.9) * 26.0));
    }
    vec3 shade = clamp(dark * (1.0 - 0.96 * pool) * uShadow, 0.0, 1.0) * below;
    float most = max(shade.r, max(shade.g, shade.b));
    vec4 shadow = vec4(vec3(0.16, 0.15, 0.22) * most + (most - shade) * 0.84, most);
    // Colored glass casts a colored shadow, and throws its color where it gathers the light.
    float thrown = uColor * below * min(1.0, uShadow) * clamp(dark * 1.5 + pool.g * 0.5 * (1.0 - smoothstep(0.9, 1.5, length(q))), 0.0, 0.75);
    shadow = mix(shadow, vec4(mix(uTint, vec3(1.0), 0.18) * thrown, thrown), uColor * 0.8);

    // What lies straight behind the ball's middle stays there, and is magnified about itself.
    vec3 through = normalize(center - vec3(0.0, 0.0, uDistance) * uCamera);
    vec2 middle = through.xy / max(0.2, -through.z);
    float spread = 1.0 / (uMagnify * max(0.12, 2.0 / uIor - 1.0));
    vec3 color = vec3(0.0);
    vec3 far, t;
    for (int c = 0; c < 3; c++) {
      float ior = uIor + (float(c) - 1.0) * uDispersion;
      t = refract(ray, n, 1.0 / ior);
      far = n - 2.0 * dot(n, t) * t;
      vec3 o = refract(t, -far, ior);
      vec2 foot = far.xy + o.xy / max(0.04, -o.z) * (far.z + 1.02);
      foot = middle + (foot - middle) * spread;
      vec2 dx = dFdx(foot), dy = dFdy(foot);
      dx *= min(1.0, 0.7 / max(1e-5, length(dx)));
      dy *= min(1.0, 0.7 / max(1e-5, length(dy)));
      float seen = smoothstep(0.08, 0.5, -o.z);
      color[c] = mix(room(uCamera * o), page(foot, dx, dy)[c], seen);
    }
    if (cover <= 0.0) { outColor = shadow; return; }

    vec3 facingUs = uCamera * n;
    vec2 disc = facingUs.xy / max(1e-4, length(facingUs.xy)) * r;
    float facing = clamp(-dot(ray, n), 0.0, 1.0);
    float f0 = pow((uIor - 1.0) / (uIor + 1.0), 2.0);
    float fresnel = f0 + (1.0 - f0) * pow(1.0 - facing, 5.0);

    float edge = smoothstep(0.80, 1.0, r);
    float side = dot(disc / max(r, 1e-4), normalize(LIGHT.xy));
    color *= 1.0 - uEdge * edge * edge * (0.30 + 0.16 * side);
    // A dark card behind the window, so that the window has something to shine against.
    float hood = exp(-dot(disc - vec2(-0.40, 0.52), disc - vec2(-0.40, 0.52)) * 6.0);
    color *= 1.0 - 0.11 * hood;
    color *= 1.0 - uEdge * smoothstep(0.965 - px, 1.0, r) * 0.55;
    color += uReflect * 0.28 * smoothstep(0.3, 1.0, -side) * smoothstep(0.86, 0.94, r) * (1.0 - smoothstep(0.94, 0.985, r));
    color *= mix(vec3(1.0), vec3(0.97, 0.98, 1.0), smoothstep(0.35, 0.95, r) * 0.8);

    // Color is taken up along the way through, and glows where the light comes out, away from the window.
    float length_ = 0.5 * (length(far - n) + 0.35 * edge + 0.5 * smoothstep(-0.2, 0.9, dot(disc, normalize(LIGHT.xy))));
    vec3 stained = pow(max(uTint, vec3(0.015)), vec3(length_ * 1.15));
    color *= mix(vec3(1.0), stained, uColor);
    color += uColor * uTint * 0.30 * smoothstep(0.15, 1.0, -side * r) * smoothstep(0.35, 0.8, r) * (1.0 - smoothstep(0.82, 1.0, r));

    vec3 reflected = uCamera * reflect(ray, n);
    float studio = room(reflected);
    color = mix(color, vec3(min(studio, 1.0)), clamp(fresnel * uReflect, 0.0, 1.0));
    color += lamp(disc) * 0.9 * uReflect;
    // The same lamp again, small and faint, on the inside of the far side.
    vec2 again = (disc - vec2(0.40, -0.50)) * mat2(0.79, 0.62, -0.62, 0.79) / vec2(0.16, 0.05);
    color += 0.26 * exp(-dot(again, again) * 1.6) * uReflect;
    color = clamp(color, 0.0, 1.0);
    outColor = vec4(color * cover + shadow.rgb * (1.0 - cover), cover + shadow.a * (1.0 - cover));
  }
`;

const UNIFORMS = ["uPage", "uCenter", "uRadius", "uScale", "uFade", "uFrom", "uInk", "uIor", "uDispersion", "uReflect", "uEdge", "uShadow", "uMagnify", "uReveal", "uCamera", "uPlace", "uTint", "uColor", "uDistance", "uSpan", "uVeil", "uEdges", "uFloor"] as const;

/** Null where the browser cannot draw it. */
export function createGlass(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(shader));
      return null;
    }
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "corner");
  gl.linkProgram(program);
  gl.useProgram(program);
  const at = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation>;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  const finer = gl.getExtension("EXT_texture_filter_anisotropic");
  let ready = false;

  return {
    maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
    setSheet(print: HTMLCanvasElement) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, print);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      if (finer) gl.texParameterf(gl.TEXTURE_2D, finer.TEXTURE_MAX_ANISOTROPY_EXT, 16);
      ready = true;
    },
    draw(orbs: { x: number; y: number; radius: number; tint: number[] }[], look: Look) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!ready) return;
      gl.uniform2f(at.uPage, look.width, look.height);
      gl.uniform1f(at.uScale, look.scale);
      gl.uniform2f(at.uFade, look.fade.rx, look.fade.ry);
      gl.uniform1f(at.uFrom, look.fade.from);
      gl.uniform1f(at.uInk, look.ink);
      gl.uniform1f(at.uIor, look.refraction);
      gl.uniform1f(at.uDispersion, look.dispersion);
      gl.uniform1f(at.uReflect, look.reflections);
      gl.uniform1f(at.uEdge, look.edge);
      gl.uniform1f(at.uShadow, look.shadow);
      gl.uniform1f(at.uMagnify, look.magnify);
      gl.uniform1f(at.uReveal, look.reveal);
      gl.uniformMatrix3fv(at.uCamera, false, look.camera.matrix);
      gl.uniform1f(at.uDistance, look.camera.distance);
      gl.uniform1f(at.uColor, look.color);
      const seen = orbs.map((orb) => {
        const [x, y] = [orb.x - look.width / 2, orb.y - look.height / 2];
        return { ...orb, at: project(look.camera, x, y, orb.radius), px: x, py: -y };
      });
      // The furthest first.
      seen.sort((a, b) => a.at.depth - b.at.depth);
      gl.uniform1f(at.uVeil, look.veil);
      gl.uniform1f(at.uEdges, look.edges);
      // The sheet first: a ball of no size, all page.
      gl.uniform1i(at.uFloor, 1);
      gl.uniform2f(at.uCenter, 0, 0);
      gl.uniform1f(at.uSpan, Math.max(look.width, look.height) / 2 / MARGIN);
      gl.uniform2f(at.uPlace, 0, 0);
      gl.uniform1f(at.uRadius, 1);
      gl.uniform1f(at.uInk, look.paperInk);
      gl.uniform1f(at.uReveal, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.uniform1i(at.uFloor, 0);
      gl.uniform1f(at.uInk, look.ink * Math.min(1, look.veil * 2));
      gl.uniform1f(at.uReveal, look.reveal);
      for (const { at: middle, px, py, radius, tint } of seen) {
        if (middle.depth > look.camera.distance - radius * 1.5) continue;
        gl.uniform2f(at.uCenter, middle.x, -middle.y);
        gl.uniform1f(at.uSpan, radius * middle.size);
        gl.uniform2f(at.uPlace, px, py);
        gl.uniform3f(at.uTint, tint[0], tint[1], tint[2]);
        gl.uniform1f(at.uRadius, radius);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    },
    destroy() {
      gl.deleteProgram(program);
    },
  };
}
