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
  uniform sampler2D uSheet, uWords;
  uniform vec2 uPage, uFade, uPhoneAt, uPhoneHalf, uPan;
  uniform float uPhoneRound, uUnit;
  uniform float uDay, uRatio, uScale, uVeil, uOpacity, uEdges, uReveal;
  uniform vec3 uPaper, uPhone, uCharts, uAccent, uBody, uInk, uLine;
  uniform vec3 uLamp, uLampColor;
  uniform float uStrength, uFalloff, uHaze, uSpill, uBounce, uShadow, uAmbient, uSolid, uReflect;
  // x, y, how large, and how near.
  uniform vec4 uOrbs[${MAX_ORBS}];
  uniform float uArcs[${MAX_ORBS}];
  uniform int uCount;
  uniform float uMagnify, uIor, uDispersion, uInkAmount;
  // The glass as seen: saturation and brightness; and the glow round its edge.
  uniform float uOrbSat, uOrbBright, uEdgeGlow, uEdgeGlowWidth;
  uniform float uGloss, uGlossSize, uGlossAngle, uGlossOut, uGlossRim;
  uniform float uDispersionEdge, uGlossSoft, uWobble, uWobbleScale, uWobbleStretch, uGradPhase, uGradInner, uInkOver, uRimShade, uWordsOn, uEdgeHold, uWallEdge, uWallEdgeWidth;
  uniform vec3 uWallEdgeColor;
  uniform vec3 uPageInkColor;
  uniform float uWall, uWallLine, uWallDark, uWallHaze, uSoftbox, uSoftboxSize, uTexture, uTextureScale;
  // The page as a gradient, top to bottom (dusk), in place of the flat paper.
  uniform float uPaperGradient, uPaperMidAt, uPaperAngle, uPaperFadeAt;
  // How far the gradient under each orb is slid, so that at rest its band crosses the orb where wanted.
  uniform vec2 uBandShift[${MAX_ORBS}];
  /** Each orb's glass color: saturation and brightness. */
  uniform vec2 uOrbTone[${MAX_ORBS}];
  /** How far each orb's middle has cleared to the field itself: crisp ink on white, the glass only at the rim. */
  uniform float uClear[${MAX_ORBS}];
  uniform vec3 uPaperTop, uPaperMid, uPaperBottom, uPaperBelow;
  uniform float uHeight, uBow, uReach, uSoft, uGather, uFringe, uBand;
  uniform float uShowLine, uWeight, uReticle;
  uniform mat3 uSpin[${MAX_ORBS}];
  uniform float uCubeOn, uCubeSize, uOrbFade, uTime;
  uniform float uLook[${MAX_ORBS}];
  uniform float uSeek[${MAX_ORBS}];
  uniform float uFound[${MAX_ORBS}];
  uniform float uBlue[${MAX_ORBS}];
  // Rings of dots: how far the three rings of each orb have fanned apart (0, one ring; 1, three).
  uniform float uRingSpread[${MAX_ORBS}];
  // Thinking traces: how far through its pulse each orb is (0, none), and which way its tag lies.
  uniform float uPulse[${MAX_ORBS}];
  uniform float uPulseDir[${MAX_ORBS}];
  uniform float uRingDots, uRingRadius, uRingDot, uRingTilt;
  /** Circle ring: how many circles, how far out (a share of the ball), how large; and how far each ball's first six are lit. */
  uniform float uCircles, uCircleRing, uCircleSize;
  /** The orbs in full wherever they are (the blank page), however the page's research fades across it. */
  uniform float uOrbsFull;
  uniform float uCircleLit[${MAX_ORBS * 6}];
  uniform vec3 uRollColor;
  uniform vec3 uCubeColor;
  uniform float uScreen, uScreenTint, uScreenGlow;
  uniform vec3 uScreenColor;
  // The Dec 1 reticle, held in the glass.
  uniform float uFilRing, uFilGlass, uFilTubes;
  // How far each end dash (+x, -x, +y, -y) has slid in along its axis, to point at what is under the middle (shares of the ring).
  uniform vec4 uDashIn;
  // Two arcs between neighbouring dashes, one straight across from the other: where the first starts and ends (radians, from +x toward +y).
  uniform float uArcsOn, uArcFrom, uArcTo;
  uniform float uFilOn, uFilR, uFilWire, uFilTicks, uFilTickLen, uFilPoles, uFilBend;
  uniform float uArcStart, uArcLen, uDashScale;
  // The other filament: six circles around one, the middle one breathing (its radius, in radii), the six turned this far.
  uniform float uAxisFrom, uAxisTo, uCrossStyle, uCrossFrom, uCrossTo;
  // The dial from the Figma motion frame: how far in it has come, its read head, radius, trails, check and logo, at this moment.
  uniform float uDialAlpha, uDialScale, uDialHead, uDialEmblem, uDialRadiusA, uDialRadiusAng, uDialCheckA, uDialCheckS, uDialMarkA, uDialMarkRot, uDialMarkS, uDialLogoA, uDialLogoS, uDialWeight;
  uniform vec3 uDialTrailA, uDialTrailS, uDialAccent, uDialInk;
  uniform float uDotsOn, uDotCycle, uDotTravel;
  // Where the dots are in their round when the orb landing drives them (0 to 1, once); less than nothing, on their own timer.
  uniform float uDotPhase;
  uniform float uFilStyle, uHexCenter, uHexTurn, uHexGap, uHexGlass, uHexTube, uHexBend, uHexShine, uHexEdge, uHexFrost, uHexShape;
  uniform vec3 uFilColor;
  // A striped backdrop only the orbs see: bent through them, and in their shine.
  uniform float uEnvKind, uEnvRefract, uEnvReflect, uEnvPeriod, uEnvSharp, uEnvAngle, uEnvDepth, uEnvDispersion, uEnvDrift;
  uniform vec3 uEnvLight, uEnvDark;
  // The gradient backdrop: white above, blue below, a bright band where they meet.
  uniform vec3 uGradTop, uGradBottom, uGradBand;
  // The research only through the orbs, and a light grid on the page behind the phone.
  // How far the world has slid under the hero orb, in pixels: the backdrops and grid go with it.
  uniform float uWorldX, uWorldY;
  // The headline above and the orb below it, centred: the research shows below, as when stacked.
  uniform float uStacked;
  // Drawn on a layer of its own over everything: only the orbs, and clear elsewhere.
  uniform float uOverlay;
  uniform float uResearch, uUnderGlow, uPageInk, uPageBlur, uExport;
  // A flat look at the backdrop under the orb, in a corner: where (left, top, width, height, from the middle of the page), what it centres on, and how much of the backdrop it spans; the orb's radius, to mark it.
  uniform vec4 uPreview;
  uniform vec2 uPreviewCentre;
  uniform float uPreviewSpan, uPreviewOrb;
  uniform float uHideField, uGridOn, uGridOpacity, uGridSize, uGridWeight;
  // The prism backdrop: pale blue to white, crossed by fine bright streaks; and a thin film's rainbow at the rim.
  uniform vec3 uPrismLow, uPrismHigh, uPrismGlow;
  uniform float uPrismGlowAmount, uPrismRim;
  uniform float uPrismStreaks, uPrismSpacing, uPrismSharp, uIridescence;
  uniform float uGradScale, uGradProfile, uGradShoulder, uGradBlue, uHorizonSplit, uHorizonHold;
  uniform vec3 uHorizonSkyFar, uHorizonGroundFar;
  uniform float uStripCore, uStripReach, uStripLower, uStripSoft, uStripSliver, uStripSliverAt, uStripSliverWidth;
  uniform vec3 uStripDark, uStripNavy, uStripBlue, uStripSliverColor;
  uniform float uGradSoft, uGradBandAt, uGradBandWidth, uGradBandGlow;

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

  /** Space between the circles' middle lines: the gap asked for, plus the width of the rings either side, so it is the clear space between their edges. */
  float hexSpacing() {
    return uHexGap + 2.0 * (uHexGlass > 0.5 ? uHexTube : uFilWire);
  }
  /** Six circles around one, none touching: a gap between each of the six and the middle one, and between neighbours, all within the filament's size. As the middle one grows the six shrink, and as it shrinks they grow, never larger than it so they keep apart. */
  float hexCircles(vec2 q) {
    float rc = uHexCenter, gap = hexSpacing();
    float ro = max(0.0, min((uFilR - rc - gap) * 0.5, rc));
    float d = abs(length(q) - rc);
    for (int k = 0; k < 6; k++) {
      float a = float(k) * 1.0471976 + uHexTurn;
      d = min(d, abs(length(q - vec2(cos(a), sin(a)) * (rc + gap + ro)) - ro));
    }
    return d;
  }
  /** How far a point (in the filament's own frame, radii) is from the surface of the nearest glass ring: each a tube of uHexTube around a circle lying flat in the plane. And the nearest point on that ring's middle line. */
  float ringField(vec3 p, out vec3 onLine) {
    float rc = uHexCenter, gap = hexSpacing();
    float ro = max(0.0, min((uFilR - rc - gap) * 0.5, rc));
    onLine = vec3(p.xy / max(length(p.xy), 1e-5) * rc, 0.0);
    float best = length(p - onLine);
    for (int k = 0; k < 6; k++) {
      float a = float(k) * 1.0471976 + uHexTurn;
      vec2 c = vec2(cos(a), sin(a)) * (rc + gap + ro);
      vec2 v = p.xy - c;
      vec3 on = vec3(c + v / max(length(v), 1e-5) * ro, 0.0);
      float d = length(p - on);
      if (d < best) {
        best = d;
        onLine = on;
      }
    }
    return best - uHexTube;
  }
  /** How far a point (in the filament's frame, radii) is from the nearest of the seven disks: flat glass coins, flat on both faces, uHexTube either side of the plane, their edge a little rounded. Exact, so tracing it leaves no seams. */
  float coinField(vec3 p) {
    float rc = uHexCenter, gap = hexSpacing();
    float ro6 = max(0.0, min((uFilR - rc - gap) * 0.5, rc));
    float H = uHexTube, e = min(0.6 * H, 0.02);
    float best = 1e9;
    for (int k = 0; k < 7; k++) {
      vec2 c = vec2(0.0);
      float rr = rc;
      if (k > 0) {
        float a = float(k - 1) * 1.0471976 + uHexTurn;
        c = vec2(cos(a), sin(a)) * (rc + gap + ro6);
        rr = ro6;
      }
      vec2 d = vec2(length(p.xy - c) - max(0.0, rr - e), abs(p.z) - (H - e));
      best = min(best, min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - e);
    }
    return best;
  }
  /** The seven coins, met along a ray into the ball (traced through the slab they lie in): how much of the pixel they cover, and the surface's facing where met, turned as the ball is. */
  float diskGlass(vec3 ro, vec3 rd, mat3 turn, float px, out vec3 normal) {
    normal = vec3(0.0, 0.0, 1.0);
    float w = uHexTube;
    float t0 = 0.0, t1 = max(0.0, -2.0 * dot(ro, rd));
    if (abs(rd.z) > 1e-5) {
      float ta = (-w - ro.z) / rd.z, tb = (w - ro.z) / rd.z;
      t0 = max(t0, min(ta, tb));
      t1 = min(t1, max(ta, tb));
    } else if (abs(ro.z) > w) return 0.0;
    if (t0 >= t1) return 0.0;
    float t = t0, least = 1e9;
    vec3 nearest = ro + rd * t0;
    for (int s = 0; s < 48; s++) {
      vec3 p = ro + rd * t;
      float d = coinField(p);
      if (d < least) {
        least = d;
        nearest = p;
      }
      if (d < 1e-4) break;
      t += max(d, 5e-4);
      if (t > t1) break;
    }
    vec2 e = vec2(0.0008, 0.0);
    vec3 g = vec3(
      coinField(nearest + e.xyy) - coinField(nearest - e.xyy),
      coinField(nearest + e.yxy) - coinField(nearest - e.yxy),
      coinField(nearest + e.yyx) - coinField(nearest - e.yyx));
    // Where the surface gives no clear facing, take the face's.
    normal = turn * (dot(g, g) > 1e-14 ? normalize(g) : vec3(0.0, 0.0, sign(ro.z + 1e-6)));
    return 1.0 - smoothstep(0.0, 1.2 * px, least);
  }
  /** The reticle in 3D, for glass: its end dashes as tubes, the dots coming out of them as beads, the pole dashes as tubes and the small pole circles as donuts. How far a point (the reticle's frame, radii) is from the nearest. */
  float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
    vec3 pa = p - a, ba = b - a;
    return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)) - r;
  }
  float reticleField(vec3 p) {
    float R = uFilR, w = uFilWire;
    float d = 1e9;
    float phase = uDotPhase >= 0.0 ? uDotPhase : fract(uTime / max(0.2, uDotCycle));
    float out_ = 1.0 - pow(1.0 - clamp(phase / 0.35, 0.0, 1.0), 3.0);
    float gone = smoothstep(0.7, 0.85, phase);
    for (int k = 0; k < 4; k++) {
      vec3 dir = k == 0 ? vec3(1.0, 0.0, 0.0) : k == 1 ? vec3(-1.0, 0.0, 0.0) : k == 2 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, -1.0, 0.0);
      float inward = k == 0 ? uDashIn.x : k == 1 ? uDashIn.y : k == 2 ? uDashIn.z : uDashIn.w;
      d = min(d, sdCapsule(p, dir * (uCrossFrom - inward) * R, dir * (uCrossTo - inward) * R, w));
      // Driven by the landing, only the dashes that moved give out dots.
      if (uDotsOn > 0.5 && (uDotPhase < 0.0 || inward > 0.001)) {
        for (int j = 0; j < 2; j++) {
          float at = (uCrossFrom - inward) * R - uDotTravel * R * float(j + 1) * out_;
          if (at > 0.0) d = min(d, length(p - dir * at) - w * (1.0 - gone));
        }
      }
    }
    if (uArcsOn > 0.5 && uArcTo > uArcFrom + 1e-3) {
      // Along the circle through the dashes' inner ends, from one to the next; the second, the same turned half way round.
      float rA = uCrossFrom * R;
      for (int j = 0; j < 2; j++) {
        float off = float(j) * 3.14159265;
        float rel = mod(atan(p.y, p.x) - off - uArcFrom + 3.14159265, 6.2831853) - 3.14159265;
        float c = clamp(rel, 0.0, uArcTo - uArcFrom) + uArcFrom + off;
        d = min(d, length(p - vec3(cos(c), sin(c), 0.0) * rA) - 0.8 * w);
      }
    }
    if (uFilPoles > 0.5) {
      for (int j = 0; j < 2; j++) {
        float s = j == 0 ? 1.0 : -1.0;
        d = min(d, sdCapsule(p, vec3(0.0, 0.0, s * 0.77), vec3(0.0, 0.0, s * 0.9), w));
        vec3 q = p - vec3(0.0, 0.0, s * 0.72);
        d = min(d, length(vec2(length(q.xy) - 0.035, q.z)) - 0.75 * w);
      }
    }
    return d;
  }
  /** The reticle's glass tubes, beads and donuts, met along a ray into the ball: how much of the pixel they cover, and the surface's facing where met, turned as the ball is. */
  float reticleTubes(vec3 n, vec3 into, mat3 turn, float px, out vec3 normal, out vec3 view) {
    view = normalize(mix(vec3(0.0, 0.0, -1.0), into, uFilBend));
    normal = vec3(0.0, 0.0, 1.0);
    vec3 ro = transpose(turn) * n, rd = transpose(turn) * view;
    float t = 0.0, far = max(0.0, -2.0 * dot(ro, rd)), least = 1e9;
    vec3 nearest = ro;
    for (int s = 0; s < 56; s++) {
      vec3 p = ro + rd * t;
      float d = reticleField(p);
      if (d < least) {
        least = d;
        nearest = p;
      }
      if (d < 1e-4) break;
      t += max(d, 6e-4);
      if (t > far) break;
    }
    if (least > 2.0 * px) return 0.0;
    vec2 e = vec2(0.0006, 0.0);
    vec3 g = vec3(
      reticleField(nearest + e.xyy) - reticleField(nearest - e.xyy),
      reticleField(nearest + e.yxy) - reticleField(nearest - e.yxy),
      reticleField(nearest + e.yyx) - reticleField(nearest - e.yyx));
    normal = turn * (dot(g, g) > 1e-14 ? normalize(g) : vec3(0.0, 0.0, 1.0));
    return 1.0 - smoothstep(0.0, 1.2 * px, least);
  }
  /** The seven glass rings, met along a ray into the ball (marched through the thin slab they lie in): how much of the pixel they cover, the surface's normal where met (turned as the ball is), and the way the ray was going. */
  float hexGlass(vec3 n, vec3 into, mat3 turn, float px, out vec3 normal, out vec3 view) {
    view = normalize(mix(vec3(0.0, 0.0, -1.0), into, uFilBend));
    normal = vec3(0.0, 0.0, 1.0);
    vec3 ro = transpose(turn) * n, rd = transpose(turn) * view;
    if (uHexShape > 0.5) return diskGlass(ro, rd, turn, px, normal);
    float w = uHexTube;
    float t0 = 0.0, t1 = max(0.0, -2.0 * dot(ro, rd));
    if (abs(rd.z) > 1e-5) {
      float ta = (-w - ro.z) / rd.z, tb = (w - ro.z) / rd.z;
      t0 = max(t0, min(ta, tb));
      t1 = min(t1, max(ta, tb));
    } else if (abs(ro.z) > w) return 0.0;
    if (t0 >= t1) return 0.0;
    float t = t0, least = 1e9;
    vec3 onLine, nearest = ro + rd * t0, nearestLine = vec3(0.0);
    for (int s = 0; s < 40; s++) {
      vec3 p = ro + rd * t;
      float d = ringField(p, onLine);
      if (d < least) {
        least = d;
        nearest = p;
        nearestLine = onLine;
      }
      if (d < 1e-4) break;
      t += max(d, 1e-3);
      if (t > t1) break;
    }
    normal = turn * normalize(nearest - nearestLine);
    // Met, or passing within a pixel of it: soft at its outline.
    return 1.0 - smoothstep(0.0, 1.2 * px, least);
  }
  /** How far the flat part of the Dec 1 reticle is, in radii, in its own plane: the ring and its hash marks, cut into two opposite arcs, and the cross with a group of dashes across each end. */
  float filamentFlat(vec2 q) {
    if (uFilStyle > 0.5 && uFilStyle < 1.5) return hexCircles(q);
    float tau = 6.2831853, R = uFilR;
    float d = 1e9;
    float ang = atan(q.y, q.x);
    if (uFilRing > 0.5 && (uArcLen >= 3.1410 || mod(ang - uArcStart, 3.14159265) <= uArcLen)) {
      d = abs(length(q) - R);
      float n = floor(uFilTicks + 0.5);
      if (n >= 1.0) {
        float i = mod(floor(ang / tau * n + 0.5), n);
        // Longer every third, longest every sixth.
        float scale = mod(i, 6.0) < 0.5 ? 2.2 : mod(i, 3.0) < 0.5 ? 1.5 : 1.0;
        vec2 dir = vec2(cos(i / n * tau), sin(i / n * tau));
        d = min(d, segment(q, dir * R, dir * R * (1.0 + uFilTickLen * scale * uDashScale)));
      }
    }
    vec2 m = abs(q);
    if (uCrossStyle > 0.5) {
      // End dashes: no cross through the middle and no dash groups, only a dash at each end of the two axes, out by the ring.
      d = min(d, min(segment(m, vec2(uCrossFrom * R, 0.0), vec2(uCrossTo * R, 0.0)), segment(m, vec2(0.0, uCrossFrom * R), vec2(0.0, uCrossTo * R))));
      if (uDotsOn > 0.5) {
        // Two dots the width of the dashes, evenly spaced on from each dash's inner end like a dotted line: they slide out together, the gaps opening evenly, hold, then shrink away, and come again.
        float phase = fract(uTime / max(0.2, uDotCycle));
        float out_ = 1.0 - pow(1.0 - clamp(phase / 0.35, 0.0, 1.0), 3.0);
        float gone = smoothstep(0.7, 0.85, phase);
        float sp = uDotTravel * R;
        for (int j = 0; j < 2; j++) {
          float at = uCrossFrom * R - sp * float(j + 1) * out_;
          if (at <= 0.0) continue;
          // A point, drawn at the dashes' width; shrinking away past nothing.
          d = min(d, max(0.0, min(length(m - vec2(at, 0.0)), length(m - vec2(0.0, at))) + gone * 1.2 * uFilWire));
        }
      }
      return d;
    }
    float reach = 0.45 * R, dh = 0.035 * R;
    d = min(d, min(segment(m, vec2(0.0), vec2(reach, 0.0)), segment(m, vec2(0.0), vec2(0.0, reach))));
    float dashes = 1e9;
    for (int k = 0; k < 4; k++) {
      float at = reach - float(k) * 0.035 * R;
      dashes = min(dashes, min(segment(m, vec2(at, 0.0), vec2(at, dh)), segment(m, vec2(0.0, at), vec2(dh, at))));
    }
    // Their dashes a little finer than the lines.
    return min(d, dashes + 0.2 * uFilWire);
  }
  /** The least distance between a ray, from o along d as far as t1, and the segment a to b. */
  float raySegment(vec3 o, vec3 d, float t1, vec3 a, vec3 b) {
    vec3 e = b - a, w = o - a;
    float dd = dot(d, d), de = dot(d, e), ee = dot(e, e), dw = dot(d, w), ew = dot(e, w);
    float den = dd * ee - de * de;
    float t = den > 1e-6 ? clamp((de * ew - ee * dw) / den, 0.0, t1) : 0.0;
    float s = clamp((de * t + ew) / ee, 0.0, 1.0);
    t = clamp((de * s - dw) / dd, 0.0, t1);
    return length(o + d * t - a - e * s);
  }
  /** How much of a pixel the reticle covers, seen along a ray into the glass from n, turned as the ball is. px: a pixel, in radii. */
  /** How much of the pixel the reticle covers, and how near the middle of a line it is (for glass rods: bright down the middle, darker at the edges). */
  vec2 filament(vec3 n, vec3 into, mat3 turn, float px) {
    vec3 ro = transpose(turn) * n, rd = transpose(turn) * normalize(mix(vec3(0.0, 0.0, -1.0), into, uFilBend));
    float far = max(0.0, -2.0 * dot(ro, rd));
    float wire = max(uFilWire, 0.5 * px);
    float cover = 0.0, core = 0.0;
    if (uFilStyle > 1.5) {
      // Axes: nothing but a dash at each end of the x, y and z axes, along the axis, out toward the glass.
      for (int k = 0; k < 6; k++) {
        vec3 axis = k < 2 ? vec3(1.0, 0.0, 0.0) : k < 4 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
        axis *= (k == 0 || k == 2 || k == 4) ? 1.0 : -1.0;
        float d = raySegment(ro, rd, far, axis * uAxisFrom, axis * uAxisTo);
        cover = max(cover, 1.0 - smoothstep(wire - 0.6 * px, wire + 0.6 * px, d));
        core = max(core, 1.0 - clamp(d / wire, 0.0, 1.0));
      }
      return vec2(cover, core);
    }
    if (abs(rd.z) > 1e-4) {
      // Seen at a slant, a pixel takes in more of the plane.
      float slant = 1.0 / max(0.2, abs(rd.z));
      float aa = 0.6 * px * slant, half_ = wire * sqrt(slant);
      float t = -ro.z / rd.z;
      if (t > 0.0 && t < far) {
        float d = filamentFlat((ro + rd * t).xy);
        cover = 1.0 - smoothstep(half_ - aa, half_ + aa, d);
        core = 1.0 - clamp(d / half_, 0.0, 1.0);
      }
      if (uFilPoles > 0.5) {
        // A small flat circle at the inner end of each pole dash.
        for (int j = 0; j < 2; j++) {
          float z = j == 0 ? 0.72 : -0.72;
          float tc = (z - ro.z) / rd.z;
          if (tc > 0.0 && tc < far) {
            float d = abs(length((ro + rd * tc).xy) - 0.035);
            cover = max(cover, 1.0 - smoothstep(0.8 * half_ - aa, 0.8 * half_ + aa, d));
            core = max(core, 1.0 - clamp(d / (0.8 * half_), 0.0, 1.0));
          }
        }
      }
    }
    if (uFilPoles > 0.5) {
      // The dashes at the poles, square to the plane, from just past each circle.
      for (int j = 0; j < 2; j++) {
        float s = j == 0 ? 1.0 : -1.0;
        float d = raySegment(ro, rd, far, vec3(0.0, 0.0, s * 0.77), vec3(0.0, 0.0, s * 0.9));
        cover = max(cover, 1.0 - smoothstep(wire - 0.6 * px, wire + 0.6 * px, d));
        core = max(core, 1.0 - clamp(d / wire, 0.0, 1.0));
      }
    }
    return vec2(cover, core);
  }

  /** The backdrop's stripes at a place, in pixels from the middle of the page: 1 in the light, 0 in the dark. */
  float stripes(vec2 at) {
    at += vec2(uWorldX, uWorldY);
    float a = radians(uEnvAngle);
    float u = dot(at, vec2(cos(a), sin(a))) / max(1.0, uEnvPeriod * uUnit) + uTime * uEnvDrift;
    return pow(0.5 + 0.5 * cos(6.2831853 * u), uEnvSharp);
  }
  /** Light seen into a ball of glass at n: in through the front, out through the back. Where it leaves (in radii) and which way it goes on. */
  vec3 throughBall(vec3 n, float ior, out vec3 back) {
    vec3 d1 = refract(vec3(0.0, 0.0, -1.0), n, 1.0 / ior);
    back = n + d1 * (-2.0 * dot(n, d1));
    vec3 d2 = refract(d1, -back, ior);
    // Turned back at the far side, it goes on as reflected.
    if (dot(d2, d2) < 0.5) d2 = reflect(d1, -back);
    return d2;
  }
  /** The gradient all around, looking this way (y down, z toward the reader), turned by the backdrop's angle: white above, blue below, and a bright band where they meet. */
  vec3 gradientEnv(vec3 d) {
    d = normalize(d);
    float a = radians(uEnvAngle);
    float up = -(sin(a) * d.x + cos(a) * d.y);
    vec3 c = mix(uGradBottom, uGradTop, smoothstep(-uGradSoft, uGradSoft, up - uGradBandAt));
    float bx = (up - uGradBandAt) / max(0.005, uGradBandWidth);
    float band = exp(-bx * bx);
    return mix(c, uGradBand, band * uGradBandGlow);
  }
  /** Value noise in 3D, and a few octaves of it: for the faint texture in the glass. */
  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise3(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float smoothLumps(vec3 x) {
    return 0.7 * noise3(x) + 0.3 * noise3(x * 1.9 + 3.1);
  }
  float fbm3(vec3 x) {
    return 0.5 * noise3(x) + 0.28 * noise3(x * 2.03 + 3.1) + 0.14 * noise3(x * 4.11 + 7.7) + 0.08 * noise3(x * 8.3 + 1.3);
  }

  /** The prism backdrop, lying still under the orbs, at a place in pixels from the middle of the page: so each orb shows what is under it, and changes as it rolls on. Pale blue to white down the page, broad patches of blue glow, and a few fine bright lines far apart, waving gently. */
  vec3 prismPlane(vec2 at) {
    at += vec2(uWorldX, uWorldY);
    float u = uUnit, a = radians(uEnvAngle);
    vec2 p = vec2(cos(a) * at.x - sin(a) * at.y, sin(a) * at.x + cos(a) * at.y);
    // No lighter or darker from top to bottom of the page: the blue comes and goes in broad, gentle waves everywhere alike.
    float wave = 0.5 + 0.5 * sin(p.x / (510.0 * u) + 1.3 * sin(p.y / (370.0 * u))) * cos(p.y / (450.0 * u) - 0.6);
    vec3 c = mix(uPrismHigh, uPrismLow, 0.2 + 0.4 * wave);
    float patch_ = (0.5 + 0.5 * sin(p.x / (330.0 * u) + 1.7 * sin(p.y / (410.0 * u)))) * (0.5 + 0.5 * sin(p.y / (270.0 * u) - 0.8 + 0.9 * sin(p.x / (520.0 * u))));
    c = mix(c, uPrismGlow, uPrismGlowAmount * patch_);
    float k = (p.y + 60.0 * u * sin(p.x / (230.0 * u)) + 25.0 * u * sin(p.x / (97.0 * u) + 1.3)) / max(20.0, uPrismSpacing * u) + uTime * uEnvDrift;
    return c + uPrismStreaks * pow(0.5 + 0.5 * cos(6.2831853 * k), uPrismSharp);
  }

  /** The gradient lying still under the orbs, at a place in pixels from the middle of the page: blue and white in long gentle waves, each turn from one to the other marked by the bright band. So each orb shows what is under it, and changes as it rolls on. */
  /** The slide of the gradient for the orb being drawn (none for the page). */
  vec2 gBand = vec2(0.0);
  vec3 gradientPlane(vec2 at) {
    at += vec2(uWorldX, uWorldY) + gBand;
    float u = uUnit, a = radians(uEnvAngle), L = max(40.0, uGradScale * u);
    vec2 p = vec2(cos(a) * at.x - sin(a) * at.y, sin(a) * at.x + cos(a) * at.y);
    // The whole gradient slid across itself, a share of one repeat (Orb gradient › gradientPhase).
    p.y += uGradPhase * L;
    float k = p.y / L + 0.3 * sin(p.x / (1.9 * L)) + uTime * uEnvDrift;
    if (uGradProfile > 2.5) {
      // Strip, after the lit glass on black: a white strip across a black ground, the white turning soft blue at its edges, the blue
      // falling to navy and then black (reaching further below than above), and a thin blue sliver along each edge of the white.
      // Its middle where a stripe starts, as the Horizon's horizon is, so the band can be slid to cross an orb at rest.
      float d = (fract(p.y / L + uTime * uEnvDrift + 0.5) - 0.5) * L; // from the strip's middle, in pixels (> 0, below)
      float core = max(0.5, uStripCore * L);
      float reach = max(1.0, uStripReach * L) * (d > 0.0 ? uStripLower : 1.0);
      float out_ = abs(d) - core; // past the white's edge (> 0)
      vec3 c = mix(uStripBlue, uStripNavy, smoothstep(0.0, 0.55 * reach, out_));
      c = mix(c, uStripDark, smoothstep(0.3 * reach, reach, out_));
      float soft = max(0.5, uStripSoft * core);
      c = mix(uGradTop, c, smoothstep(-soft, soft, out_));
      float sx = (out_ - uStripSliverAt * core) / max(0.5, uStripSliverWidth * L);
      return mix(c, uStripSliverColor, exp(-sx * sx) * uStripSliver);
    }
    if (uGradProfile > 1.5) {
      // Horizon, smooth throughout: straight, level stripes stacked one above the next. Each is a stretch of ground (a share of the stripe) and the rest sky. From each horizon the ground falls, saturated blue to pale, and the sky rises, white to soft blue-grey; where one stripe's ground meets the next one's sky both have reached the same color, so there is no seam. The horizon is soft: sky blends into ground across it, under a glow with a bright core and a wide halo, its width set against the ground, so a longer sky leaves the ground and the glow as they were.
      float t = fract(p.y / L + uTime * uEnvDrift) * L;
      float G = uHorizonSplit * L, S = L - G;
      float d = t < 0.5 * L ? t : t - L; // past the horizon into the ground (> 0), or up into the sky (< 0), in pixels
      vec3 between = mix(uHorizonGroundFar, uHorizonSkyFar, 0.5);
      float dg = max(d, 0.0), ds = max(-d, 0.0);
      if (d > 0.0 && t > G) ds = L - t; // past the ground: the next stripe's sky
      vec3 ground = mix(uGradBottom, uHorizonGroundFar, smoothstep(0.0, 0.8 * G, dg));
      ground = mix(ground, between, smoothstep(0.48 * G, G, dg));
      // The sky holds white for a share of its stretch, then turns to blue-grey over the rest: the higher the hold, the sharper the turn.
      float hold = uHorizonHold * S;
      vec3 sky = mix(uGradTop, uHorizonSkyFar, smoothstep(hold, 0.92 * S, ds));
      sky = mix(sky, between, smoothstep(max(hold, 0.72 * S), S, ds));
      float w = max(0.5, uGradBandWidth * G);
      vec3 c = t > G && d > 0.0 ? sky : mix(sky, ground, smoothstep(-2.5 * w, 2.5 * w, d));
      float g1 = d / w, g2 = d / (4.0 * w);
      float glow = exp(-g1 * g1) + 0.35 * exp(-g2 * g2);
      return mix(c, uGradBand, min(1.0, glow) * uGradBandGlow);
    }
    if (uGradProfile > 0.5) {
      // Bands: mostly white, and once a wave a bright line with blue just past it, fading back to white. About an orb apart, so every orb has one crossing it, somewhere new as it rolls.
      float ph = fract(k);
      float blue = max(exp(-ph / max(0.02, uGradShoulder)), 0.5 * exp(-(1.0 - ph) / 0.05));
      vec3 c = mix(uGradTop, uGradBottom, blue * uGradBlue);
      float lx = min(ph, 1.0 - ph) / max(0.003, uGradBandWidth * 0.5);
      float line = exp(-lx * lx);
      return mix(c, uGradBand, line * uGradBandGlow);
    }
    float up = cos(6.2831853 * k);
    vec3 c = mix(uGradBottom, uGradTop, smoothstep(-uGradSoft, uGradSoft, up - uGradBandAt));
    float bx = (up - uGradBandAt) / max(0.005, uGradBandWidth);
    float band = exp(-bx * bx);
    return mix(c, uGradBand, band * uGradBandGlow);
  }

  /** The backdrop through a ball of glass at n, for one color's bend. */
  float backdropThrough(vec3 n, vec2 centre, float radius, float ior, int channel) {
    vec3 back;
    vec3 d = throughBall(n, ior, back);
    if (uEnvKind > 2.5) return prismPlane(centre + (back.xy + d.xy / max(0.08, -d.z) * uEnvDepth) * radius)[channel];
    if (uEnvKind > 1.5) return gradientPlane(centre + (back.xy + d.xy / max(0.08, -d.z) * uEnvDepth) * radius)[channel];
    float lit = stripes(centre + (back.xy + d.xy / max(0.08, -d.z) * uEnvDepth) * radius);
    return mix(uEnvDark[channel], uEnvLight[channel], lit);
  }

  /** The Healthier mark, in shares of its half-width, y down: a bar with a stub, and a plus. Less than nothing inside. */
  float sdBox(vec2 p, vec2 b) {
    vec2 d = abs(p) - b;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
  }
  float hMark(vec2 p) {
    float d = sdBox(p - vec2(-0.827, 0.0), vec2(0.173, 0.577));
    d = min(d, sdBox(p - vec2(-0.442, 0.01), vec2(0.212, 0.165)));
    d = min(d, sdBox(p - vec2(0.423, 0.0), vec2(0.577, 0.192)));
    d = min(d, sdBox(p - vec2(0.423, 0.0), vec2(0.192, 0.577)));
    return d - 0.03;
  }
  /** Clockwise from the top, as on a dial. */
  vec2 dialDir(float deg) {
    float a = radians(deg);
    return vec2(sin(a), -cos(a));
  }
  float dialLine(float d, float half_, float aa) { return 1.0 - smoothstep(half_ - aa, half_ + aa, d); }
  float dialFill(float d, float aa) { return 1.0 - smoothstep(-aa, aa, d); }
  /** The Figma dial at a place in its plane (radii), drawn in its own pixels: its outer hairline at 380 maps onto the filament's ring. How much is in the line color, the accent, and the dark ink of the check. */
  vec3 dialLayers(vec2 q, float pxr) {
    float S = uFilR / 380.0;
    vec2 f = q / S;
    float aa = 0.7 * pxr / S, thin = 0.5 * pxr / S;
    float base = 0.0, acc = 0.0, ink = 0.0;
    // The logo, before the dial and after it.
    if (uDialLogoA > 0.001) {
      float k = 87.5 * uDialLogoS;
      base = max(base, dialFill(hMark(f / k) * k, aa) * uDialLogoA);
    }
    float A = uDialAlpha;
    if (A > 0.001) {
      vec2 g = f / uDialScale;
      float r = length(g);
      float w = uDialWeight;
      // The outer hairline, the bezel and the knob's ring.
      base = max(base, dialLine(abs(r - 380.0), max(0.75 * w, thin), aa) * 0.6 * A);
      base = max(base, dialLine(abs(r - 300.0), max(0.75 * w, thin), aa) * 0.22 * A);
      base = max(base, dialLine(abs(r - 196.0), max(0.75 * w, thin), aa) * 0.3 * A);
      // 120 ticks, every fifth long and brighter.
      float ang = degrees(atan(g.x, -g.y));
      float i = floor(ang / 3.0 + 0.5);
      bool longTick = mod(i + 120.0, 5.0) < 0.5;
      vec2 td = dialDir(i * 3.0);
      float dT = segment(g, td * (longTick ? 356.0 : 364.0), td * 376.0);
      base = max(base, dialLine(dT, max(1.5 * w, thin), aa) * (longTick ? 0.75 : 0.45) * A);
      // The read head: six lens ticks either side, fading out, and the accent indicator.
      for (int k = 0; k < 6; k++) {
        float off = k == 0 ? -9.0 : k == 1 ? -6.0 : k == 2 ? -3.0 : k == 3 ? 3.0 : k == 4 ? 6.0 : 9.0;
        float len = (k == 2 || k == 3) ? 40.0 : (k == 1 || k == 4) ? 30.0 : 22.0;
        float al = (k == 2 || k == 3) ? 0.8 : (k == 1 || k == 4) ? 0.55 : 0.35;
        vec2 hd = dialDir(uDialHead + off);
        base = max(base, dialLine(segment(g, hd * 350.0, hd * (350.0 + len)), max(2.0 * w, thin), aa) * al * A);
      }
      vec2 hd = dialDir(uDialHead);
      acc = max(acc, dialLine(segment(g, hd * 348.0, hd * 400.0), max(2.5 * w, thin), aa) * A);
      // The radius, out to what it has pinpointed.
      if (uDialRadiusA > 0.001) {
        vec2 rd = dialDir(uDialRadiusAng);
        base = max(base, dialLine(segment(g, rd * 196.0, rd * 380.0), max(1.0 * w, thin), aa) * 0.7 * uDialRadiusA * A);
      }
      // Three trails on the ring.
      for (int j = 0; j < 3; j++) {
        float a = j == 0 ? 60.0 : j == 1 ? 150.0 : 250.0;
        float op = j == 0 ? uDialTrailA.x : j == 1 ? uDialTrailA.y : uDialTrailA.z;
        float sc = j == 0 ? uDialTrailS.x : j == 1 ? uDialTrailS.y : uDialTrailS.z;
        if (op > 0.001) base = max(base, dialFill(length(g - dialDir(a) * 404.0) - 7.0 * sc, aa) * op * A);
      }
      // The result: an accent disc with a dark check, popping out at the match.
      if (uDialCheckA > 0.001) {
        vec2 c = dialDir(60.0) * 470.0;
        acc = max(acc, dialFill(length(g - c) - 38.0 * uDialCheckS, aa) * uDialCheckA * A);
        if (uDialMarkA > 0.001) {
          float ca = cos(radians(uDialMarkRot)), sa = sin(radians(uDialMarkRot));
          mat2 turnM = mat2(ca, sa, -sa, ca);
          float sk = uDialMarkS * uDialCheckS;
          vec2 p1 = c + turnM * vec2(-10.0, 0.5) * sk, p2 = c + turnM * vec2(-3.0, 7.5) * sk, p3 = c + turnM * vec2(11.0, -7.5) * sk;
          ink = max(ink, dialLine(min(segment(g, p1, p2), segment(g, p2, p3)), max(2.6 * sk, thin), aa) * uDialMarkA * uDialCheckA * A);
        }
      }
      // The emblem in the knob, as the dial comes in.
      if (uDialEmblem > 0.001) base = max(base, dialFill(hMark(g / 31.5) * 31.5, aa) * uDialEmblem * A);
    }
    return vec3(base, acc, ink);
  }
  /** The dial seen along a ray into the glass from n, in its plane turned as the ball is. */
  vec3 dialSeen(vec3 n, vec3 into, mat3 turn, float pxr) {
    vec3 ro = transpose(turn) * n, rd = transpose(turn) * normalize(mix(vec3(0.0, 0.0, -1.0), into, uFilBend));
    if (abs(rd.z) < 1e-4) return vec3(0.0);
    float t = -ro.z / rd.z;
    if (t <= 0.0 || t > max(0.0, -2.0 * dot(ro, rd))) return vec3(0.0);
    return dialLayers((ro + rd * t).xy, pxr / max(0.2, abs(rd.z)));
  }

  /** One dot of a ring: how much of the pixel it covers along the ray, the far side fainter. */
  float ringDot(vec3 ro, vec3 rd, float far, vec3 c, mat3 turn, float rDot, float aa, float pulse, float dir) {
    // A thinking trace: as the wave passes it, the dot swells and leans in a little.
    vec3 seen = turn * c;
    float swell = 0.0;
    if (pulse > 0.0 && pulse < 1.0) {
      float off = abs(atan(sin(atan(seen.y, seen.x) - dir), cos(atan(seen.y, seen.x) - dir)));
      // Two crests, from either side, running in to where the line comes out.
      float crest = radians(80.0) * (1.0 - pulse);
      swell = exp(-pow((off - crest) / radians(11.0), 2.0)) * sin(3.14159 * sqrt(pulse)) * step(off, radians(95.0));
    }
    c *= 1.0 - 0.07 * swell;
    rDot *= 1.0 + 1.3 * swell;
    float t = dot(c - ro, rd);
    if (t < 0.0 || t > far) return 0.0;
    float d = length(ro + rd * t - c);
    if (d > rDot + aa) return 0.0;
    // Toward the reader full, away from them fainter.
    return (1.0 - smoothstep(rDot - aa, rDot + aa, d)) * mix(0.35, 1.0, smoothstep(-0.4, 0.4, seen.z));
  }
  /** Rings of dots, held in the glass near its edge: three rings, one over the other at rest, that fan apart (two tilting away, on different axes) as the ball rolls.
      Every dot lies on a sphere of the rings' radius, so only the dots nearest where the ray crosses that sphere can be in its way: a handful, not all of them. */
  float dotRings(vec3 n, vec3 into, mat3 turn, float px, float spread, float pulse, float dir) {
    vec3 ro = transpose(turn) * n, rd = normalize(transpose(turn) * normalize(mix(vec3(0.0, 0.0, -1.0), into, uFilBend)));
    float far = max(0.0, -2.0 * dot(ro, rd));
    float rDot = max(uRingDot, 0.6 * px);
    float aa = 0.7 * px;
    float R = uRingRadius;
    float a = radians(uRingTilt) * spread;
    float ca = cos(a), sa = sin(a);
    float count = floor(uRingDots + 0.5);
    float step_ = 6.2831853 / count;
    // Where the ray crosses the rings' sphere (in and out), or where it comes nearest it.
    float b = dot(ro, rd), h = b * b - (dot(ro, ro) - R * R);
    float sq = sqrt(max(h, 0.0));
    vec3 hits[2];
    hits[0] = ro + rd * (-b - sq);
    hits[1] = ro + rd * (-b + sq);
    float cover = 0.0;
    for (int k = 0; k < 3; k++) {
      // Each ring's plane: the second tilts about x, the third about y.
      vec3 u = k == 2 ? vec3(ca, 0.0, -sa) : vec3(1.0, 0.0, 0.0);
      vec3 v = k == 1 ? vec3(0.0, ca, sa) : vec3(0.0, 1.0, 0.0);
      for (int e = 0; e < 2; e++) {
        if (e == 1 && h <= 0.0) break;
        vec3 q = hits[e];
        float near_i = floor(atan(dot(q, v), dot(q, u)) / step_ + 0.5);
        for (int j = -1; j <= 1; j++) {
          float th = (near_i + float(j)) * step_;
          cover = max(cover, ringDot(ro, rd, far, (cos(th) * u + sin(th) * v) * R, turn, rDot, aa, pulse, dir));
        }
      }
    }
    return cover;
  }

  /** The circle ring: six filled circles on one ring in the glass near its edge, turned with the ball as it rolls (as the rings of dots are): how much each pixel is a circle (x), and how far that circle is lit (y). */
  vec2 circleDots(vec3 n, vec3 into, mat3 turn, float px, int self) {
    vec3 ro = transpose(turn) * n, rd = normalize(transpose(turn) * normalize(mix(vec3(0.0, 0.0, -1.0), into, uFilBend)));
    float far = max(0.0, -2.0 * dot(ro, rd));
    float rDot = max(uCircleSize, 0.6 * px);
    float aa = 0.7 * px;
    float R = uCircleRing;
    float count = floor(uCircles + 0.5);
    float step_ = 6.2831853 / count;
    float b = dot(ro, rd), h = b * b - (dot(ro, ro) - R * R);
    float sq = sqrt(max(h, 0.0));
    vec3 hits[2];
    hits[0] = ro + rd * (-b - sq);
    hits[1] = ro + rd * (-b + sq);
    float cover = 0.0;
    float lit = 0.0;
    for (int e = 0; e < 2; e++) {
      if (e == 1 && h <= 0.0) break;
      vec3 q = hits[e];
      float near_i = floor(atan(q.y, q.x) / step_ + 0.5);
      for (int j = -1; j <= 1; j++) {
        float k = near_i + float(j);
        float th = k * step_;
        float c = ringDot(ro, rd, far, vec3(cos(th), sin(th), 0.0) * R, turn, rDot, aa, 0.0, 0.0);
        if (c > cover) {
          cover = c;
          int index = int(mod(k + count * 4.0, count));
          lit = index < 6 ? uCircleLit[self * 6 + index] : 0.0;
        }
      }
    }
    return vec2(cover, lit);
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
    if (uPage.x <= 800.0 || uStacked > 0.5) shown = smoothstep(0.3, 0.62, at.y / uPage.y + 0.5);
    shown *= 1.0 - smoothstep(1.0 - uEdges, 1.0, abs(at.y) / (uPage.y * 0.5));
    shown = mix(1.0, shown, uVeil);
    // Off, no research anywhere: no ink, on the page or through the orbs.
    return vec2(1.0 - ink.g, max(0.0, ink.r - ink.g)) * mix(shown, 1.0, reveal) * uResearch;
  }
  /** How much of the field shows at a place on the page: none by the headline, fading in toward the right, and off at the top and bottom. */
  float fieldShown(vec2 at) {
    float shown = smoothstep(uFade.x, uFade.y, at.x / uPage.x + 0.5);
    if (uPage.x <= 800.0 || uStacked > 0.5) shown = smoothstep(0.3, 0.62, at.y / uPage.y + 0.5);
    shown *= 1.0 - smoothstep(1.0 - uEdges, 1.0, abs(at.y) / (uPage.y * 0.5));
    return mix(1.0, shown, uVeil);
  }
  /** How much of a grid line is at a place, for a pixel this wide. Fixed to the page: the research slides, the grid stays. */
  float gridLine(vec2 at, float px) {
    at += vec2(uWorldX, uWorldY);
    if (uGridOn < 0.5) return 0.0;
    float size = max(4.0, uGridSize * uUnit);
    vec2 g = abs(fract(at / size + 0.5) - 0.5) * size;
    float half_ = 0.5 * uGridWeight;
    return 1.0 - smoothstep(half_ - 0.5 * px, half_ + 0.5 * px, min(g.x, g.y));
  }
  /** The page itself: its paper and the grid, and the research only if it is not kept for the orbs. */
  vec3 ground(vec2 at, float px);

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
    // The paper, or the dusk gradient down the page.
    vec3 sheet = uPaper;
    if (uPaperGradient > 0.5) {
      // Down the page, turned by its angle (as the page's CSS gradient is): top, to the middle where it sits, to the bottom.
      float a = radians(uPaperAngle);
      float t = clamp(dot(at / uPage, vec2(-sin(a), cos(a))) + 0.5, 0.0, 1.0);
      // The three colours keep to above fadeAt (the middle where it sits within that); below it, into the paper.
      float s = t / max(uPaperFadeAt, 1e-3);
      sheet = s < uPaperMidAt ? mix(uPaperTop, uPaperMid, s / max(uPaperMidAt, 1e-3)) : mix(uPaperMid, uPaperBottom, clamp((s - uPaperMidAt) / max(1.0 - uPaperMidAt, 1e-3), 0.0, 1.0));
      sheet = mix(sheet, uPaperBelow, smoothstep(uPaperFadeAt, 1.0, t));
    }
    float back = -340.0 * uUnit;
    vec4 spilt = thrown(at, back);
    spilt.a = mix(spilt.a, sqrt(spilt.a), uDay);
    vec3 air = haze(at, back);
    // On the dusk (or blue) page, the research on the page itself in white, a light veil over the color; else in the page's ink.
    vec3 print_ = mix(uPaperGradient > 0.5 ? uPageInkColor : uCharts, uAccent, ink.y / max(ink.x, 1e-3));
    vec3 ground = sheet + air + spilt.rgb * uLampColor * 0.10;
    vec3 dark = mix(ground, print_ * min(vec3(1.35), vec3(0.92) + air * 3.0 + spilt.rgb * 0.45), ink.x * uOpacity);
    if (uDay <= 0.0) return dark;
    vec2 away = -normalize(uLamp.xy - uPhoneAt) * 46.0 * uUnit;
    spilt.a *= 1.0 - 0.34 * uShadow * exp(-max(0.0, phone(at - away) + 20.0 * uUnit) / (62.0 * uUnit));
    vec3 lit = daylight(sheet + air, spilt);
    return mix(dark, mix(lit, print_, ink.x * uOpacity), uDay);
  }
  vec3 backdropFlat(vec2 at);
  vec3 ground(vec2 at, float px) {
    // Kept for the orbs, the research may still show on the page, faint and a little blurred.
    vec2 ink = uHideField > 0.5
      ? (uPageInk > 0.0 ? charts(at, vec2(px * (1.0 + uPageBlur), 0.0), vec2(0.0, px * (1.0 + uPageBlur)), 0.0) * uPageInk : vec2(0.0))
      : charts(at, vec2(px, 0.0), vec2(0.0, px), 0.0);
    vec3 c = mix(paper(at, ink), uCharts, gridLine(at, px) * uGridOpacity * fieldShown(at));
    // A faint glow on the page around each orb, in the color of the backdrop under it, so it shifts as the orb rolls over it.
    if (uUnderGlow > 0.0) {
      for (int i = 0; i < uCount; i++) {
        vec4 o = uOrbs[i];
        vec2 v = at - o.xy;
        float far = length(v) / o.z;
        float g = exp(-pow(max(0.0, far - 0.9) / 0.45, 2.0)) * uUnderGlow;
        if (g < 0.001) continue;
        c = mix(c, backdropFlat(o.xy + v * 0.6), g);
      }
    }
    return c;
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

  /** What a glass ring reflects: the backdrop the orbs see, or the pale room. */
  vec3 ringEnv(vec3 r, vec2 at, float radius) {
    if (uEnvKind > 2.5) return prismPlane(at + r.xy / max(0.2, abs(r.z)) * uEnvDepth * radius);
    if (uEnvKind > 1.5) return gradientEnv(r);
    if (uEnvKind > 0.5) return mix(uEnvDark, uEnvLight, stripes(at + r.xy / max(0.2, abs(r.z)) * uEnvDepth * radius));
    return mix(uPaper, vec3(1.0), 0.6 + 0.4 * max(0.0, -r.y));
  }

  vec3 orb(vec2 p, float r, int self) {
    vec4 o = uOrbs[self];
    vec2 along = p / max(length(p), 1e-4), across = vec2(-along.y, along.x);
    vec3 n = vec3(along * r, sqrt(max(0.0, 1.0 - r * r)));
    // Every orb is lit alike, as one by the phone is: the lamp above, nothing in its way.
    vec3 l = normalize(uLamp - vec3(uPhoneAt, o.w));
    // The six circles in glass: where a tube is, it bends what is seen behind it.
    float tubeCover = 0.0;
    vec3 tubeNormal = vec3(0.0, 0.0, 1.0), tubeView = vec3(0.0, 0.0, -1.0);
    bool glassTubes = uFilOn > 0.5 && uFilStyle < 0.5 && uFilTubes > 0.5;
    bool glassRings = (uFilOn > 0.5 && uFilStyle > 0.5 && uFilStyle < 1.5 && uHexGlass > 0.5) || glassTubes;
    if (glassTubes) tubeCover = reticleTubes(n, refract(vec3(0.0, 0.0, -1.0), n, 1.0 / uIor), uSpin[self], 1.0 / (uRatio * o.z), tubeNormal, tubeView);
    else if (glassRings) tubeCover = hexGlass(n, refract(vec3(0.0, 0.0, -1.0), n, 1.0 / uIor), uSpin[self], 1.0 / (uRatio * o.z), tubeNormal, tubeView);
    // Its face toward the reader.
    if (dot(tubeNormal, tubeView) > 0.0) tubeNormal = -tubeNormal;
    // Disks bend light only through their flat faces: their rounded edge, turning sharply, would bend in light from far off and draw a stroke round them.
    float tubeFace = 1.0;
    if (glassRings && !glassTubes && uHexShape > 0.5) tubeFace = smoothstep(0.55, 0.95, abs((transpose(uSpin[self]) * tubeNormal).z));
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
    float glowAt = 0.0;
    vec3 color;
    for (int c = 0; c < 3; c++) {
      float d = pool(q * (1.0 + spread[c]), height);
      float light = 1.0 - smoothstep(-0.14 * edgeSoft, 0.02 * edgeSoft, d);
      float around = smoothstep(starts[c], starts[c] + rise[c] * edgeSoft, d);
      around = mix(1.0, around, min(1.0, uBand * e));
      // What the pool does not fill is still the glass.
      color[c] = mix(base[c] * mix(around, 1.0, light * (1.0 - uBand * 0.4)), min(1.0, lampLight[c] * 0.92), clamp(light * full, 0.0, 1.0));
      if (c == 1) glowAt = clamp(light * full, 0.0, 1.0);
    }

    float px = 1.0 / uRatio;
    float lum = dot(color, vec3(0.2126, 0.7152, 0.0722));
    vec3 ink = mix(uBody * (0.35 + irradiance) * 0.9, uInk, smoothstep(0.13, 0.27, lum));
    // What the field highlights, through the glass: the accent, a little deeper where the glass is light.
    vec3 marked = mix(uAccent * 0.8, uAccent * 0.72, smoothstep(0.13, 0.27, lum));
    float solid = mix(uSolid, 1.0, clamp(lum * 1.1 - 0.2, 0.0, 1.0));
    // Cast glass, not perfect glass (Glass › wobble): the surface rippled, slow lumps in it (stretched one way, as blown glass runs),
    // so light bends a little more here and less there, and what is behind breaks into odd streaks of light and dark.
    // Held in the glass (turned as it rolls), stronger toward the rim, where the surface is steep. Only the bending: the outline stays round.
    vec3 nw = n;
    vec2 wob = vec2(0.0);
    if (uWobble > 0.0) {
      vec3 q = transpose(uSpin[self]) * n;
      q = vec3(q.x, q.y * uWobbleStretch, q.z) * uWobbleScale;
      // Broad, smooth lumps only (two octaves): finer ones tear small type into squiggles, where blown glass flows.
      vec3 w = vec3(smoothLumps(q) - 0.5, smoothLumps(q + vec3(5.2, 1.3, 2.8)) - 0.5, smoothLumps(q + vec3(1.7, 9.2, 4.1)) - 0.5) * 1.5;
      w = uSpin[self] * w;
      nw = normalize(n + w * uWobble * 1.6 * mix(0.35, 1.0, r));
      wob = (nw.xy - n.xy) * o.z * 1.5;
    }
    // The research as the glass bends it (the middle color's way), kept to draw back over the gradient (Glass › inkOver).
    vec2 overInk = vec2(0.0);
    float overRead = 0.0;
    for (int i = 0; i < 3; i++) {
      // The colors split only toward the rim: the middle stays sharp to read.
      float ior = uIor + (float(i) - 1.0) * uDispersion * smoothstep(0.6, 0.95, r);
      float f = lands(r, ior), f2 = lands(r + 0.004, ior);
      float radial = min(abs(f2 - f) / 0.004, 14.0), round_ = min(abs(f) / max(r, 1e-3), 14.0);
      // Through a glass ring, a little more for blue than red, so its edges fringe.
      vec2 shift = vec2(0.0);
      if (tubeCover > 0.0) shift = (refract(tubeView, tubeNormal, 1.0 / (1.5 + (float(i) - 1.0) * 0.025)) - tubeView).xy * uHexBend * 4.0 * o.z * tubeCover * tubeFace;
      vec2 foot = o.xy + along * f * o.z + shift + wob * (1.0 + (float(i) - 1.0) * 0.08);
      vec2 there = charts(foot, along * radial * px, across * round_ * px, uReveal);
      // In front of the phone, the phone is what is seen through it.
      float d = phone(foot);
      float soft = max(0.7, radial * px);
      float on = o.w > 0.0 ? 1.0 - smoothstep(-soft, soft, d) : 0.0;
      there *= 1.0 - on;
      float edge = o.w > 0.0 ? 1.0 - smoothstep(0.0, 1.2 * uUnit + soft, abs(d)) : 0.0;
      vec3 behind = mix(uPaper, uPhone * 1.5, on) + haze(foot, 0.0) * 1.6;
            // A pale page comes through the glass in the color of the glass.
      behind = mix(behind, min(vec3(1.0), behind) * mix(uBody, vec3(1.0), 0.25), uDay);
      color[i] = mix(behind[i] * mix(1.0, 0.62, uDay) + color[i] * mix(0.45, 0.4, uDay), color[i], solid);
      color[i] *= mix(1.0, mix(0.8, 0.97, uDay), on * (1.0 - smoothstep(0.5, 0.9, lum)));
      // Squeezed past reading at the rim.
      float readable = 1.0 - smoothstep(0.9, 0.975, r);
      color[i] = mix(color[i], mix(ink[i], marked[i], there.y / max(there.x, 1e-3)), there.x * uInkAmount * readable);
      color[i] = mix(color[i], ink[i], edge * 0.5 * readable);
      // The grid, bent through the glass with the research.
      color[i] = mix(color[i], ink[i], gridLine(foot, soft) * uGridOpacity * 1.6 * (1.0 - on) * readable);
      if (uScreen > 0.5) {
        // Through the glass the page is all in one blue, as on a screen: the print in full, the paper faintly.
        float inked = clamp((there.x + edge * 0.5) * readable, 0.0, 1.0);
        // Black and white as it rolls; blue once it has stopped on something.
        vec3 hue = mix(uRollColor, uScreenColor, uBlue[self]);
        color[i] = mix(mix(uPaper[i], hue[i], uScreenTint), hue[i], inked);
        // And the light gathered in it, if wanted.
        color[i] = mix(color[i], min(1.0, lampLight[i] * 0.92), glowAt * uScreenGlow * 0.6);
      }
      if (uEnvKind > 0.5) {
        // The backdrop, bent through the ball: each color by a little more or less, so its edges fringe.
        // Each color spread over a range of bends, overlapping its neighbours, as real glass does: the fringes blend instead of standing as three hard copies.
        float seen_ = 0.0;
        for (int sp = 0; sp < 5; sp++) {
          // Toward the rim only, if wanted (Orb gradient › dispersionEdge): the middle kept sharp and true, the fringes where the glass is steep.
          float spread = ((float(i) - 1.0) + (float(sp) - 2.0) * 0.35) * mix(1.0, smoothstep(0.3, 0.95, r) * 1.6, uDispersionEdge);
          seen_ += backdropThrough(nw, o.xy + shift, o.z, uIor + spread * uEnvDispersion, i);
        }
        // Kept to the outside, if wanted: from uGradInner out, rising to full well before the rim; plain glass in the middle.
        float outer = uGradInner > 0.0 ? smoothstep(uGradInner, mix(uGradInner, 0.9, 0.65), r) : 1.0;
        color[i] = mix(color[i], seen_ / 5.0, uEnvRefract * readable * outer);
      }
      // The headline and the prompt, bent with the rest of the page (premultiplied: their own colors, over whatever the glass shows).
      if (uWordsOn > 0.5) {
        vec4 word = texture(uWords, (foot + uPage * 0.5) / uPage);
        color[i] = color[i] * (1.0 - word.a * readable) + word[i] * readable;
      }
      if (i == 1) {
        overInk = there;
        overRead = readable;
      }
      // Cleared (the leader, at rest): the middle reads as the field itself, ink on white, magnified; the glass and its colors kept to the rim.
      if (uClear[self] > 0.0) {
        vec3 crisp = mix(vec3(0.985), mix(uInk, uAccent * 0.85, there.y / max(there.x, 1e-3)), clamp(there.x * 1.15, 0.0, 1.0));
        crisp = mix(crisp, uInk, gridLine(foot, soft) * uGridOpacity * 1.2);
        color[i] = mix(color[i], crisp[i], uClear[self] * (1.0 - smoothstep(0.74, 0.92, r)));
      }
    }

    // The research drawn back over the gradient, so it still reads through the glass: dark where the glass is light, light where it is dark.
    if (uInkOver > 0.0) {
      float seenLum = dot(color, vec3(0.2126, 0.7152, 0.0722));
      vec3 over = mix(vec3(0.93, 0.95, 1.0), vec3(0.04, 0.05, 0.07), smoothstep(0.4, 0.6, seenLum));
      over = mix(over, uAccent, overInk.y / max(overInk.x, 1e-3));
      color = mix(color, over, clamp(overInk.x * 1.15, 0.0, 1.0) * uInkOver * overRead);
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
        vec3 shade = uCubeColor * (vec3(0.16 + 0.42 * up) * mix(vec3(1.0), uBody * 1.25, 0.35) + lampLight * 0.85 * lit);
        // On the screen, flat in its own color.
        if (uScreen > 0.5) shade = mix(uRollColor, uCubeColor, uBlue[self]) * (0.82 + 0.18 * up + 0.12 * lit);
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
      if (b > 0.0) room = mix(room, uBody * 0.8 * reaches(uOrbs[j].xyw), 1.0 - smoothstep(0.85, 1.05, miss));
    }
    float rimDark = (0.5 * smoothstep(0.86, 1.0, r) + 0.25 * smoothstep(0.97, 1.0, r)) * uRimShade;
    color *= 1.0 - rimDark * mix(1.0, 0.45, wrap) * mix(1.0, 0.6, uDay);
    color += room * fres * uReflect;
    // And the backdrop in its shine.
    if (uEnvKind > 2.5) color += prismPlane(at.xy + m.xy / max(0.2, m.z) * uEnvDepth * o.z) * fres * uEnvReflect;
    else if (uEnvKind > 1.5) color += gradientEnv(m) * fres * uEnvReflect;
    // A thin film's rainbow, strongest toward the rim, its bands turning with the light.
    if (uIridescence > 0.0) {
      float film = (1.0 - n.z) * 2.6 + dot(n.xy, l.xy) * 0.35;
      vec3 rainbow = 0.5 + 0.5 * cos(6.2831853 * (film + vec3(0.0, 0.33, 0.67)));
      // Shifts the hue without darkening: on average it leaves the glass as bright as it was.
      color = mix(color, color * (0.7 + 0.6 * rainbow), uIridescence * smoothstep(0.15, 0.85, r) * (1.0 - smoothstep(0.96, 1.0, r)));
    }
    // White at the edge, as the glass catches the light all round.
    if (uPrismRim > 0.0) color = mix(color, vec3(1.0), uPrismRim * smoothstep(0.72, 0.99, r));
    else if (uEnvKind > 0.5) color += uEnvLight * stripes(at.xy + m.xy / max(0.2, m.z) * uEnvDepth * o.z) * fres * uEnvReflect;

    // Gloss: a studio light in the polished outside, set against the ball (not the lamp), so it sits in the same place on it wherever it rolls.
    // Pyrex wall: the edge as a thin wall of glass seen edge-on, all inside the outline. From the edge in: a crisp bright line (the light run
    // along the wall), a thin dark line (the wall's inner face bending the dark in), and a faint wide white rising toward them; the lit side brighter.
    if (uWall > 0.0) {
      float ga = radians(uGlossAngle);
      vec2 toward = vec2(cos(ga), sin(ga));
      float lit = smoothstep(-0.7, 0.9, dot(normalize(n.xy + 1e-5), toward));
      float w = uWall;
      float lineAt = 1.0 - w * 0.32;
      // Never thinner than about a screen pixel, so it does not break up on a small orb.
      float line = exp(-pow((r - lineAt) / max(w * 0.3, 0.6 / uOrbs[self].z), 2.0));
      float darkAt = 1.0 - w * 1.05;
      float dark = exp(-pow((r - darkAt) / (w * 0.42), 2.0));
      float haze = smoothstep(0.45, darkAt - w * 0.4, r) * (1.0 - smoothstep(darkAt - w * 0.4, darkAt, r));
      color *= 1.0 - uWallDark * dark * mix(0.6, 1.0, lit);
      color += vec3(1.0) * uWallHaze * haze * haze * mix(0.35, 1.0, lit);
      color += vec3(1.0) * uWallLine * line * mix(0.3, 1.0, lit);
    }
    // A broad soft light across the lit side, fading in toward the edge; and in it, a faint texture on the glass, turning with it.
    if (uSoftbox > 0.0 || uTexture > 0.0) {
      float ga = radians(uGlossAngle);
      float tilt = 2.0 * asin(clamp(uGlossOut, 0.0, 0.95));
      vec3 key = vec3(cos(ga) * sin(tilt), sin(ga) * sin(tilt), cos(tilt));
      float soft = smoothstep(1.0 - uSoftboxSize, 1.0, dot(m, key)) * smoothstep(0.15, 0.95, r);
      vec3 q = transpose(uSpin[self]) * n * uTextureScale;
      float grain = fbm3(q) - 0.5;
      float light = uSoftbox * soft;
      color += vec3(1.0) * light * (1.0 + uTexture * 2.2 * grain);
      color += vec3(1.0) * uTexture * 0.25 * grain * (soft + 0.15);
    }
    if (uGloss > 0.0) {
      float ga = radians(uGlossAngle);
      // The spot sits where the normal points halfway between the reader and the light, so the light is turned twice as far out.
      float tilt = 2.0 * asin(clamp(uGlossOut, 0.0, 0.95));
      vec3 key = vec3(cos(ga) * sin(tilt), sin(ga) * sin(tilt), cos(tilt));
      float toKey = max(0.0, dot(m, key));
      float spot = 1.0 - uGlossSize * 0.06;
      // Its edge feathered out from inside the spot (Glass › glossSoft): 0, a hard disk; 1, a soft glow with no edge.
      float hot = smoothstep(spot - (1.0 - spot) * 2.5 * uGlossSoft, spot + (1.0 - spot) * mix(0.55, 1.0, uGlossSoft), toKey);
      float bloom = pow(toKey, mix(60.0, 8.0, uGlossSize));
      // A faint catch-light low on the other side, as from a fill card.
      vec3 fill = vec3(-key.x, -key.y, key.z);
      float catch_ = smoothstep(0.975, 0.995, max(0.0, dot(m, fill)));
      color += vec3(1.0) * uGloss * (1.4 * hot + 0.35 * bloom + 0.3 * catch_);
      color += vec3(1.0) * fres * uGloss * uGlossRim;
    }

    // The Dec 1 reticle, over the glass and its shine, as it was drawn there.
    if (glassRings && tubeCover > 0.0) {
      // The glass rings: what is behind comes through bent (above), cooler and a little dimmer the more glass it crosses; the backdrop in their curved face, more toward their edges; the lamp in a hard little line; and darker where they turn away, which shows them round.
      float facing = abs(dot(tubeNormal, tubeView));
      float fres = 0.04 + 0.96 * pow(max(0.0, 1.0 - facing), 5.0);
      vec3 mirrored = reflect(tubeView, tubeNormal);
      float toLamp = max(0.0, dot(mirrored, l));
      // With shine and edge at 0 the rings are seen only by how they bend what is behind them: no line of their own.
      vec3 glass = color * mix(vec3(1.0), vec3(0.86, 0.92, 1.0), (1.0 - facing) * uHexEdge);
      glass = glass * (1.0 - fres * uHexShine) + ringEnv(mirrored, at.xy, o.z) * fres * uHexShine * 1.6;
      glass += uLampColor * uHexShine * (2.2 * pow(toLamp, 90.0) + 0.25 * pow(toLamp, 10.0));
      glass *= 1.0 - uHexEdge * smoothstep(0.45, 0.95, 1.0 - facing);
      // Frosted a little: a faint white haze through the glass, so the rings read over plain glass too.
      glass = mix(glass, vec3(1.0), uHexFrost);
      color = mix(color, glass, tubeCover);
    } else if (uFilOn > 0.5 && uFilStyle > 4.5) {
      // Six filled circles on a ring near the edge of the glass, turning with it; in the accent when lit.
      vec2 cr = circleDots(n, refract(vec3(0.0, 0.0, -1.0), n, 1.0 / uIor), uSpin[self], px / o.z, self);
      color = mix(color, mix(uFilColor, uAccent, cr.y), cr.x);
    } else if (uFilOn > 0.5 && uFilStyle > 3.5) {
      // Rings of dots, near the edge of the glass.
      color = mix(color, uFilColor, dotRings(n, refract(vec3(0.0, 0.0, -1.0), n, 1.0 / uIor), uSpin[self], px / o.z, uRingSpread[self], uPulse[self], uPulseDir[self]));
    } else if (uFilOn > 0.5 && uFilStyle > 2.5) {
      // The dial from the Figma frame, in the glass.
      vec3 seenDial = dialSeen(n, refract(vec3(0.0, 0.0, -1.0), n, 1.0 / uIor), uSpin[self], px / o.z);
      color = mix(color, uFilColor, seenDial.x);
      color = mix(color, uDialAccent, seenDial.y);
      color = mix(color, uDialInk, seenDial.z);
    } else if (uFilOn > 0.5 && !glassTubes) {
      vec2 fil = filament(n, refract(vec3(0.0, 0.0, -1.0), n, 1.0 / uIor), uSpin[self], px / o.z);
      if (uFilGlass > 0.5) {
        // Glass rods: clear and bright down the middle, a little darker and cooler at their edges, with a soft highlight along them.
        float rim = fil.x * (1.0 - fil.y);
        vec3 rod = mix(color, vec3(1.0), 0.45 * fil.y);
        rod = mix(rod, rod * vec3(0.78, 0.84, 0.95), smoothstep(0.0, 1.0, rim) * 0.85);
        rod += vec3(0.35) * pow(fil.y, 6.0);
        color = mix(color, min(rod, vec3(1.0)), fil.x);
      } else color = mix(color, uFilColor, fil.x);
    }

    float half_ = max(uWeight * 0.5 * o.z, 0.55);
    float off = reticle(p / uReticle, uArcs[self]) * uReticle * o.z - half_;
    return mix(color, uLine, uShowLine * (1.0 - smoothstep(-0.5 * px, 0.5 * px, off)));
  }

  /** The backdrop itself, flat, at a place (the slid world added inside). */
  vec3 backdropFlat(vec2 at) {
    if (uEnvKind > 2.5) return prismPlane(at);
    if (uEnvKind > 1.5) return gradientPlane(at);
    if (uEnvKind > 0.5) return mix(uEnvDark, uEnvLight, stripes(at));
    return uPaper;
  }

  /** The glass as seen, more (or less) saturated and bright. */
  vec3 boosted(vec3 c, int i) {
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    return clamp(mix(vec3(l), c, uOrbTone[i].x) * uOrbTone[i].y, 0.0, 1.0);
  }
  /** The glow just outside an orb's edge, in the colors of the glass at that edge: what color, and how much. */
  vec4 edgeGlow(vec2 at, int i) {
    if (uEdgeGlow <= 0.0) return vec4(0.0);
    vec2 p = (at - uOrbs[i].xy) / uOrbs[i].z;
    float r = length(p);
    if (r <= 1.0 || r > 1.0 + uEdgeGlowWidth) return vec4(0.0);
    gBand = uBandShift[i];
    vec3 rim = boosted(orb(p / r * 0.965, 0.965, i), i);
    gBand = vec2(0.0);
    // Its colors brought out, so the glow reads as a color and not as a grey.
    float l = dot(rim, vec3(0.2126, 0.7152, 0.0722));
    rim = clamp(mix(vec3(l), rim, 1.7), 0.0, 1.0);
    float k = (r - 1.0) / uEdgeGlowWidth;
    return vec4(rim, uEdgeGlow * exp(-k * 3.2) * (1.0 - k));
  }

  void main() {
    vec2 at = (gl_FragCoord.xy / uRatio - uPage * 0.5) * vec2(1.0, -1.0);
    float px = 1.0 / uRatio;
    // Export, for building the scene elsewhere (Blender): 1, the page alone with no orbs; 2, what the glass looks through, unbent:
    // the gradient (slid as the leading orb has it) with the research over it, as the glass mixes them.
    if (uExport > 0.5) {
      if (uExport < 1.5) {
        outColor = vec4(ground(at, px), 1.0);
        return;
      }
      if (uCount > 0) gBand = uBandShift[0];
      vec2 there = charts(at, vec2(px, 0.0), vec2(0.0, px), uReveal);
      vec3 inked = mix(uInk, uAccent * 0.75, there.y / max(there.x, 1e-3));
      vec3 c = mix(uPaper, inked, clamp(there.x * uInkAmount, 0.0, 1.0));
      c = mix(c, backdropFlat(at), uEnvKind > 0.5 ? uEnvRefract : 0.0);
      gBand = vec2(0.0);
      if (uInkOver > 0.0) {
        float seenLum = dot(c, vec3(0.2126, 0.7152, 0.0722));
        vec3 over = mix(vec3(0.93, 0.95, 1.0), vec3(0.04, 0.05, 0.07), smoothstep(0.4, 0.6, seenLum));
        over = mix(over, uAccent, there.y / max(there.x, 1e-3));
        c = mix(c, over, clamp(there.x * 1.15, 0.0, 1.0) * uInkOver);
      }
      outColor = vec4(c, 1.0);
      return;
    }
    if (uPreview.z > 0.0) {
      vec2 local = (at - uPreview.xy) / uPreview.zw;
      if (local.x >= 0.0 && local.x <= 1.0 && local.y >= 0.0 && local.y <= 1.0) {
        // The whole page, small: the backdrop as it lies (slid as the leader sees it), and each orb's outline where it is.
        vec2 world = uPreviewCentre + (local - 0.5) * vec2(uPreviewSpan, uPreviewSpan * uPreview.w / uPreview.z);
        if (uCount > 0) gBand = uBandShift[0];
        vec3 c = backdropFlat(world);
        gBand = vec2(0.0);
        float perPx = uPreviewSpan / uPreview.z; // page pixels to one of the preview's
        for (int i = 0; i < uCount; i++) {
          float ring = abs(length(world - uOrbs[i].xy) - uOrbs[i].z) / perPx;
          c = mix(c, vec3(1.0), (1.0 - smoothstep(0.0, 1.2 * px, ring)) * 0.85);
        }
        vec2 edge = min(local, 1.0 - local) * uPreview.zw;
        c = mix(c, vec3(0.1), (1.0 - smoothstep(0.0, 1.2 * px, min(edge.x, edge.y))) * 0.35);
        outColor = vec4(c, 1.0);
        return;
      }
    }
    if (uOverlay > 0.5) {
      // Only the orbs, over everything else on the page; clear between them.
      vec3 seenAll = vec3(0.0);
      float clear_ = 1.0;
      for (int i = 0; i < uCount; i++) {
        vec2 p = (at - uOrbs[i].xy) / uOrbs[i].z;
        float r = length(p);
        float cover = 1.0 - smoothstep(-0.5 * px, 0.5 * px, (r - 1.0) * uOrbs[i].z);
        if (cover <= 0.0 || clear_ <= 0.0) continue;
        gBand = uBandShift[i];
        seenAll += boosted(orb(p, min(r, 0.9995), i), i) * cover * clear_;
        gBand = vec2(0.0);
        clear_ *= 1.0 - cover;
      }
      // The glow round each, over what is clear.
      for (int i = 0; i < uCount; i++) {
        vec4 g = edgeGlow(at, i);
        if (g.a <= 0.0) continue;
        seenAll += g.rgb * g.a * clear_;
        clear_ *= 1.0 - g.a;
      }
      outColor = vec4(seenAll, 1.0 - clear_);
      return;
    }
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
      gBand = uBandShift[i];
      // The last pixel or so at the outline is not looked through: there the glass bends light almost sideways, and next-door pixels
      // land on quite different things behind (a dotted, broken hairline). It takes the glass a little way in instead.
      float edgeR = min(0.9995, 1.0 - uEdgeHold / uOrbs[i].z);
      float rIn = min(r, edgeR);
      vec3 seen = boosted(orb(p * (rIn / max(r, 1e-4)), rIn, i), i);
      // A crisp hairline at the outline, its width in screen pixels, whatever the orb's size (Glass › wallEdge).
      if (uWallEdge > 0.0) {
        float fromEdge = (1.0 - r) * uOrbs[i].z;
        float hair = 1.0 - smoothstep(uWallEdgeWidth - 0.5 * px, uWallEdgeWidth + 0.5 * px, fromEdge);
        seen = mix(seen, uWallEdgeColor, hair * uWallEdge);
      }
      gBand = vec2(0.0);
      // Quieter than all else, and quieter still where the page fades.
      vec2 c = uOrbs[i].xy;
      float shown = (uPage.x <= 800.0 || uStacked > 0.5) ? smoothstep(0.3, 0.62, c.y / uPage.y + 0.5) : smoothstep(uFade.x, uFade.y, c.x / uPage.x + 0.5);
      shown = mix(shown, 1.0, uOrbsFull);
      shown *= 1.0 - smoothstep(1.0 - uEdges, 1.0, abs(c.y) / (uPage.y * 0.5));
      float fade = 1.0 - (1.0 - uOrbFade) * mix(0.55, 1.0, shown) * (1.0 - uLook[i]);
      seen = mix(seen, ground(at, px), fade);
      color += seen * cover * left;
      left *= 1.0 - cover;
    }
    if (!passed && left > 0.0) {
      if (inPhone > 0.0) color += device(at, d) * inPhone * left;
      left *= 1.0 - inPhone;
    }
    if (left > 0.0) color += ground(at, px) * left;
    // A glow round each orb's edge, in its own colors; behind the phone, as the orb is.
    for (int i = 0; i < uCount; i++) {
      vec4 g = edgeGlow(at, i);
      if (g.a <= 0.0) continue;
      if (uOrbs[i].w < 0.0) g.a *= 1.0 - inPhone;
      color = mix(color, g.rgb, g.a);
    }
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
