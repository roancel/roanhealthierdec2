export const glassVertex = /* glsl */ `
  varying vec2 vLocal;
  varying vec2 vScreen;
  uniform vec2 uResolution;
  void main() {
    // The quad is slightly larger than the sphere, leaving room for an antialiased rim.
    vLocal = position.xy * 2.04;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vScreen = world.xy / uResolution + 0.5;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/**
 * A blown-glass bubble in bright-field light: each ray is traced through the outer wall, the
 * off-center cavity and back out, then lands on the lit page behind or on the black flags beside it.
 * Values are display-referred, so untouched rays come out exactly the white of the page.
 */
export const glassFragment = /* glsl */ `
  varying vec2 vLocal;
  varying vec2 vScreen;
  uniform vec2 uResolution;
  uniform sampler2D uInk;
  uniform float uRadius, uWall, uIor, uTextDepth, uShading, uEdgeInk, uSeed, uScar;
  uniform vec3 uCavity;
  uniform vec2 uLean;

  float hitNear(vec3 p, vec3 d, float r) {
    float b = dot(p, d), h = b * b - dot(p, p) + r * r;
    return h < 0.0 ? -1.0 : -b - sqrt(h);
  }
  float hitFar(vec3 p, vec3 d, float r) {
    float b = dot(p, d);
    return -b + sqrt(max(0.0, b * b - dot(p, p) + r * r));
  }
  float fresnel(float c) {
    float f0 = pow((uIor - 1.0) / (uIor + 1.0), 2.0);
    return f0 + (1.0 - f0) * pow(1.0 - clamp(c, 0.0, 1.0), 5.0);
  }

  // The set: a glowing page behind, black flags around its edges, one softbox by the camera.
  float studio(vec3 d) {
    float toward = dot(d, normalize(vec3(uLean * 0.22, -1.0)));
    float page = smoothstep(0.3, 0.74, toward);
    float around = atan(d.y, d.x);
    // Slits between the flags leave fine bright lines in the thick glass at the rim.
    float slit = smoothstep(0.55, 0.95, sin(around * 2.0 + uSeed)) * smoothstep(-0.25, 0.0, toward) * (1.0 - smoothstep(0.15, 0.4, toward));
    float strip = smoothstep(0.82, 0.9, dot(d, normalize(vec3(-0.5, 0.75, 0.55))));
    return max(max(page, slit * 0.9), strip);
  }

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
  }

  // Cooled-glass detail in the wall: long black and white streaks hugging the rim, the crescent
  // where the cavity sits off center, and on some bubbles the small oval scar of the blowpipe.
  float streaks(vec2 xy, float r, vec2 turn) {
    vec2 a = xy / max(r, 1e-4);
    float broad = noise(a * 1.9 + 7.0);
    float fine = noise(vec2(atan(dot(a, vec2(-turn.y, turn.x)), dot(a, turn)) * 1.6, r * 46.0));
    float outer = smoothstep(0.976, 0.988, r) * (0.3 + 0.7 * smoothstep(0.3, 0.62, broad));
    float wall = smoothstep(0.928, 0.94, r) * (1.0 - smoothstep(0.972, 0.982, r));
    float v = 1.0 - outer * 0.96;
    v *= 1.0 - 0.92 * wall * smoothstep(0.54, 0.68, fine * 0.55 + broad * 0.5);
    // The crescent: its inner edge is a second, shifted circle; a bright sliver sits inside it.
    vec2 c = xy + turn * 0.115;
    float edge = length(c) - 0.965;
    float span = smoothstep(0.8, 0.96, dot(a, turn) + 0.12 * (broad - 0.5));
    float shadow = smoothstep(-0.02, 0.0, edge) * (1.0 - smoothstep(0.008, 0.05 + 0.04 * broad, edge));
    v *= 1.0 - 0.9 * shadow * span * step(r, 0.99);
    vec2 e = xy - vec2(-turn.y, turn.x) * 0.79;
    e = vec2(dot(e, turn), dot(e, vec2(-turn.y, turn.x)));
    float oval = abs(length(e * vec2(3.9, 8.5)) - 1.0);
    v *= 1.0 - uScar * 0.3 * (1.0 - smoothstep(0.0, 0.13, oval)) * smoothstep(-1.0, 0.8, -e.y * 8.0 + e.x * 3.0);
    return v;
  }

  float shade(vec2 xy) {
    float r2 = dot(xy, xy);
    xy *= min(1.0, 0.9995 / sqrt(max(r2, 1e-6)));
    vec3 n = vec3(xy, sqrt(max(0.0, 1.0 - dot(xy, xy))));
    vec3 d = vec3(0.0, 0.0, -1.0);
    vec3 p = n;
    float through = 1.0 - fresnel(n.z);
    float glint = studio(reflect(d, n)) * fresnel(n.z) * 2.0;
    d = refract(d, n, 1.0 / uIor);
    float inner = 1.0 - uWall;
    float travelled = 0.0;
    bool air = false, done = false;
    for (int i = 0; i < 8; i++) {
      vec3 q = p - uCavity;
      if (air) {
        p += d * hitFar(q, d, inner);
        vec3 m = -normalize(p - uCavity);
        through *= 1.0 - fresnel(-dot(d, m));
        d = refract(d, m, 1.0 / uIor);
        air = false;
        p += d * 1e-4;
        continue;
      }
      float toCavity = hitNear(q, d, inner);
      if (toCavity > 1e-4) {
        p += d * toCavity;
        travelled += toCavity;
        vec3 m = normalize(p - uCavity);
        vec3 bent = refract(d, m, uIor);
        if (dot(bent, bent) < 0.5) d = reflect(d, m);
        else { through *= 1.0 - fresnel(-dot(bent, m)); d = bent; air = true; }
      } else {
        float t = hitFar(p, d, 1.0);
        p += d * t;
        travelled += t;
        vec3 m = -normalize(p);
        vec3 bent = refract(d, m, uIor);
        if (dot(bent, bent) < 0.5) d = reflect(d, m);
        else { through *= 1.0 - fresnel(dot(bent, -m)); d = bent; done = true; break; }
      }
      p += d * 1e-4;
    }
    if (!done) through = 0.0;
    float ink = 1.0;
    if (d.z < -0.12) {
      vec2 land = p.xy + d.xy / -d.z * (p.z + 1.0 + uTextDepth);
      vec2 uv = vScreen + (land - vLocal) * uRadius / uResolution;
      ink = texture2D(uInk, uv).r;
    }
    float lit = studio(d);
    // The soft grey shoulder of blown glass: broad on the side away from the light, with a fainter
    // answer all around, black only in the last sliver before the rim.
    float r = length(xy);
    float side = dot(xy / max(r, 1e-4), uLean);
    float away = smoothstep(-0.55, 1.0, side);
    float broad = smoothstep(0.5, 1.0, r);
    float tight = smoothstep(0.8, 1.0, r);
    float grey = exp(-uShading * (0.025 + (0.1 + 0.55 * away) * broad * broad + (0.12 + 2.2 * away * away) * tight * tight * tight));
    vec2 turn = vec2(uLean.x * -0.6 - uLean.y * 0.8, uLean.x * 0.8 - uLean.y * 0.6);
    float glass = clamp(lit * through / pow(1.0 - fresnel(1.0), 4.0), 0.0, 1.0);
    // Inside the wall the streaks take over from the traced light.
    glass = mix(glass, 1.0, smoothstep(0.8, 0.93, r) * mix(0.9, 0.35, away * away));
    float drawn = mix(1.0, glass * streaks(xy, r, turn), uEdgeInk);
    return drawn * grey * ink + glint * (1.0 - smoothstep(0.75, 0.9, r)) * 0.15;
  }

  void main() {
    float r = length(vLocal);
    float px = fwidth(vLocal.x);
    float cover = clamp((1.0 - r) / px + 0.5, 0.0, 1.0);
    if (cover <= 0.0) discard;
    float sum = 0.0;
    for (int y = 0; y < 3; y++) for (int x = 0; x < 3; x++)
      sum += clamp(shade(vLocal + (vec2(float(x), float(y)) - 1.0) * px / 3.0), 0.0, 1.0);
    gl_FragColor = vec4(vec3(sum / 9.0), cover);
  }
`;
