import * as T from "three";

// Takram's shape and erosion volumes, sampled with an altitude profile and
// integrated front-to-back. Upstream notices ship beside the noise assets.
const shader = /* glsl */ `
  uniform highp sampler3D volumeShape;
  uniform highp sampler3D volumeDetail;

  float cloudBank(vec2 p, vec2 center, vec2 radius) {
    vec2 offset = (p - center) / radius;
    return 1.0 - dot(offset, offset);
  }

  float volumeDensity(vec3 p, bool erosion) {
    float coverage = max(
      cloudBank(p.xz, vec2(-7.0, -17.0), vec2(6.1, 8.6)),
      cloudBank(p.xz, vec2(7.8, -17.4), vec2(5.6, 6.6))
    );
    coverage = max(coverage, cloudBank(p.xz, vec2(-1.9, -30.0), vec2(10.0, 4.3)) * 0.74);
    coverage = max(coverage, cloudBank(p.xz, vec2(-7.0, 18.0), vec2(9.0, 7.0)));
    coverage = max(coverage, cloudBank(p.xz, vec2(16.0, 4.0), vec2(5.0, 10.0)));
    if (coverage <= 0.0) return 0.0;

    float coarse = textureLod(volumeShape, p * 0.09 + vec3(0.63, 0.18, 0.24), 0.0).r;
    float floorHeight = 0.7 + 0.24 * sin(p.x * 0.47 + p.z * 0.25);
    float depth = 0.42 + coverage * (1.85 + (coarse - 0.65) * 5.4);
    float h = (p.y - floorHeight) / depth;
    float profile = smoothstep(0.0, 0.24, h) * (1.0 - smoothstep(0.53, 1.0, h));
    float density = (coarse - 0.78) * 6.5 + coverage * 0.69 - 0.32 - (1.0 - profile);
    if (erosion && density > 0.0) {
      float detail = textureLod(volumeDetail, p * 0.50, 0.0).r;
      density -= (1.0 - detail) * 0.68;
    }
    return max(0.0, density) * profile;
  }

  float volumeSunlight(vec3 p, vec3 sun) {
    // Three exponentially spaced light samples describe both the bright edge
    // and interior self-shadow, in the same distance units as the view march.
    float opticalDepth = 0.52 * volumeDensity(p + sun * 0.26, false);
    opticalDepth += 1.04 * volumeDensity(p + sun * 1.04, false);
    opticalDepth += 2.08 * volumeDensity(p + sun * 2.60, false);
    return exp(-1.65 * opticalDepth);
  }

  vec3 sampleStudySky(vec3 direction, vec3 clearSky) {
    vec3 ray = normalize(direction);
    vec3 sun = normalize(vec3(23.0, 10.0, -43.0));
    float alignment = max(0.0, dot(ray, sun));
    vec3 sky = clearSky;

    if (ray.y < 0.012) return sky;
    float nearCloud = max(0.45 / ray.y, 6.0);
    float farCloud = min(4.0 / ray.y, 36.5);
    if (nearCloud >= farCloud) return sky;
    float stepSize = (farCloud - nearCloud) / 72.0;
    // Direction-locked substep dithering breaks up grazing-angle march bands.
    float jitter = 0.32 + 0.36 * fract(sin(dot(ray, vec3(127.1, 311.7, 71.3))) * 43758.5453);
    float transmission = 1.0;
    vec3 radiance = vec3(0.0);
    float forwardScatter = 0.65 + 0.48 * pow(alignment, 8.0);
    for (int i = 0; i < 72; ++i) {
      vec3 p = ray * (nearCloud + (float(i) + jitter) * stepSize);
      float density = volumeDensity(p, true);
      if (density > 0.001) {
        float segmentT = exp(-density * 1.9 * stepSize);
        vec3 ambient = mix(vec3(0.32, 0.40, 0.51), vec3(0.51, 0.60, 0.69),
                           smoothstep(0.6, 3.3, p.y));
        vec3 incident = ambient + vec3(0.86, 0.77, 0.65) * forwardScatter * volumeSunlight(p, sun);
        radiance += transmission * (1.0 - segmentT) * incident;
        transmission *= segmentT;
        if (transmission < 0.018) break;
      }
    }
    return radiance + transmission * sky;
  }`;

export function createVolumetricStudy(manager: T.LoadingManager) {
  let disposed = false;
  function loadVolume(filename: string, size: number) {
    const voxels = new Uint8Array(size ** 3);
    const texture = new T.Data3DTexture(voxels, size, size, size);
    texture.format = T.RedFormat;
    texture.minFilter = texture.magFilter = T.LinearFilter;
    texture.wrapS = texture.wrapT = texture.wrapR = T.RepeatWrapping;
    texture.needsUpdate = true;
    const loader = new T.FileLoader(manager).setResponseType("arraybuffer");
    loader.load(`/tower/cloud-studies/${filename}`, (data) => {
      if (disposed || typeof data === "string" || data.byteLength !== voxels.length) return;
      voxels.set(new Uint8Array(data));
      texture.needsUpdate = true;
    });
    return texture;
  }

  const shape = loadVolume("volumetric-shape.bin", 64);
  const detail = loadVolume("volumetric-detail.bin", 32);
  return {
    uniforms: { volumeShape: { value: shape }, volumeDetail: { value: detail } },
    shader,
    dispose() {
      disposed = true;
      shape.dispose();
      detail.dispose();
    },
  };
}
