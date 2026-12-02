// Clear-sky sRGB samples from Frame 4. Project by elevation so reflections
// and the visible sky share the same colors when the camera moves.
export const studyDaylight = /* glsl */ `
  vec3 studyDaylightBlue(vec3 direction) {
    vec3 d = normalize(direction);
    float elevation = atan(d.y, max(0.001, length(d.xz)));
    float t = clamp(0.5 - elevation / 0.53 - 0.07 * d.x, 0.0, 1.0);
    vec3 top = vec3(0., 163., 236.);
    vec3 upper = vec3(42., 186., 253.);
    vec3 middle = vec3(100., 202., 251.);
    vec3 lower = vec3(144., 209., 247.);
    vec3 horizon = vec3(187., 222., 245.);
    vec3 blue = mix(top, upper, clamp(t * 4.0, 0.0, 1.0));
    blue = mix(blue, middle, clamp(t * 4.0 - 1.0, 0.0, 1.0));
    blue = mix(blue, lower, clamp(t * 4.0 - 2.0, 0.0, 1.0));
    blue = mix(blue, horizon, clamp(t * 4.0 - 3.0, 0.0, 1.0)) / 255.0;
    return sRGBTransferEOTF(vec4(blue, 1.0)).rgb;
  }
`;

// The backdrop and glass sample the same pitched cloud field.
export const studySkyComposition = /* glsl */ `
  vec3 sampleSky(vec3 direction) {
    vec3 d = normalize(direction);
    vec3 blue = studyDaylightBlue(d);
    const float pitch = 0.14;
    d.yz = mat2(cos(pitch), sin(pitch), -sin(pitch), cos(pitch)) * d.yz;
    return sampleStudySky(d, blue);
  }
`;
