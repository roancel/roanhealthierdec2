import * as T from "three";

// Citrus Orchard Road (Pure Sky), Dimitrios Savva and Jarod Guest, Poly Haven (CC0).
// https://polyhaven.com/a/citrus_orchard_road_puresky
export function createPhotoStudy(manager: T.LoadingManager) {
  const panorama = new T.TextureLoader(manager).load("/tower/cloud-studies/photo-citrus-orchard.webp");
  panorama.colorSpace = T.SRGBColorSpace;
  panorama.wrapS = T.RepeatWrapping;

  return {
    uniforms: { photographedSky: { value: panorama } },
    shader: `
      uniform sampler2D photographedSky;
      vec3 sampleStudySky(vec3 direction, vec3 clearSky) {
        vec3 ray = normalize(direction);
        vec3 daylight = clearSky;
        // Aim at a natural break in the photographed clouds.
        const float tilt = radians(40.0);
        ray.yz = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * ray.yz;
        float longitude = atan(ray.x, -ray.z) - radians(48.0);
        float latitude = asin(clamp(ray.y, -1.0, 1.0));
        vec2 uv = vec2(0.5 + longitude / 6.2831853, 0.5 + latitude / 3.1415927);
        vec3 photo = texture2D(photographedSky, uv).rgb;
        float luminance = dot(photo, vec3(0.2126, 0.7152, 0.0722));
        // Clear sky has a stronger blue-to-red separation. Silver linings
        // also reveal cloud where thin wisps still carry the sky's color.
        // A coarser mip smooths compression in the color key. Derive lighting
        // and fine wisps from the full-resolution photographic luminance.
        vec3 broadColor = textureLod(photographedSky, uv, 2.5).rgb;
        float blueSeparation = (broadColor.b - broadColor.r) / max(0.065, broadColor.b);
        float neutralCloud = 1.0 - smoothstep(0.015, 0.37, blueSeparation);
        float silverLining = smoothstep(0.42, 0.76, luminance);
        float coverage = max(neutralCloud * smoothstep(0.10, 0.49, luminance), silverLining);
        float detail = luminance - dot(broadColor, vec3(0.2126, 0.7152, 0.0722));
        coverage = clamp(coverage + 2.0 * detail, 0.0, 1.0);
        vec3 cloud = mix(vec3(0.32, 0.47, 0.60), vec3(1.0, 0.99, 0.96),
                         smoothstep(0.15, 0.80, luminance));
        return mix(daylight, cloud, coverage);
      }`,
    dispose() {
      panorama.dispose();
    },
  };
}
