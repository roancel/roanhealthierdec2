import { SHIFT } from "./fade";
import { MAX_ORBS } from "./orbit";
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
  uniform vec2 uPage, uFade, uPhoneAt, uPhoneHalf, uPan;
  uniform float uPhoneRound, uUnit;
  uniform float uDay, uRatio, uScale, uVeil, uOpacity, uEdges, uReveal, uBackdrop;
  uniform vec3 uPaper, uPhone, uCharts, uAccent, uBody, uInk, uLine;
  uniform vec3 uLamp, uLampColor;
  uniform float uStrength, uFalloff, uHaze, uSpill, uBounce, uShadow, uAmbient, uSolid, uReflect;
  // x, y, how large, and how near.
  uniform vec4 uOrbs[${MAX_ORBS}];
  uniform float uArcs[${MAX_ORBS}];
  uniform int uCount;
  uniform float uMagnify, uIor, uDispersion, uInkAmount;
  uniform float uHeight, uBow, uReach, uSoft, uGather, uFringe, uBand;
  uniform float uShowLine, uWeight, uReticle;
  uniform mat3 uSpin[${MAX_ORBS}];
  uniform float uCubeOn, uCubeSize, uOrbFade, uTime;
  uniform float uLook[${MAX_ORBS}];
  uniform float uSeek[${MAX_ORBS}];
  uniform float uFound[${MAX_ORBS}];
  uniform float uBlue[${MAX_ORBS}];
  uniform vec3 uRollColor;
  uniform vec3 uCubeColor;
  uniform float uScreen, uScreenTint, uScreenGlow;
  uniform float uFrosting, uGlowing, uGlowReach, uRim, uPoolSize;
  uniform vec3 uFrost, uPoolColor, uGlow;
  uniform vec3 uScreenColor;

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
  /** How far the nearest line of the reticle is. */
  float reticle(vec2 p, float turn) {
    vec2 m = abs(p);
    float d = min(segment(m, vec2(0.0, 0.659), vec2(0.0, 0.905)), segment(m, vec2(0.659, 0.0), vec2(0.905, 0.0)));
    float bar = 0.419 + 0.0447 * clamp(floor((m.x - 0.419) / 0.0447 + 0.5), 0.0, 4.0);
    d = min(d, segment(m, vec2(bar, 0.0), vec2(bar, 0.067)));
    // Two arcs across from one another, upper right and lower left.
    float c = cos(turn), s = sin(turn);
    vec2 q = vec2(c * p.x + s * p.y, c * p.y - s * p.x);
    vec2 e = normalize(vec2(1.0, -1.0));
    if (dot(q, e) < 0.0) q = -q;
    vec2 local = vec2(dot(q, e), abs(dot(q, vec2(-e.y, e.x))));
    float angle = min(atan(local.y, local.x), 0.457);
    return min(d, length(local - 0.885 * vec2(cos(angle), sin(angle))));
  }

  /** The outline an orb becomes at rest, in shares of its radius: a plus, and ticks around it, one standing out where it is looking. k is how far it has come in; seek, where it looks, as a share of the way round from the top; found, once it has stopped there. */
  float dial(vec2 q, float k, float seek, float found) {
    float tau = 6.2831853;
    float reveal = smoothstep(0.0, 0.75, k);
    float grow = smoothstep(0.15, 1.0, k);
    float ang = fract(atan(q.x, -q.y) / tau + 1.0);
    float plus = 0.17 * grow;
    float d = min(segment(q, vec2(-plus, 0.0), vec2(plus, 0.0)), segment(q, vec2(0.0, -plus), vec2(0.0, plus)));
    // A dial: short ticks all round, rising steeply to one long one.
    float n = 72.0;
    float cell = floor(ang * n + 0.5) / n;
    if (cell <= reveal) {
      float off = abs(fract(cell - seek + 0.5) - 0.5) * n;
      float peak = exp(-off * off / 5.0);
      float len = (0.018 + (0.17 + 0.05 * found) * peak) * grow;
      vec2 dir = vec2(sin(cell * tau), -cos(cell * tau));
      d = min(d, segment(q, dir * 0.965, dir * (0.965 - len)));
    }
    return d;
  }

  float phone(vec2 at) {
    vec2 q = abs(at - uPhoneAt) - uPhoneHalf + uPhoneRound;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uPhoneRound;
  }
  /** How much of the lamp reaches an orb: it is far off, or the phone is in the way. */
  float reaches(vec3 from) {
    vec3 to = uLamp - from;
    float far = length(to) / (720.0 * uUnit);
    float light = pow(1.0 / max(0.35, far), uFalloff);
    if (from.z < 0.0 && uLamp.z > 0.0) {
      float over = phone(from.xy + to.xy * (-from.z / to.z));
      light *= mix(0.3, 1.0, smoothstep(-70.0 * uUnit, 70.0 * uUnit, over));
    }
    return min(1.35, light) * uStrength;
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
      float e = reaches(o.xyw) * (1.0 - uLook[i]);
      // Warm at its edge, as the pool in the glass is.
      vec3 d2 = dot(q, q) * vec3(0.9, 1.06, 1.3);
      glow += exp(-d2 * 0.75) * e * vec3(1.0, 0.86, 0.66) * o.z * o.z / (wide * wide);
      shade *= 1.0 - (1.0 - uLook[i]) * 0.75 * uShadow * exp(-dot(q, q) * 1.6) / (1.0 + height / (o.z * 2.0));
    }
    return vec4(glow * uSpill, shade);
  }
  /** How much ink there is in a place, and how much of it is marked. */
  vec2 charts(vec2 at, vec2 dx, vec2 dy, float reveal) {
    vec2 k = 1.0 / (uScale * vec2(${num(SHEET.width)}, ${num(SHEET.height)}));
    vec2 uv = (at + uPan) * k + 0.5;
    uv.y += floor(uv.x) * ${num(SHIFT)};
    vec2 ink = textureGrad(uSheet, uv, dx * k, dy * k).rg;
    float shown = smoothstep(uFade.x, uFade.y, at.x / uPage.x + 0.5);
    // Stacked, the headline is above.
    if (uPage.x <= 800.0) shown = smoothstep(0.3, 0.62, at.y / uPage.y + 0.5);
    shown *= 1.0 - smoothstep(1.0 - uEdges, 1.0, abs(at.y) / (uPage.y * 0.5));
    shown = mix(1.0, shown, uVeil);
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
    // At dusk the page is darker above and paler below.
    vec3 sky = uPaper * mix(1.0, 0.8 + 0.42 * clamp(at.y / uPage.y + 0.5, 0.0, 1.0), 1.0 - uDay);
    vec3 ground = sky + air + spilt.rgb * uLampColor * 0.10;
    vec3 dark = mix(ground, print_ * min(vec3(1.35), vec3(0.92) + air * 3.0 + spilt.rgb * 0.45), ink.x * uOpacity);
    if (uDay <= 0.0) return dark;
    vec2 away = -normalize(uLamp.xy - uPhoneAt) * 46.0 * uUnit;
    spilt.a *= 1.0 - 0.34 * uShadow * exp(-max(0.0, phone(at - away) + 20.0 * uUnit) / (62.0 * uUnit));
    vec3 lit = daylight(uPaper + air, spilt);
    return mix(dark, mix(lit, print_, ink.x * uOpacity), uDay);
  }
  vec3 device(vec2 at, float d) {
    vec4 spilt = thrown(at, 0.0);
    vec3 lit = (uPhone + haze(at, 0.0) * 0.7) * spilt.a + spilt.rgb * uLampColor * 0.13;
    // Its edge catches the lamp, and whatever passes.
    vec2 e = vec2(1.0, 0.0);
    vec2 n = normalize(vec2(phone(at + e) - phone(at - e), phone(at + e.yx) - phone(at - e.yx)) + 1e-5);
    float rim = smoothstep(-2.2 * uUnit, -0.6 * uUnit, d);
    vec3 l = normalize(uLamp - vec3(at, 0.0));
    vec3 dark = lit + rim * uLampColor * (0.03 + 0.16 * max(0.0, dot(n, normalize(l.xy))) * uStrength + spilt.rgb * 0.25);
    if (uDay <= 0.0) return dark;
    vec3 day = daylight(uPhone, spilt);
    // By day it is told from the page by its edge, its own shade below, and the light along the top.
    day -= rim * (0.10 + 0.10 * max(0.0, -dot(n, normalize(l.xy))));
    day *= mix(0.955, 1.0, smoothstep(-1.0, 0.6, -(at.y - uPhoneAt.y) / uPhoneHalf.y));
    return mix(dark, day, uDay);
  }

  /** Into the pool of light, less than nothing; out of it, more. */
  float pool(vec2 p, float height) {
    float top = height + uBow * p.x * p.x - p.y;
    float edge = (length(p) - uReach) * 1.45;
    float k = 0.46;
    float h = clamp(0.5 + 0.5 * (edge - top) / k, 0.0, 1.0);
    return mix(top, edge, h) + k * h * (1.0 - h);
  }

  /** The cross in the glass: three square bars through its middle. Turned so that the point in question lies along x. */
  vec3 toArm(vec3 p, int k, float s) {
    return k == 0 ? vec3(s * p.x, p.y, p.z) : k == 1 ? vec3(s * p.y, p.z, p.x) : vec3(s * p.z, p.x, p.y);
  }
  vec3 fromArm(vec3 n, int k, float s) {
    return k == 0 ? vec3(s * n.x, n.y, n.z) : k == 1 ? vec3(n.z, s * n.x, n.y) : vec3(n.y, n.z, s * n.x);
  }
  /** Keeps what is on the inside of one face. */
  void clip(vec3 n, float d, vec3 ro, vec3 rd, inout float t0, inout float t1, inout vec3 n0) {
    float dn = dot(n, rd), s = d - dot(n, ro);
    if (abs(dn) < 1e-6) {
      if (s < 0.0) t0 = 1e9;
      return;
    }
    float t = s / dn;
    if (dn < 0.0) {
      if (t > t0) { t0 = t; n0 = n; }
    } else t1 = min(t1, t);
  }
  /** How far along a ray in the glass it meets the star, which way that face looks, and how much of the star it goes through. */
  float star(vec3 ro, vec3 rd, out vec3 normal, out float through) {
    // Hairline arms, about a pixel and a half across once magnified.
    float h = uCubeSize, a = 0.01;
    float best = 1e9;
    normal = vec3(0.0, 0.0, 1.0);
    through = 0.0;
    for (int k = 0; k < 3; k++) {
      for (int j = 0; j < 2; j++) {
        float s = j == 0 ? 1.0 : -1.0;
        vec3 o = toArm(ro, k, s), d = toArm(rd, k, s);
        float t0 = -1e9, t1 = 1e9;
        vec3 n0 = vec3(0.0);
        clip(vec3(1.0, 0.0, 0.0), h, o, d, t0, t1, n0);
        clip(vec3(-1.0, 0.0, 0.0), a, o, d, t0, t1, n0);
        clip(vec3(0.0, 1.0, 0.0), a, o, d, t0, t1, n0);
        clip(vec3(0.0, -1.0, 0.0), a, o, d, t0, t1, n0);
        clip(vec3(0.0, 0.0, 1.0), a, o, d, t0, t1, n0);
        clip(vec3(0.0, 0.0, -1.0), a, o, d, t0, t1, n0);
        if (t0 < t1 && t0 > 0.0 && t0 < best) {
          best = t0;
          normal = fromArm(n0, k, s);
          through = t1 - t0;
        }
      }
    }
    return best;
  }

  vec3 orb(vec2 p, float r, int self) {
    // On the screen the glass is clear, so its colors are the screen's own; otherwise it is the color of the glass.
    vec3 glass = uScreen > 0.5 ? vec3(0.9, 0.91, 0.92) : uBody;
    vec4 o = uOrbs[self];
    vec2 along = p / max(length(p), 1e-4), across = vec2(-along.y, along.x);
    vec3 n = vec3(along * r, sqrt(max(0.0, 1.0 - r * r)));
    // Every orb is lit alike, as one by the phone is: the lamp above, nothing in its way.
    vec3 l = normalize(uLamp - vec3(uPhoneAt, o.w));
    float e = min(1.35, pow(1.0 / max(0.35, length(uLamp - vec3(uPhoneAt, o.w)) / (720.0 * uUnit)), uFalloff)) * uStrength;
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
    float close = 1.0 - smoothstep(0.0, 190.0 * uUnit, max(0.0, phone(at.xy)) + abs(at.z) * 0.6);
    if (o.w > 0.0) irradiance *= 1.0 - 0.4 * close * facing;
    // By day the pale page lights it from all around, and most at its edge.
    irradiance += uDay * 0.10 * vec3(1.0, 0.99, 0.95) * (0.4 + 0.6 * r * r);
    vec3 base = glass * irradiance;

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
    float glowAt = 0.0;
    // At rest the gradient wipes up over it from below, and away again before it goes on; rolling, it is clear glass.
    float sweep = mix(1.25, -1.25, uBlue[self]);
    float wiped = smoothstep(sweep - 0.16, sweep + 0.16, q.y);
    // The light the glass gathers below: all of it, or on the screen without the gradient, some.
    float focused = uScreen > 0.5 ? mix(0.4, 1.0, uScreenGlow) : 1.0;
    // On the screen, what comes through is all in one color: black and white as it rolls, blue once it has stopped on something.
    vec3 hue = mix(uRollColor, uScreenColor, uBlue[self]);
    vec3 color;
    for (int c = 0; c < 3; c++) {
      float d = pool(q * (1.0 + spread[c]), height);
      float light = (1.0 - smoothstep(-0.14 * edgeSoft, 0.02 * edgeSoft, d)) * wiped;
      float around = smoothstep(starts[c], starts[c] + rise[c] * edgeSoft, d);
      around = mix(1.0, around, min(1.0, uBand * e) * wiped);
      // What the pool does not fill is still the glass.
      color[c] = mix(base[c] * mix(around, 1.0, light * (1.0 - uBand * 0.4)), min(1.0, lampLight[c] * 0.92), clamp(light * full * focused, 0.0, 1.0));
      if (c == 1) glowAt = clamp(light * full, 0.0, 1.0);
    }

    float px = 1.0 / uRatio;
    float lum = dot(color, vec3(0.2126, 0.7152, 0.0722));
    vec3 ink = mix(glass * (0.35 + irradiance) * 0.9, uInk, smoothstep(0.13, 0.27, lum));
    vec3 marked = mix(uAccent * 0.8, vec3(0.52, 0.12, 0.0), smoothstep(0.13, 0.27, lum));
    float solid = mix(uSolid, 1.0, clamp(lum * 1.1 - 0.2, 0.0, 1.0));
    for (int i = 0; i < 3; i++) {
      float ior = uIor + (float(i) - 1.0) * uDispersion;
      float f = lands(r, ior), f2 = lands(r + 0.004, ior);
      float radial = min(abs(f2 - f) / 0.004, 14.0), round_ = min(abs(f) / max(r, 1e-3), 14.0);
      vec2 foot = o.xy + along * f * o.z;
      vec2 there = charts(foot, along * radial * px, across * round_ * px, uReveal);
      // In front of the phone, the phone is what is seen through it.
      float d = phone(foot);
      float soft = max(0.7, radial * px);
      float on = o.w > 0.0 ? 1.0 - smoothstep(-soft, soft, d) : 0.0;
      there *= 1.0 - on;
      float edge = o.w > 0.0 ? 1.0 - smoothstep(0.0, 1.2 * uUnit + soft, abs(d)) : 0.0;
      vec3 behind = mix(uPaper, uPhone * 1.5, on) + haze(foot, 0.0) * 1.6;
            // A pale page comes through the glass in the color of the glass.
      behind = mix(behind, min(vec3(1.0), behind) * mix(glass, vec3(1.0), 0.25), uDay);
      if (uScreen > 0.5) behind = mix(behind, hue * (0.6 + 0.4 * min(vec3(1.0), behind)), uScreenTint);
      color[i] = mix(behind[i] * mix(1.0, 0.62, uDay) + color[i] * mix(0.45, 0.4, uDay), color[i], solid);
      color[i] *= mix(1.0, mix(0.8, 0.97, uDay), on * (1.0 - smoothstep(0.5, 0.9, lum)));
      // Squeezed past reading at the rim.
      float readable = 1.0 - smoothstep(0.9, 0.975, r);
      // The print, lit as the glass is lit where it is seen.
      float inkHere = uScreen > 0.5 ? hue[i] * mix(0.78, 1.08, smoothstep(0.1, 0.55, lum)) : ink[i];
      float markHere = uScreen > 0.5 ? inkHere : marked[i];
      float printed = uScreen > 0.5 ? 1.0 : uInkAmount;
      color[i] = mix(color[i], mix(inkHere, markHere, there.y / max(there.x, 1e-3)), there.x * printed * readable);
      color[i] = mix(color[i], inkHere, edge * 0.5 * readable);
    }

    // The globe: frosted glass, the research faint through it, paler toward its edge; at rest a dark pool fills its lower part, glowing above and colored at its edge, wiped up over it from below.
    if (uScreen < 0.5) {
      vec3 frosted = mix(color, uFrost * (1.0 + 0.22 * pow(r, 4.0)), uFrosting);
      vec3 globe;
      vec2 centre = vec2(0.0, 0.43);
      vec2 size = vec2(0.66, 0.5) * uPoolSize;
      for (int c = 0; c < 3; c++) {
        // Each color a little larger or smaller than the next, so its edge comes apart.
        vec2 off = (p - centre) / (size * (1.0 + spread[c] * 2.2));
        float e = length(off) - 1.0;
        // Soft where it meets the glow above, crisp below.
        float soft = mix(0.42, 0.035, smoothstep(-0.7, 0.35, off.y / max(length(off), 1e-3)));
        float inside = 1.0 - smoothstep(-soft, 0.015, e);
        float glow = exp(-max(0.0, e) * uGlowReach) * (1.0 - inside) * smoothstep(1.0, 0.2, -off.y + 0.6);
        globe[c] = mix(mix(frosted[c], uGlow[c], clamp(glow * uGlowing, 0.0, 1.0)), uPoolColor[c] * (0.7 + 0.3 * clamp(-off.y, 0.0, 1.0)), inside);
      }
      float rise = mix(1.25, -1.25, uBlue[self]);
      color = mix(frosted, globe, smoothstep(rise - 0.18, rise + 0.18, p.y));
    }

    // The star held inside, seen through the front of the glass, turned as the ball has rolled.
    if (uCubeOn > 0.5) {
      vec3 into = refract(vec3(0.0, 0.0, -1.0), n, 1.0 / uIor);
      mat3 turn = uSpin[self];
      vec3 face;
      float through;
      float t = star(transpose(turn) * n, transpose(turn) * into, face, through);
      if (t < 1e8) {
        vec3 fw = turn * face;
        float lit = max(0.0, dot(fw, l));
        // The faces toward the reader take the room; the rest take the glass around them.
        float up = 0.5 + 0.5 * fw.z;
        vec3 cubeColor = uScreen > 0.5 ? mix(uRollColor, uCubeColor, uBlue[self]) : uCubeColor;
        vec3 shade = cubeColor * (vec3(0.16 + 0.42 * up) * mix(vec3(1.0), glass * 1.25, 0.35) + lampLight * 0.85 * lit);
        shade += lampLight * 0.8 * (0.5 * pow(max(0.0, dot(reflect(into, fw), l)), 28.0) + 0.06 * pow(1.0 - abs(dot(fw, into)), 3.0));
        float cover = clamp(through * o.z / (2.2 * px), 0.0, 1.0) * (1.0 - smoothstep(0.9, 0.98, r));
        color = mix(color, shade, cover * 0.94);
      }
    }

    // The room in its polished outside: the lamp and its glow, the phone standing by, and the other orbs.
    float fres = 0.035 + 0.965 * pow(1.0 - n.z, 5.0);
    vec3 m = reflect(vec3(0.0, 0.0, -1.0), n);
    float toLamp = max(0.0, dot(m, l));
    vec3 room = uLampColor * e * (0.04 + 0.30 * pow(toLamp, 5.0) + 2.2 * smoothstep(0.972, 0.995, toLamp));
    // The room is the page's own color, brighter up by the lamp.
    room = mix(room, uPaper * (0.55 + 0.4 * max(0.0, -m.y)) + room * 0.5, uDay);
    if (m.z * at.z < 0.0) {
      vec2 hit = at.xy + m.xy * (-at.z / m.z);
      room = mix(room, uPhone * 1.4 + 0.02, 1.0 - smoothstep(-12.0 * uUnit, 12.0 * uUnit, phone(hit)));
    }
    for (int j = 0; j < uCount; j++) {
      if (j == self) continue;
      vec3 c = uOrbs[j].xyw - at;
      float b = dot(c, m);
      float miss = sqrt(max(0.0, dot(c, c) - b * b)) / uOrbs[j].z;
      if (b > 0.0) room = mix(room, glass * 0.8 * reaches(uOrbs[j].xyw), 1.0 - smoothstep(0.85, 1.05, miss));
    }
    float rimDark = 0.5 * smoothstep(0.86, 1.0, r) + 0.25 * smoothstep(0.97, 1.0, r);
    color *= 1.0 - rimDark * mix(1.0, 0.45, wrap) * mix(1.0, 0.6, uDay) * (uScreen < 0.5 ? 0.15 : 1.0);
    color += room * fres * uReflect;
    // A fine bright line at its edge.
    if (uScreen < 0.5) color = mix(color, vec3(1.0), uRim * (0.35 * smoothstep(0.82, 0.985, r) + 0.65 * smoothstep(0.965, 0.993, r)));

    float half_ = max(uWeight * 0.5 * o.z, 0.55);
    float off = reticle(p / uReticle, uArcs[self]) * uReticle * o.z - half_;
    return mix(color, uLine, uShowLine * (1.0 - smoothstep(-0.5 * px, 0.5 * px, off)));
  }

  void main() {
    vec2 at = (gl_FragCoord.xy / uRatio - uPage * 0.5) * vec2(1.0, -1.0);
    float px = 1.0 / uRatio;
    // From the nearest back, until nothing more can be seen.
    vec3 color = vec3(0.0);
    float left = 1.0;
    bool passed = false;
    float d = phone(at);
    float inPhone = 1.0 - smoothstep(-0.5 * px, 0.5 * px, d);
    for (int i = 0; i < uCount; i++) {
      if (left <= 0.0) break;
      if (!passed && uOrbs[i].w < 0.0) {
        passed = true;
        if (inPhone > 0.0) color += device(at, d) * inPhone * left;
        left *= 1.0 - inPhone;
      }
      vec2 p = (at - uOrbs[i].xy) / uOrbs[i].z;
      float r = length(p);
      float cover = 1.0 - smoothstep(-0.5 * px, 0.5 * px, (r - 1.0) * uOrbs[i].z);
      if (cover <= 0.0 || left <= 0.0) continue;
      vec3 seen = orb(p, min(r, 0.9995), i);
      // Quieter than all else, and quieter still where the page fades.
      vec2 c = uOrbs[i].xy;
      float shown = uPage.x <= 800.0 ? smoothstep(0.3, 0.62, c.y / uPage.y + 0.5) : smoothstep(uFade.x, uFade.y, c.x / uPage.x + 0.5);
      shown *= 1.0 - smoothstep(1.0 - uEdges, 1.0, abs(c.y) / (uPage.y * 0.5));
      float fade = 1.0 - (1.0 - uOrbFade) * mix(0.55, 1.0, shown) * (1.0 - uLook[i]);
      seen = mix(seen, paper(at, charts(at, vec2(px, 0.0), vec2(0.0, px), 0.0)), fade);
      color += seen * cover * left;
      left *= 1.0 - cover;
    }
    if (!passed && left > 0.0) {
      if (inPhone > 0.0) color += device(at, d) * inPhone * left;
      left *= 1.0 - inPhone;
    }
    // The research shows only through the orbs; the open page, as much as asked, by default none.
    if (left > 0.0) color += paper(at, charts(at, vec2(px, 0.0), vec2(0.0, px), 0.0) * uBackdrop) * left;
    // Any orb at rest drawn in outline, over everything near it.
    for (int i = 0; i < uCount; i++) {
      float k = uLook[i];
      if (k <= 0.001) continue;
      float size = uOrbs[i].z * uReticle;
      vec2 q = (at - uOrbs[i].xy) / size;
      if (dot(q, q) > 1.6) continue;
      float half_ = max(uWeight * 0.5 * size, 0.5 * px);
      float line = 1.0 - smoothstep(-0.5 * px, 0.5 * px, dial(q, k, uSeek[i], uFound[i]) * size - half_);
      // Behind the phone, as the orb is.
      if (uOrbs[i].w < 0.0) line *= 1.0 - inPhone;
      color = mix(color, uLine, line * smoothstep(0.0, 0.25, k) * mix(1.0, 0.6, uOrbFade));
    }
    // So that the darks do not band.
    color += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;
    outColor = vec4(color, 1.0);
  }
`;
