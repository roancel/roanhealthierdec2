export const MAX_LENSES = 15;
export const CHART_POINTS = 6;
export const MAX_SPOTS = 8;

const shared = /* glsl */ `
  precision highp float;
  uniform sampler2D uSheet, uOrder, uLive;
  uniform int uSpotCount;
  uniform vec4 uSpots[${MAX_SPOTS}], uSlots[${MAX_SPOTS}];
  uniform vec2 uSheetSize;
  uniform float uTime, uMarks, uVignette, uSoftness;
  uniform vec2 uChart[${CHART_POINTS}];
  uniform float uHead, uTail, uPulse;

  /** How much of the plane shows at a place: all of it in the middle, none past its soft edges. */
  float veil(vec2 p) {
    vec2 q = abs(p / uSheetSize) * 2.0;
    float far = pow(pow(q.x, 3.2) + pow(q.y, 3.2), 1.0 / 3.2);
    return mix(1.0, 1.0 - smoothstep(1.02 - uSoftness, 1.04, far), uVignette);
  }

  float along(vec2 p, vec2 a, vec2 b) {
    vec2 ab = b - a;
    return length(p - a - ab * clamp(dot(p - a, ab) / max(1e-4, dot(ab, ab)), 0.0, 1.0));
  }

  // The graph is always there, in grey; a trace in black runs in along it, rests, and runs out again.
  vec3 chart(vec3 paper, vec2 p) {
    vec2 low = vec2(uChart[0].x, uChart[1].y) - 40.0, high = vec2(uChart[${CHART_POINTS - 1}].x, uChart[0].y) + 40.0;
    if (any(lessThan(p, low)) || any(greaterThan(p, high))) return paper;
    float soft = clamp(length(fwidth(p)) * 0.6, 0.35, 2.5);
    vec3 ink = vec3(0.07), rest = vec3(0.72), orange = vec3(0.91, 0.35, 0.05);
    float line = 1e9, trace = 1e9;
    for (int i = 0; i < ${CHART_POINTS - 1}; i++) {
      vec2 a = uChart[i], b = uChart[i + 1];
      line = min(line, along(p, a, b));
      float from = clamp(uTail - float(i), 0.0, 1.0), to = clamp(uHead - float(i), 0.0, 1.0);
      if (to > from) trace = min(trace, along(p, mix(a, b, from), mix(a, b, to)));
    }
    paper = mix(paper, rest, 1.0 - smoothstep(0.8 - soft * 0.5, 0.8 + soft, line));
    paper = mix(paper, ink, 1.0 - smoothstep(0.9 - soft * 0.5, 0.9 + soft, trace));
    for (int i = 0; i < ${CHART_POINTS}; i++) {
      bool last = i == ${CHART_POINTS - 1};
      float lit = smoothstep(-0.12, 0.0, uHead - float(i)) * (1.0 - smoothstep(0.0, 0.12, uTail - float(i)));
      if (uHead <= 0.0) lit = 0.0;
      float r = length(p - uChart[i]), size = 4.0;
      vec3 hue = last ? orange : mix(rest, ink, lit);
      if (last) paper = mix(paper, orange, lit * 0.3 * (1.0 - uPulse) * (1.0 - smoothstep(0.0, 2.0, abs(r - 5.0 - 14.0 * uPulse))));
      paper = mix(paper, hue, 1.0 - smoothstep(size - soft * 0.5, size + soft, r));
      if (!last) paper = mix(paper, vec3(1.0), 1.0 - smoothstep(size - 1.5 - soft * 0.5, size - 1.5 + soft, r));
    }
    return paper;
  }

  vec3 sheet(vec2 p) {
    vec2 uv = p / uSheetSize + 0.5;
    vec3 ink = texture(uSheet, uv).rgb;
    vec3 order = texture(uOrder, uv).rgb;
    float begins = (order.r * 255.0 * 256.0 + order.g * 255.0) / 65535.0 * 32.0;
    float there = order.b > 0.5 ? 1.0 : smoothstep(begins, begins + 0.07, uTime) * uMarks;
    vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
    vec3 paper = mix(vec3(1.0), ink, inside.x * inside.y * there);
    vec2 across = dFdx(p), down = dFdy(p);
    for (int i = 0; i < uSpotCount; i++) {
      vec2 q = (p - uSpots[i].xy) / uSpots[i].zw;
      if (any(lessThan(q, vec2(0.0))) || any(greaterThan(q, vec2(1.0)))) continue;
      vec2 scale = uSlots[i].zw / uSpots[i].zw;
      paper = textureGrad(uLive, uSlots[i].xy + q * uSlots[i].zw, across * scale, down * scale).rgb;
    }
    return mix(vec3(1.0), chart(paper, p), veil(p));
  }
`;

export const planeVertex = /* glsl */ `
  out vec2 vPlace;
  void main() {
    vPlace = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const planeFragment = /* glsl */ `
  ${shared}
  in vec2 vPlace;
  out vec4 outColor;
  uniform int uCount;
  uniform vec4 uPlaces[${MAX_LENSES}];
  uniform float uShadow;
  void main() {
    vec3 color = sheet(vPlace);
    float shade = 1.0;
    for (int i = 0; i < uCount; i++) {
      float radius = uPlaces[i].z;
      float shown = uShadow * smoothstep(0.0, 0.3, veil(uPlaces[i].xy));
      // It lies right on the page, so all its shade is at the very edge, deeper on the side away from the light.
      vec2 p = (vPlace - uPlaces[i].xy) / radius;
      float r = length(p);
      float away = 0.5 + 0.5 * dot(p / max(r, 1e-4), vec2(0.62, -0.78));
      float contact = 1.0 - smoothstep(0.99, 1.025 + 0.06 * away, r);
      shade *= 1.0 - shown * contact * contact * (0.3 + 0.4 * away);
    }
    outColor = vec4(color * mix(vec3(0.5, 0.54, 0.6), vec3(1.0), shade), 1.0);
  }
`;

export const lensVertex = /* glsl */ `
  out vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/**
 * A plano-convex lens lying on the plane: flat below, the cap of a sphere above. Its outline is
 * its round base, and above that, where the dome stands taller than the line of sight, the dome itself.
 */
export const lensFragment = /* glsl */ `
  ${shared}
  in vec3 vWorld;
  out vec4 outColor;
  uniform vec2 uCenter;
  uniform vec3 uEye;
  uniform float uRadius, uHeight, uIor, uDispersion, uShine, uRim;

  float box(vec2 p, vec2 size, float soft) {
    vec2 q = abs(p) - size;
    return 1.0 - smoothstep(0.0, soft, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0));
  }
  // A white room: a window high on the far left, a long pale strip on the right, a darker band low down.
  float room(vec3 d) {
    vec2 at = d.xy / max(0.2, d.z);
    float light = 0.82 + 0.18 * smoothstep(-0.6, 0.6, d.y);
    light += 1.3 * box(at - vec2(-0.62, 0.95), vec2(0.2, 0.17), 0.05);
    light += 0.5 * box(at - vec2(0.95, 0.5), vec2(0.04, 0.5), 0.05);
    return light;
  }

  void main() {
    vec3 ray = normalize(vWorld - uEye);
    float shown = smoothstep(0.0, 0.3, veil(uCenter));
    float cap = uHeight * uRadius;
    float sphere = (uRadius * uRadius + cap * cap) / (2.0 * cap);
    float level = sphere - cap;
    vec3 o = uEye - vec3(uCenter, -level);
    float b = dot(o, ray);
    // How far inside the outline this line of sight passes, at the base and at the dome.
    vec3 nearest = o - ray * b;
    float within = sphere - length(nearest);
    float base = uRadius - length(uEye.xy + ray.xy * (-uEye.z / ray.z) - uCenter);
    float onBase = clamp(base / max(1e-4, fwidth(base)) + 0.5, 0.0, 1.0);
    float onDome = nearest.z > level ? clamp(within / max(1e-4, fwidth(within)) + 0.5, 0.0, 1.0) : 0.0;
    float cover = max(onBase, onDome);
    if (cover * shown <= 0.0) discard;

    float h = max(0.0, b * b - dot(o, o) + sphere * sphere);
    vec3 p = o + ray * (-b - sqrt(h));
    vec3 n = normalize(p);
    float up = max(0.0, p.z - level);
    vec2 across = p.xy / uRadius;
    float rim = min(1.0, length(across));

    vec3 color;
    for (int c = 0; c < 3; c++) {
      float ior = uIor + (float(c) - 1.0) * uDispersion;
      vec3 inside = refract(ray, n, 1.0 / ior);
      // The flat side touches the page, so light that reaches it arrives right there.
      vec2 foot = p.xy + inside.xy / max(0.05, -inside.z) * up;
      vec3 far = p - inside * 2.0 * dot(p, inside);
      float open = 1.0;
      if (far.z > level) {
        // Some leaves through the far side of the dome instead, and lands beyond it, or misses the page.
        vec3 outside = refract(inside, -far / sphere, ior);
        if (dot(outside, outside) < 0.5) outside = inside;
        open = smoothstep(0.02, 0.14, -outside.z);
        foot = far.xy + outside.xy / max(0.06, -outside.z) * (far.z - level);
      }
      color[c] = mix(1.0, sheet(uCenter + foot)[c], open);
    }
    // Clear glass is seen at its edge: a fine dark line, brighter where the light leaves it.
    vec2 toLight = normalize(vec2(-0.62, 0.78));
    float side = dot(normalize(across + 1e-5), toLight);
    float shade = smoothstep(0.55, 1.0, rim);
    color *= 1.0 - uRim * 0.2 * shade * shade * (0.45 + 0.55 * side);
    color *= 1.0 - uRim * smoothstep(0.955, 0.995, rim) * (0.42 + 0.28 * side);
    // The same line where the dome turns away from the eye.
    float turning = clamp(-dot(n, ray), 0.0, 1.0);
    float brow = step(level, p.z) * (1.0 - smoothstep(0.1, 0.42, turning));
    float lip = smoothstep(0.86, 0.94, rim) * (1.0 - smoothstep(0.94, 0.975, rim));
    color = mix(color, vec3(1.0), uShine * lip * 0.75 * smoothstep(0.0, 1.0, -side));

    float f0 = pow((uIor - 1.0) / (uIor + 1.0), 2.0);
    float f = f0 + (1.0 - f0) * pow(1.0 - clamp(-dot(n, ray), 0.0, 1.0), 5.0);
    float light = room(reflect(ray, n));
    // The window is far brighter than the page, so even a faint reflection of it shows as white.
    color = mix(color, vec3(min(light, 1.0)), clamp(uShine * f, 0.0, 1.0));
    color += uShine * max(0.0, light - 1.0) * (0.5 + f);
    color *= 1.0 - uRim * 0.5 * brow * brow;
    outColor = vec4(clamp(color, 0.0, 1.0), cover * shown);
  }
`;
