export const MAX_COUNT = 24;
/** Half the width of a sphere's traced tile, in radii: room for the rim and its antialiasing. */
export const TILE = 1.06;

export const glassVertex = /* glsl */ `
  varying vec3 vWorld;
  uniform vec3 uCenter, uRight, uUp;
  uniform vec4 uTile;
  void main() {
    // Each sphere is traced face-on into its own tile, however it overlaps the others on the page.
    vec2 local = position.xy * 2.0;
    vWorld = uCenter + (uRight * local.x + uUp * local.y);
    gl_Position = vec4((uTile.xy + (position.xy + 0.5) * uTile.zw) * 2.0 - 1.0, 0.0, 1.0);
  }
`;

/**
 * Traces light through hollow glass spheres. At every surface a ray splits by Fresnel into a reflected
 * and a refracted one, through both walls of a sphere and on into its neighbors, until it lands on the
 * studio. Nothing is painted on: rims, gradients and slivers are all refracted or reflected light.
 * Lengths are in sphere radii.
 *
 * The result is not a picture but each pixel's response to the studio: how much it sees of the softbox,
 * how much of the colored room as harmonics of the angle around it, and how both change as the softbox
 * drifts sideways. Colors can then move every frame without tracing again.
 */
export const glassFragment = /* glsl */ `
  #define COUNT ${MAX_COUNT}
  #define STACK 10
  #define STEPS 30
  #define OUTSIDE 0
  #define GLASS 1
  #define CAVITY 2

  varying vec3 vWorld;
  uniform int uIndex, uCount;
  uniform float uRadius, uWall, uIor, uRipple, uBacklight, uReach, uFaintest;
  uniform int uRimSamples;
  uniform vec3 uCenters[COUNT];
  uniform mat3 uSpins[COUNT];
  uniform float uBlend;
  layout(location = 0) out vec4 outA;
  layout(location = 1) out vec4 outB;
  layout(location = 2) out vec4 outC;
  layout(location = 3) out vec4 outD;

  float hitNear(vec3 p, vec3 d, float r) {
    float b = dot(p, d), c = dot(p, p) - r * r, h = b * b - c;
    return h < 0.0 ? -1.0 : -b - sqrt(h);
  }
  float hitFar(vec3 p, vec3 d, float r) {
    float b = dot(p, d);
    return -b + sqrt(max(0.0, b * b - dot(p, p) + r * r));
  }

  // Exact Fresnel for unpolarized light, from cosines on both sides of the surface.
  float fresnel(float ci, float ct, float eta) {
    float s = (eta * ci - ct) / (eta * ci + ct);
    float p = (eta * ct - ci) / (eta * ct + ci);
    return clamp(0.5 * (s * s + p * p), 0.0, 1.0);
  }

  // Blown glass is never perfectly even: slow waves in the surface, fixed to each sphere as it turns.
  vec3 waves(vec3 n, int k, float amount) {
    vec3 q = uSpins[k] * n;
    vec3 w = sin(q.yzx * 4.1 + vec3(0.3, 2.1, 4.4)) + 0.5 * sin(q.zxy * 7.9 + vec3(1.7, 0.2, 3.1));
    w = transpose(uSpins[k]) * w;
    return normalize(n + (w - n * dot(w, n)) * amount * uRipple);
  }

  float box(vec2 p, vec2 size, float soft) {
    vec2 q = abs(p) - size;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    return 1.0 - smoothstep(0.0, soft, d);
  }

  // The studio: one big softbox close behind the ring, so each sphere sees it from its own side,
  // narrow lights to the sides, and a glowing colored room in place of black.
  mat4x3 studio(vec3 p, vec3 d) {
    float light = 0.0;
    vec2 slide = vec2(0.0);
    // Where the ray ends up on the surroundings, measured outward from the softbox.
    vec2 wall = d.xy * 9.0;
    if (d.z < -0.02) {
      vec2 at = p.xy + d.xy / -d.z * max(0.0, p.z + 1.37 * uReach);
      wall = at / uReach * 2.0;
      vec2 size = 1.37 * uReach * uBacklight * vec2(1.0, 0.92);
      float soft = 0.6 * uReach, reachOut = 0.3 * uReach;
      light = box(at, size, soft);
      slide.x = 0.5 * (box(at - vec2(reachOut, 0.0), size, soft) - box(at + vec2(reachOut, 0.0), size, soft));
      slide.y = 0.5 * (box(at - vec2(0.0, reachOut), size, soft) - box(at + vec2(0.0, reachOut), size, soft));
    }
    if (d.x < -0.02) light = max(light, box(vec2(d.z + 0.2, d.y - 0.15) / -d.x, vec2(0.05, 0.5), 0.05));
    if (d.x > 0.02) light = max(light, box(vec2(d.z - 0.1, d.y + 0.1) / d.x, vec2(0.03, 0.4), 0.04));
    // The room changes color around the ring, and again farther out.
    float far = 1.0 - exp(-0.35 * max(0.0, length(wall) - 1.5));
    float turn = atan(wall.y, wall.x) + far * uBlend * 6.2831853;
    float room = 1.0 - light;
    vec2 one = vec2(cos(turn), sin(turn)), two = vec2(cos(2.0 * turn), sin(2.0 * turn));
    return mat4x3(
      light, room, room * two.x,
      room * one, room * two.y,
      slide.x, -slide.x * one,
      slide.y, -slide.y * one
    );
  }

  mat4x3 trace(vec3 eye, vec3 ray) {
    vec3 ps[STACK];
    vec3 ds[STACK];
    float ws[STACK];
    int ks[STACK];
    int ms[STACK];
    int top = 1;
    ps[0] = eye; ds[0] = ray; ws[0] = 1.0; ks[0] = -1; ms[0] = OUTSIDE;
    mat4x3 sum = mat4x3(0.0);
    float inner = 1.0 - uWall;
    for (int step = 0; step < STEPS && top > 0; step++) {
      top--;
      vec3 p = ps[top], d = ds[top];
      float w = ws[top];
      int k = ks[top], m = ms[top], next;
      vec3 n, q;
      float eta;
      if (m == OUTSIDE) {
        float best = 1e9;
        int hit = -1;
        for (int i = 0; i < COUNT; i++) {
          if (i >= uCount) break;
          if (i == k || (step == 0 && i != uIndex)) continue;
          float t = hitNear(p - uCenters[i], d, 1.0);
          if (t > 0.0 && t < best) { best = t; hit = i; }
        }
        if (hit < 0) { sum += w * studio(p, d); continue; }
        k = hit;
        p += d * best;
        q = p - uCenters[k];
        n = waves(normalize(q), k, 0.004);
        eta = 1.0 / uIor;
        next = GLASS;
      } else if (m == GLASS) {
        q = p - uCenters[k];
        float t = hitNear(q, d, inner);
        if (t > 2e-4) {
          p += d * t;
          n = waves(normalize(p - uCenters[k]), k, 0.03);
          eta = uIor;
          next = CAVITY;
        } else {
          p += d * hitFar(q, d, 1.0);
          n = -waves(normalize(p - uCenters[k]), k, 0.004);
          eta = uIor;
          next = OUTSIDE;
        }
      } else {
        p += d * hitFar(p - uCenters[k], d, inner);
        n = -waves(normalize(p - uCenters[k]), k, 0.03);
        eta = 1.0 / uIor;
        next = GLASS;
      }
      float ci = -dot(d, n);
      if (ci < 1e-3) { n = normalize(n - d * (1e-3 - ci)); ci = 1e-3; }
      vec3 bent = refract(d, n, eta);
      float f = dot(bent, bent) < 0.5 ? 1.0 : fresnel(ci, -dot(bent, n), eta);
      vec3 bounced = reflect(d, n);
      float wr = w * f, wt = w - wr;
      // The stronger ray goes on top, so it is followed first.
      for (int pass = 0; pass < 2; pass++) {
        bool through = (pass == 0) == (wr > wt);
        float weight = through ? wt : wr;
        if (weight < uFaintest || top >= STACK) {
          // Too faint to follow further: let it take the light straight ahead, so no energy is lost to grey.
          sum += weight * studio(p, through ? bent : bounced);
          continue;
        }
        ps[top] = p + (through ? bent : bounced) * 1e-4;
        ds[top] = through ? bent : bounced;
        ws[top] = weight;
        ks[top] = k;
        ms[top] = through ? next : m;
        top++;
      }
    }
    while (top > 0) {
      top--;
      sum += ws[top] * studio(ps[top], ds[top]);
    }
    return sum;
  }

  void main() {
    vec3 eye = cameraPosition / uRadius;
    vec3 target = vWorld / uRadius;
    vec3 ray = normalize(target - eye);
    vec3 toCenter = uCenters[uIndex] - eye;
    float along = dot(toCenter, ray);
    float off = length(toCenter - ray * along);
    float px = along * length(dFdx(ray));
    // Traced a little past the rim, so the final pass can cut a sharp edge at any resolution.
    float cover = clamp((1.0 - off) / px + 2.0, 0.0, 1.0);
    if (cover <= 0.0) discard;
    vec3 rx = dFdx(ray), ry = dFdy(ray);
    // Four samples where detail is fine, one in the clear middle.
    int samples = off > 0.72 ? uRimSamples : 1;
    mat4x3 sum = mat4x3(0.0);
    for (int s = 0; s < samples; s++) {
      vec2 j = samples == 1 ? vec2(0.0) : vec2(s == 0 || s == 3 ? -0.125 : 0.375, s < 2 ? -0.375 : 0.25) * (s == 3 ? -1.0 : 1.0);
      vec3 r = normalize(ray + rx * j.x + ry * j.y);
      // Samples that slip past the rim are pulled back onto it.
      vec3 foot = toCenter - r * dot(toCenter, r);
      float o = length(foot);
      if (o > 0.9995) r = normalize(r + foot / o * (o - 0.9995) / along);
      sum += trace(eye, r);
    }
    // Expose for the clear middle, so four clean surfaces still read as the white of the page.
    float f0 = (uIor - 1.0) / (uIor + 1.0);
    f0 *= f0;
    sum *= cover / (float(samples) * pow(1.0 - f0, 4.0));
    outA = vec4(sum[0], cover);
    outB = vec4(sum[1], cover);
    outC = vec4(sum[2], cover);
    outD = vec4(sum[3], cover);
  }
`;

export const lightVertex = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vCenter;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vCenter = modelMatrix[3].xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/**
 * Lights the traced responses with the current colors, cutting each sphere's outline at full
 * resolution. Values are display-referred, like the page.
 */
export const lightFragment = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vCenter;
  uniform sampler2D uFrom[4];
  uniform sampler2D uTo[4];
  uniform float uBetween;
  uniform vec4 uTile, uTileBehind;
  uniform float uBehind;
  uniform vec3 uMean, uHarmonics[4];
  uniform vec2 uDrift, uOutward;
  uniform vec3 uGlow;
  uniform vec2 uMiddle;
  uniform float uColor, uRadius, uFlood, uFloodEdge, uOpacity, uHue;
  layout(location = 0) out vec4 outColor;
  void response(vec2 at, out vec4 a, out vec3 b, out vec3 c) {
    a = mix(texture(uFrom[0], at), texture(uTo[0], at), uBetween);
    b = mix(texture(uFrom[1], at).rgb, texture(uTo[1], at).rgb, uBetween);
    c = mix(texture(uFrom[2], at).rgb, texture(uTo[2], at).rgb, uBetween) * uDrift.x
      + mix(texture(uFrom[3], at).rgb, texture(uTo[3], at).rgb, uBetween) * uDrift.y;
  }
  void main() {
    vec3 ray = normalize(vWorld - cameraPosition);
    vec3 toCenter = vCenter - cameraPosition;
    float along = dot(toCenter, ray);
    float off = length(toCenter - ray * along);
    float cover = clamp((uRadius - off) / (along * length(dFdx(ray))) + 0.5, 0.0, 1.0);
    // The same spot on this sphere, in the traces made before and after this moment.
    vec3 forward = normalize(toCenter);
    vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
    vec3 spot = ray * (length(toCenter) / dot(ray, forward)) - toCenter;
    vec2 local = vec2(dot(spot, right), dot(spot, cross(right, forward))) / uRadius;
    vec2 spotInTile = local / ${TILE} * 0.5 + 0.5;
    vec4 a;
    vec3 b, c;
    response(uTile.xy + spotInTile * uTile.zw, a, b, c);
    if (uBehind > 0.001) {
      vec4 a2;
      vec3 b2, c2;
      response(uTileBehind.xy + spotInTile * uTileBehind.zw, a2, b2, c2);
      a = mix(a, a2, uBehind);
      b = mix(b, b2, uBehind);
      c = mix(c, c2, uBehind);
    }
    if (cover <= 0.0 || a.a <= 0.0) discard;
    vec3 room = (a.y - c.x) * uMean + (b.x + c.y) * uHarmonics[0] + (b.y + c.z) * uHarmonics[1]
      + a.z * uHarmonics[2] + b.z * uHarmonics[3];
    // Turns the hue about the grey axis, leaving white light white.
    vec3 grey = vec3(0.57735);
    room = room * cos(uHue) + cross(grey, room) * sin(uHue) + grey * dot(grey, room) * (1.0 - cos(uHue));
    // Before its color arrives a sphere is clear glass; then color washes in from its outer side.
    float front = dot(local, uOutward) + 0.12 * sin(dot(local, vec2(-uOutward.y, uOutward.x)) * 2.6 + 0.6);
    float edge = mix(1.15 + uFloodEdge, -1.15 - uFloodEdge, uFlood);
    float flood = smoothstep(-uFloodEdge, uFloodEdge, front - edge);
    vec3 clear = max(a.y - c.x, 0.0) * vec3(0.72, 0.75, 0.8);
    vec3 light = vec3(a.x + c.x) + mix(clear, max(room, 0.0) * uColor, flood);
    // The page is white, so a white glow over the glass is the glass fading to white.
    float glow = uGlow.z / (1.0 + exp(clamp(1.7 * (length(gl_FragCoord.xy - uMiddle) - uGlow.x) / uGlow.y, -30.0, 30.0)));
    vec3 shade = mix(clamp(light / a.a, 0.0, 1.0), vec3(1.0), glow);
    outColor = vec4(shade, 1.0) * cover * uOpacity;
  }
`;
