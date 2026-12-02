export const CHART_POINTS = 6;
export const MAX_SPOTS = 8;

const shared = /* glsl */ `
  precision highp float;
  uniform sampler2D uSheet, uOrder, uLive;
  uniform int uSpotCount;
  uniform vec4 uSpots[${MAX_SPOTS}], uSlots[${MAX_SPOTS}];
  uniform vec2 uSheetSize;
  uniform float uTime, uMarks;
  uniform vec2 uChart[${CHART_POINTS}];
  uniform float uHead, uTail, uPulse;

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
    return chart(paper, p);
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
  void main() {
    outColor = vec4(sheet(vPlace), 1.0);
  }
`;
