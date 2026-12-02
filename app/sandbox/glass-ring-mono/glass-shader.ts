export const MAX_COUNT = 24;

export const glassVertex = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/**
 * Traces light through hollow glass spheres. At every surface a ray splits by Fresnel into a reflected
 * and a refracted one, through both walls of a sphere and on into its neighbors, until it lands on the
 * studio. Nothing is painted on: rims, gradients and slivers are all refracted or reflected light.
 * Lengths are in sphere radii.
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
  uniform float uRadius, uWall, uIor, uRipple, uInkPlane, uBacklight, uReach;
  uniform vec3 uCenters[COUNT];
  uniform mat3 uSpins[COUNT];
  uniform mat4 uView;
  uniform sampler2D uInk;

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

  // A black studio: one big softbox close behind the ring, so each sphere sees it from its own side,
  // and narrow lights to the sides and by the camera.
  float studio(vec3 p, vec3 d) {
    float light = 0.0;
    if (d.z < -0.02) {
      vec2 at = p.xy + d.xy / -d.z * max(0.0, p.z + 1.37 * uReach);
      light = box(at, 1.37 * uReach * uBacklight * vec2(1.0, 0.92), 0.6 * uReach);
    }
    if (d.x < -0.02) light = max(light, box(vec2(d.z + 0.2, d.y - 0.15) / -d.x, vec2(0.05, 0.5), 0.05));
    if (d.x > 0.02) light = max(light, box(vec2(d.z - 0.1, d.y + 0.1) / d.x, vec2(0.03, 0.4), 0.04));
    return light;
  }

  float land(vec3 p, vec3 d) {
    float light = studio(p, d);
    if (light > 0.0 && d.z < -0.03 && p.z > uInkPlane) {
      vec4 clip = uView * vec4((p + d * (uInkPlane - p.z) / d.z) * uRadius, 1.0);
      vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
      if (clip.w > 0.0 && all(equal(uv, clamp(uv, 0.0, 1.0)))) light *= texture2D(uInk, uv).r;
    }
    return light;
  }

  float trace(vec3 eye, vec3 ray) {
    vec3 ps[STACK];
    vec3 ds[STACK];
    float ws[STACK];
    int ks[STACK];
    int ms[STACK];
    int top = 1;
    ps[0] = eye; ds[0] = ray; ws[0] = 1.0; ks[0] = -1; ms[0] = OUTSIDE;
    float sum = 0.0;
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
          if (i == k) continue;
          float t = hitNear(p - uCenters[i], d, 1.0);
          if (t > 0.0 && t < best) { best = t; hit = i; }
        }
        if (hit < 0) { sum += w * land(p, d); continue; }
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
        if (weight < 0.006 || top >= STACK) continue;
        ps[top] = p + (through ? bent : bounced) * 1e-4;
        ds[top] = through ? bent : bounced;
        ws[top] = weight;
        ks[top] = k;
        ms[top] = through ? next : m;
        top++;
      }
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
    float cover = clamp((1.0 - off) / px + 0.5, 0.0, 1.0);
    if (cover <= 0.0) discard;
    vec3 rx = dFdx(ray), ry = dFdy(ray);
    // Four samples where detail is fine, one in the clear middle.
    int samples = off > 0.72 ? 4 : 1;
    float sum = 0.0;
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
    float light = min(1.0, sum / float(samples) / pow(1.0 - f0, 4.0));
    gl_FragColor = vec4(vec3(light), cover);
  }
`;
