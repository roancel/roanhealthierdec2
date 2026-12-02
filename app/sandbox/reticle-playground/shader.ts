import { SHIFT } from "./fade";
import { MAX_BARS, MAX_ORBS } from "./limits";
import { SHEET } from "./sheet-size";

const num = (value: number) => value.toFixed(4);

export const vertex = /* glsl */ `
  void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/** Pixels from the middle of the page, y down and z toward the reader; inside an orb, radii from its middle. */
export const fragment = /* glsl */ `
  precision highp float;
  precision highp int;
  out vec4 outColor;
  uniform sampler2D uSheet;
  uniform vec2 uPage, uOrigin;
  uniform float uVignette;
  uniform bool uLanding;
  uniform float uUnit;
  uniform float uDay, uRatio, uScale, uOpacity;
  uniform vec3 uPaper, uCharts, uAccent, uBody, uInk;
  uniform vec3 uLamp, uLampColor;
  uniform float uStrength, uFalloff, uHaze, uSpill, uBounce, uShadow, uAmbient, uSolid, uReflect;
  // x, y, how large, and how near.
  uniform vec4 uOrbs[${MAX_ORBS}];
  // Turn, half a sweep, distance out, and how far apart more than one ring is.
  uniform vec4 uArcs[${MAX_ORBS}];
  // Turn, where they begin and end, and half the height of the middle mark.
  uniform vec4 uTicks[${MAX_ORBS}];
  uniform float uBars[${MAX_ORBS * MAX_BARS * 2}];
  uniform vec4 uBarShape;
  uniform float uArcCount, uRings, uDash, uTickCount;
  uniform int uCenter, uBlend;
  uniform vec3 uArcColor, uTickColor, uBarColor, uCenterColor, uOverColor;
  uniform float uOver, uLineOpacity, uGlass;
  uniform int uCount;
  uniform float uMagnify, uIor, uDispersion, uInkAmount;
  uniform float uHeight, uBow, uReach, uSoft, uGather, uFringe, uBand;
  uniform float uWeight, uReticle;

  /** Where light going straight in, this far from the middle of a ball of glass, lands on the page under it. */
  float lands(float r, float ior) {
    float a = asin(min(r, 0.9995)), b = asin(min(r, 0.9995) / ior);
    float turn = min(2.0 * (a - b), 1.36);
    float out_ = sin(2.0 * b - a) - tan(turn) * (1.0 - cos(2.0 * b - a));
    // Past the first rim of the image it comes back around, upside down.
    return out_ / (uMagnify * max(0.12, 2.0 / uIor - 1.0));
  }

  float segment(vec2 p, vec2 a, vec2 b) {
    vec2 d = b - a;
    return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0));
  }
  /** Into the nearest of so many equal parts around, from this direction. */
  vec2 fold(vec2 p, float count, float from) {
    float part = 6.2831853 / count;
    float a = atan(p.y, p.x) - from;
    a = mod(a + part * 0.5, part) - part * 0.5;
    return length(p) * vec2(cos(a), sin(a));
  }
  /** How far the nearest arc, tick, bar and middle mark are. */
  vec4 reticle(vec2 p, int self) {
    vec4 found = vec4(9.0);
    vec4 arcs = uArcs[self], ticks = uTicks[self];
    for (int ring = 0; ring < 3; ring++) {
      if (float(ring) >= uRings || uArcCount < 0.5) break;
      // Each ring goes against the one before it.
      float way = mod(float(ring), 2.0) < 0.5 ? 1.0 : -1.0;
      vec2 q = fold(p, uArcCount, -0.7853982 + arcs.x * way);
      float angle = atan(q.y, q.x), reach = min(arcs.y, 3.1415926 / uArcCount);
      if (uDash > 1.5) {
        float piece = 2.0 * reach / (uDash * 2.0 - 1.0);
        float middle = -reach + piece * 0.5 + 2.0 * piece * clamp(floor((angle + reach - piece * 0.5) / (2.0 * piece) + 0.5), 0.0, uDash - 1.0);
        angle = clamp(angle, middle - piece * 0.5, middle + piece * 0.5);
      } else angle = clamp(angle, -reach, reach);
      found.x = min(found.x, length(q - (arcs.z - float(ring) * arcs.w) * vec2(cos(angle), sin(angle))));
    }
    if (uTickCount > 0.5) found.y = segment(fold(p, uTickCount, ticks.x - 1.5707963), vec2(ticks.y, 0.0), vec2(ticks.z, 0.0));
    if (uBarShape.w > 0.5) {
      float at = clamp(floor((abs(p.x) - uBarShape.x) / uBarShape.y + 0.5), 0.0, uBarShape.w - 1.0);
      int index = self * ${MAX_BARS * 2} + int(at) + (p.x < 0.0 ? ${MAX_BARS} : 0);
      // Its neighbors may be taller.
      for (int k = -1; k <= 1; k++) {
        float i = at + float(k);
        if (i < 0.0 || i > uBarShape.w - 0.5) continue;
        float x = uBarShape.x + uBarShape.y * i;
        found.z = min(found.z, segment(vec2(abs(p.x), abs(p.y)), vec2(x, 0.0), vec2(x, uBars[index + k])));
      }
    }
    float m = ticks.w;
    if (uCenter == 1) found.w = max(0.0, length(p) - m * 0.35);
    if (uCenter == 2) found.w = min(segment(abs(p), vec2(0.0), vec2(m, 0.0)), segment(abs(p), vec2(0.0), vec2(0.0, m)));
    if (uCenter == 3) found.w = abs(length(p) - m);
    if (uCenter == 4) found.w = min(segment(abs(p), vec2(m), vec2(m, m * 0.5)), segment(abs(p), vec2(m), vec2(m * 0.5, m)));
    return found;
  }

  float phone(vec2 at) {
    return 1e5;
  }
  /** How much of the lamp reaches an orb. */
  float reaches(vec3 from) {
    float far = length(uLamp - from) / (720.0 * uUnit);
    return min(1.35, pow(1.0 / max(0.35, far), uFalloff)) * uStrength;
  }
  /** What the orbs do to the light on a surface this near: what they gather beyond them, and what they keep from it. */
  vec4 thrown(vec2 at, float z) {
    vec3 glow = vec3(0.0);
    float shade = 1.0;
    for (int i = 0; i < uCount; i++) {
      vec4 o = uOrbs[i];
      float height = o.w - z;
      if (height < 0.0) continue;
      vec3 l = normalize(uLamp - o.xyw);
      vec2 beyond = o.xy - l.xy / max(0.3, l.z) * min(height, o.z * 1.1) * 0.75;
      float wide = o.z * (0.8 + 0.3 * height / (o.z + 1.0));
      vec2 q = (at - beyond) / wide;
      if (dot(q, q) > 9.0) continue;
      float e = reaches(o.xyw);
      // Warm at its edge, as the pool in the glass is.
      vec3 d2 = dot(q, q) * vec3(0.9, 1.06, 1.3);
      glow += exp(-d2 * 0.75) * e * vec3(1.0, 0.86, 0.66) * o.z * o.z / (wide * wide);
      shade *= 1.0 - 0.75 * uShadow * exp(-dot(q, q) * 1.6) / (1.0 + height / (o.z * 2.0));
    }
    return vec4(glow * uSpill, shade);
  }
  /** How much ink there is in a place, and how much of it is marked. */
  vec2 charts(vec2 at, vec2 dx, vec2 dy, float reveal) {
    vec2 k = 1.0 / (uScale * vec2(${num(SHEET.width)}, ${num(SHEET.height)}));
    vec2 uv = at * k + 0.5;
    uv.y += floor(uv.x) * ${num(SHIFT)};
    vec2 ink = textureGrad(uSheet, uv, dx * k, dy * k).rg;
    // Out toward the edges of the page; or, behind a headline, off to the right of it.
    vec2 half_ = at / (uPage * 0.5);
    float out_ = pow(pow(abs(half_.x), 2.4) + pow(abs(half_.y), 2.4), 1.0 / 2.4);
    float shown = mix(1.0, 1.0 - smoothstep(1.05 - 0.95 * uVignette, 1.08, out_), smoothstep(0.0, 0.08, uVignette));
    if (uLanding) {
      shown = smoothstep(0.44, 0.9, at.x / uPage.x + 0.5) * (1.0 - smoothstep(0.65, 1.0, abs(half_.y)));
      if (uPage.x <= 800.0) shown = smoothstep(0.3, 0.62, at.y / uPage.y + 0.5);
    }
    return vec2(1.0 - ink.g, max(0.0, ink.r - ink.g)) * mix(shown, 1.0, reveal);
  }
  /** The lamp in the air before a surface. */
  vec3 haze(vec2 at, float z) {
    vec3 to = (uLamp - vec3(at, z)) / (520.0 * uUnit);
    return uLampColor * uHaze * uStrength / (1.0 + 2.2 * dot(to, to));
  }
  /** By day there is light everywhere: an orb takes from it, and gives back some, tinted. */
  vec3 daylight(vec3 ground, vec4 spilt) {
    vec3 shade = mix(vec3(0.80, 0.76, 0.70), vec3(1.0), spilt.a);
    vec3 shadow = ground * spilt.a * mix(shade, vec3(1.0), 0.4);
    return min(vec3(1.0), shadow + spilt.rgb * uLampColor * 0.30 * (1.0 - spilt.a * 0.45) * vec3(1.0, 0.95, 0.86));
  }
  vec3 paper(vec2 at, vec2 ink) {
    float back = -340.0 * uUnit;
    vec4 spilt = thrown(at, back);
    spilt.a = mix(spilt.a, sqrt(spilt.a), uDay);
    vec3 air = haze(at, back);
    vec3 print_ = mix(uCharts, uAccent, ink.y / max(ink.x, 1e-3));
    vec3 ground = uPaper + air + spilt.rgb * uLampColor * 0.10;
    vec3 dark = mix(ground, print_ * min(vec3(1.35), vec3(0.92) + air * 3.0 + spilt.rgb * 0.45), ink.x * uOpacity);
    if (uDay <= 0.0) return dark;
    vec3 lit = daylight(uPaper + air, spilt);
    return mix(dark, mix(lit, print_, ink.x * uOpacity), uDay);
  }
  /** Into the pool of light, less than nothing; out of it, more. */
  float pool(vec2 p, float height) {
    float top = height + uBow * p.x * p.x - p.y;
    float edge = (length(p) - uReach) * 1.45;
    float k = 0.46;
    float h = clamp(0.5 + 0.5 * (edge - top) / k, 0.0, 1.0);
    return mix(top, edge, h) + k * h * (1.0 - h);
  }

  vec3 orb(vec2 p, float r, int self) {
    vec4 o = uOrbs[self];
    vec2 along = p / max(length(p), 1e-4), across = vec2(-along.y, along.x);
    vec3 n = vec3(along * r, sqrt(max(0.0, 1.0 - r * r)));
    vec3 l = normalize(uLamp - o.xyw);
    float e = reaches(o.xyw);
    vec3 lampLight = uLampColor * e;

    // Its color, as far as the lamp goes around it.
    float wrap = clamp(dot(n, l) * 0.5 + 0.5, 0.0, 1.0);
    // Light that has come through fills the far side from within.
    float through = clamp(dot(n, vec3(-l.xy, 0.25)) * 0.5 + 0.5, 0.0, 1.0);
    vec3 irradiance = vec3(uAmbient) + lampLight * (0.62 * wrap * wrap + 0.34 * through * through);
    // The others near it lend it some of theirs, and the phone takes some away.
    for (int j = 0; j < uCount; j++) {
      if (j == self) continue;
      vec3 to = uOrbs[j].xyw - o.xyw;
      float far = length(to);
      irradiance += uBounce * vec3(1.0, 0.86, 0.66) * reaches(uOrbs[j].xyw) * pow(uOrbs[j].z / far, 2.0) * pow(max(0.0, 0.35 + 0.65 * dot(n, to / far)), 2.0);
    }
    vec3 at = vec3(o.xy, o.w) + n * o.z;
    float facing = o.w > 0.0 ? 1.0 - n.z : n.z;
    float close = 0.0;
    irradiance *= 1.0 - 0.4 * close * facing;
    // By day the pale page lights it from all around, and most at its edge.
    irradiance += uDay * 0.10 * vec3(1.0, 0.99, 0.95) * (0.4 + 0.6 * r * r);
    vec3 base = uBody * irradiance;

    // The lamp, upside down on the far side of the ball; the more it is in front, the nearer the middle.
    float low = length(l.xy);
    vec2 axis = -l.xy / max(low, 1e-4);
    vec2 q = vec2(dot(p, vec2(axis.y, -axis.x)), dot(p, axis));
    float height = uHeight + (low - 0.8) * 0.55;
    vec3 spread = vec3(-0.026, 0.006, 0.046) * uFringe;
    vec3 starts = vec3(0.034, 0.0, -0.004);
    vec3 rise = vec3(0.19, 0.17, 0.185);
    // It gathers: faint where it comes in, and full where it leaves.
    float depth = smoothstep(height - 0.1, 0.92, q.y);
    float full = mix(1.0, depth * (0.35 + 0.65 * depth) * 1.12, uGather);
    float edgeSoft = mix(1.0, uSoft, 1.0 - smoothstep(0.35, 0.95, q.y));
    vec3 color;
    for (int c = 0; c < 3; c++) {
      float d = pool(q * (1.0 + spread[c]), height);
      float light = 1.0 - smoothstep(-0.14 * edgeSoft, 0.02 * edgeSoft, d);
      float around = smoothstep(starts[c], starts[c] + rise[c] * edgeSoft, d);
      around = mix(1.0, around, min(1.0, uBand * e));
      // What the pool does not fill is still the glass.
      color[c] = mix(base[c] * mix(around, 1.0, light * (1.0 - uBand * 0.4)), min(1.0, lampLight[c] * 0.92), clamp(light * full, 0.0, 1.0));
    }

    float px = 1.0 / uRatio;
    float lum = dot(color, vec3(0.2126, 0.7152, 0.0722));
    vec3 ink = mix(uBody * (0.35 + irradiance) * 0.9, uInk, smoothstep(0.13, 0.27, lum));
    vec3 marked = mix(uAccent * 0.8, vec3(0.52, 0.12, 0.0), smoothstep(0.13, 0.27, lum));
    float under = 0.0;
    float solid = mix(uSolid, 1.0, clamp(lum * 1.1 - 0.2, 0.0, 1.0));
    for (int i = 0; i < 3; i++) {
      float ior = uIor + (float(i) - 1.0) * uDispersion;
      float f = lands(r, ior), f2 = lands(r + 0.004, ior);
      float radial = min(abs(f2 - f) / 0.004, 14.0), round_ = min(abs(f) / max(r, 1e-3), 14.0);
      vec2 foot = o.xy + along * f * o.z;
      vec2 there = charts(foot, along * radial * px, across * round_ * px, 0.7);
      if (i == 1) under = there.x;
      vec3 behind = uPaper + haze(foot, 0.0) * 1.6;
            // A pale page comes through the glass in the color of the glass.
      behind = mix(behind, min(vec3(1.0), behind) * mix(uBody, vec3(1.0), 0.25), uDay);
      color[i] = mix(behind[i] * mix(1.0, 0.62, uDay) + color[i] * mix(0.45, 0.4, uDay), color[i], solid);
      // Squeezed past reading at the rim.
      float readable = 1.0 - smoothstep(0.9, 0.975, r);
      color[i] = mix(color[i], mix(ink[i], marked[i], there.y / max(there.x, 1e-3)), there.x * uInkAmount * readable);
    }

    // The room in its polished outside: the lamp and its glow, the phone standing by, and the other orbs.
    float fres = 0.035 + 0.965 * pow(1.0 - n.z, 5.0);
    vec3 m = reflect(vec3(0.0, 0.0, -1.0), n);
    float toLamp = max(0.0, dot(m, l));
    vec3 room = uLampColor * e * (0.04 + 0.30 * pow(toLamp, 5.0) + 2.2 * smoothstep(0.972, 0.995, toLamp));
    // The room is the page's own color, brighter up by the lamp.
    room = mix(room, uPaper * (0.55 + 0.4 * max(0.0, -m.y)) + room * 0.5, uDay);
    for (int j = 0; j < uCount; j++) {
      if (j == self) continue;
      vec3 c = uOrbs[j].xyw - at;
      float b = dot(c, m);
      float miss = sqrt(max(0.0, dot(c, c) - b * b)) / uOrbs[j].z;
      if (b > 0.0) room = mix(room, uBody * 0.8 * reaches(uOrbs[j].xyw), 1.0 - smoothstep(0.85, 1.05, miss));
    }
    float rimDark = 0.5 * smoothstep(0.86, 1.0, r) + 0.25 * smoothstep(0.97, 1.0, r);
    color *= 1.0 - rimDark * mix(1.0, 0.45, wrap) * mix(1.0, 0.6, uDay);
    color += room * fres * uReflect;

    // Without its glass, only what is drawn on it.
    if (uGlass < 1.0) {
      vec2 ink2 = charts(o.xy + p * o.z, vec2(px, 0.0), vec2(0.0, px), 0.0);
      under = mix(ink2.x, under, uGlass);
      color = mix(paper(o.xy + p * o.z, ink2), color, uGlass);
    }
    vec3 ground = color;
    float light = dot(ground, vec3(0.2126, 0.7152, 0.0722));
    float half_ = max(uWeight * 0.5 * o.z, 0.55);
    vec4 found = reticle(p / uReticle, self) * uReticle * o.z - half_;
    for (int k = 0; k < 4; k++) {
      float off = k == 0 ? found.x : k == 1 ? found.y : k == 2 ? found.z : found.w;
      vec3 tone = k == 0 ? uArcColor : k == 1 ? uTickColor : k == 2 ? uBarColor : uCenterColor;
      tone = mix(tone, uOverColor, uOver * smoothstep(0.05, 0.6, under));
      if (uBlend == 1) tone = mix(vec3(0.96), vec3(0.03), smoothstep(0.22, 0.42, light));
      if (uBlend == 2) tone = abs(tone - ground);
      if (uBlend == 3) tone = ground * tone;
      if (uBlend == 4) tone = 1.0 - (1.0 - clamp(ground, 0.0, 1.0)) * (1.0 - tone);
      float on = 1.0 - smoothstep(-0.5 * px, 0.5 * px, off);
      color = mix(color, tone, on * uLineOpacity);
    }
    return color;
  }

  void main() {
    vec2 at = ((gl_FragCoord.xy - uOrigin) / uRatio - uPage * 0.5) * vec2(1.0, -1.0);
    float px = 1.0 / uRatio;
    // From the nearest back, until nothing more can be seen.
    vec3 color = vec3(0.0);
    float left = 1.0;
    for (int i = 0; i < uCount; i++) {
      if (left <= 0.0) break;
      vec2 p = (at - uOrbs[i].xy) / uOrbs[i].z;
      float r = length(p);
      float cover = 1.0 - smoothstep(-0.5 * px, 0.5 * px, (r - 1.0) * uOrbs[i].z);
      if (cover <= 0.0 || left <= 0.0) continue;
      color += orb(p, min(r, 0.9995), i) * cover * left;
      left *= 1.0 - cover;
    }
    if (left > 0.0) color += paper(at, charts(at, vec2(px, 0.0), vec2(0.0, px), 0.0)) * left;
    // So that the darks do not band.
    color += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;
    outColor = vec4(color, 1.0);
  }
`;
