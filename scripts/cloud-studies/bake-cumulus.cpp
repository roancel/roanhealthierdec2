// Offline linear-light volume bake. Run from the repo root:
// c++ -std=c++17 -O3 scripts/cloud-studies/bake-cumulus.cpp -o /tmp/bake-cumulus
// /tmp/bake-cumulus > /tmp/baked-cumulus.rgba
// Optional arguments: panorama width and arrangement seed (0 keeps the original).
// For example, /tmp/bake-cumulus 4096 2 > /tmp/baked-cumulus.rgba
// node -e "require('sharp')(require('fs').readFileSync('/tmp/baked-cumulus.rgba'),{raw:{width:4096,height:2048,channels:4}}).webp({quality:92,alphaQuality:100,effort:6}).toFile('public/tower/cloud-studies/baked-cumulus.webp')"
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <thread>
#include <vector>

constexpr float pi = 3.14159265f;
struct Vec {
  float x, y, z;
};
Vec operator+(Vec a, Vec b) {
  return {a.x + b.x, a.y + b.y, a.z + b.z};
}
Vec operator-(Vec a, Vec b) {
  return {a.x - b.x, a.y - b.y, a.z - b.z};
}
Vec operator*(Vec a, float t) {
  return {a.x * t, a.y * t, a.z * t};
}
float dot(Vec a, Vec b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}
float lerp(float a, float b, float t) {
  return a + (b - a) * t;
}
float clamp01(float t) {
  return std::clamp(t, 0.f, 1.f);
}
float smooth(float t) {
  t = clamp01(t);
  return t * t * (3 - 2 * t);
}
Vec unit(Vec v) {
  return v * (1.f / std::sqrt(dot(v, v)));
}
const Vec sun = unit({23, 10, -43});

// A periodic lattice supplies stationary 3D density variation across both
// the light rays and camera rays. Units in this scene are kilometres.
constexpr int period = 64;
std::array<float, period * period * period> lattice;
float noise(Vec v) {
  int x = int(std::floor(v.x)), y = int(std::floor(v.y)), z = int(std::floor(v.z));
  float tx = smooth(v.x - x), ty = smooth(v.y - y), tz = smooth(v.z - z);
  auto at = [&](int i, int j, int k) { return lattice[((k & 63) * period + (j & 63)) * period + (i & 63)]; };
  auto xy = [&](int k) {
    return lerp(lerp(at(x, y, k), at(x + 1, y, k), tx), lerp(at(x, y + 1, k), at(x + 1, y + 1, k), tx), ty);
  };
  return lerp(xy(z), xy(z + 1), tz);
}

struct Cell {
  float density, sunlight;
};
Cell blend(Cell a, Cell b, float t) {
  return {lerp(a.density, b.density, t), lerp(a.sunlight, b.sunlight, t)};
}
struct Lobe {
  Vec center, radii;
};

// Linear, premultiplied radiance and opacity along one camera ray.
struct CloudLayer {
  Vec radiance;
  float opacity;
};

struct Bank {
  static constexpr int nx = 145, ny = 69, nz = 57;
  Vec center, extent;
  float yaw, cs, sn;
  int seed;
  std::vector<Cell> field;
  std::vector<Lobe> lobes;

  Vec local(Vec world) const { return {cs * world.x + sn * world.z, world.y, sn * world.x - cs * world.z}; }
  int index(int x, int y, int z) const { return (z * ny + y) * nx + x; }
  float random(int i) const { return lattice[(seed * 773 + i * 701) % lattice.size()]; }

  Bank(float azimuth, float altitude, float distance, float width, float height, int s, float turn = 0)
      : extent{width * .5f, height * .5f, width * .21f}, yaw((azimuth + turn) * pi / 180.f), cs(std::cos(yaw)),
        sn(std::sin(yaw)), seed(s), field(nx * ny * nz) {
    float bearing = azimuth * pi / 180.f;
    center = {distance * std::sin(bearing), distance * std::tan(altitude * pi / 180.f), -distance * std::cos(bearing)};
    // Unequal rising billows sit above a common condensation base.
    const float peak = random(2) * 1.0f - .5f;
    for (int i = 0; i < 17; i++) {
      float x = (random(i * 5 + 3) - .5f) * 1.52f;
      float crown = std::exp(-3.5f * (x - peak) * (x - peak));
      float h = .20f + .39f * crown * (.46f + .54f * random(i * 5 + 4));
      lobes.push_back({{x, -.37f + h * .67f, (random(i * 5 + 5) - .5f) * .61f},
                       {.12f + .22f * random(i * 5 + 6), h, .27f + .24f * random(i * 5 + 7)}});
    }
    bake();
  }
  Cell sample(Vec p) const {
    Vec q = {(p.x / extent.x + 1) * .5f * (nx - 1), (p.y / extent.y + 1) * .5f * (ny - 1),
             (p.z / extent.z + 1) * .5f * (nz - 1)};
    if (q.x < 0 || q.x >= nx - 1 || q.y < 0 || q.y >= ny - 1 || q.z < 0 || q.z >= nz - 1)
      return {};
    int x = int(q.x), y = int(q.y), z = int(q.z);
    auto row = [&](int i) { return blend(field[i], field[i + 1], q.x - x); };
    auto plane = [&](int k) { return blend(row(index(x, y, k)), row(index(x, y + 1, k)), q.y - y); };
    return blend(plane(z), plane(z + 1), q.z - z);
  }
  float density(Vec p) const {
    Vec n = p * 2.2f + Vec{float(seed * 3), float(seed), float(seed * 7)};
    float broad = noise(n) - .5f, fine = noise(n * 2.15f) - .5f;
    Vec q = {p.x / extent.x + .068f * broad, p.y / extent.y + .15f * broad, p.z / extent.z + .13f * fine};
    float shape = -10.f;
    for (const Lobe &l : lobes) {
      Vec v = q - l.center;
      Vec d = {v.x / l.radii.x, v.y / l.radii.y, v.z / l.radii.z};
      shape = std::max(shape, 1.f - dot(d, d));
    }
    if (shape < -1)
      return 0;
    float erosion =
        1.13f * broad + .91f * fine + .49f * (noise(n * 4.5f) - .5f) + .24f * (noise(n * 9.2f) - .5f);
    return smooth((shape + erosion - .10f) * 1.25f) * (1.2f + .8f * broad);
  }
  void bake() {
    auto point = [&](int x, int y, int z) {
      return Vec{extent.x * (2.f * x / (nx - 1) - 1), extent.y * (2.f * y / (ny - 1) - 1),
                 extent.z * (2.f * z / (nz - 1) - 1)};
    };
    for (int z = 0; z < nz; z++)
      for (int y = 0; y < ny; y++)
        for (int x = 0; x < nx; x++)
          field[index(x, y, z)].density = density(point(x, y, z));
    Vec light = local(sun);
    for (int z = 0; z < nz; z++)
      for (int y = 0; y < ny; y++)
        for (int x = 0; x < nx; x++) {
          Cell &cell = field[index(x, y, z)];
          if (cell.density < .0001f)
            continue;
          Vec p = point(x, y, z);
          float depth = 0, distance = 0;
          for (int i = 0; i < 23; i++) {
            float step = .044f + .010f * i;
            depth += sample(p + light * (distance + .5f * step)).density * step;
            distance += step;
          }
          cell.sunlight = std::exp(-depth * 4.3f);
        }
  }
  bool interval(Vec o, Vec d, float &near, float &far) const {
    near = 0;
    far = 100;
    auto clip = [&](float p, float dir, float r) {
      if (std::abs(dir) < 1e-7f)
        return std::abs(p) <= r;
      float a = (-r - p) / dir, b = (r - p) / dir;
      near = std::max(near, std::min(a, b));
      far = std::min(far, std::max(a, b));
      return near < far;
    };
    return clip(o.x, d.x, extent.x) && clip(o.y, d.y, extent.y) && clip(o.z, d.z, extent.z);
  }
  CloudLayer composite(CloudLayer background, Vec ray, float jitter) const {
    Vec o = local(center * -1), d = local(ray);
    float near, far;
    if (!interval(o, d, near, far))
      return background;
    const float step = .04f;
    float transmittance = 1;
    Vec scattered{};
    float phase = .45f + .55f * std::pow(clamp01(dot(ray, sun)), 4.f);
    for (float t = near + step * jitter; t < far && transmittance > .003f; t += step) {
      Vec p = o + d * t;
      Cell c = sample(p);
      if (c.density <= .0001f)
        continue;
      float opacity = 1.f - std::exp(-step * c.density * 5.5f);
      float ambient = .36f + .36f * clamp01((p.y / extent.y + .38f) * 1.2f);
      Vec source = Vec{.74f, .83f, 1.f} * ambient +
                   Vec{1.f, .91f, .78f} * ((.50f + .46f * phase) * std::sqrt(c.sunlight));
      scattered = scattered + source * (transmittance * opacity);
      transmittance *= 1 - opacity;
    }
    float alpha = (1 - transmittance) * .91f;
    return {scattered * .91f + background.radiance * (1 - alpha), alpha + background.opacity * (1 - alpha)};
  }
};

unsigned char encode(float f, float dither) {
  return static_cast<unsigned char>(
      std::clamp((1.055f * std::pow(std::max(f, 0.f), 1 / 2.4f) - .055f) * 255.f + dither, 0.f, 255.f));
}
int main(int argc, char **argv) {
  const int width = argc > 1 ? std::max(64, std::atoi(argv[1])) : 4096, height = width / 2;
  const uint32_t arrangement = argc > 2 ? std::strtoul(argv[2], nullptr, 10) : 0;
  uint32_t rng = 304160U + arrangement * 2654435761U;
  for (float &n : lattice) {
    rng = rng * 1664525U + 1013904223U;
    n = float(rng >> 8) / 16777215.f;
  }
  // Ordered from far to near. Leave a clear interval either side of azimuth zero for type.
  std::vector<Bank> banks;
  banks.reserve(8);
  auto addBank = [&](float azimuth, float altitude, float distance, float width, float height, int seed) {
    float turn = 0;
    if (arrangement) {
      const auto *n = &lattice[seed * 19];
      if (arrangement % 2) azimuth = -azimuth;
      azimuth += (n[0] - .5f) * 8.f;
      // Give the taller foreground banks a margin beside the centered headline and buttons.
      if (distance < 20) azimuth += std::copysign(4.f, azimuth);
      altitude += (n[1] - .5f) * (distance < 20 ? 9.f : 2.f);
      width *= .78f + .4f * n[2];
      height *= .65f + .9f * n[3];
      turn = (n[4] - .5f) * 75.f;
    }
    banks.emplace_back(azimuth, altitude, distance, width, height, seed, turn);
  };
  addBank(-12, 1.1, 36, 13, 1.9, 16);
  addBank(-43, 3.5, 31, 14, 3.5, 26);
  addBank(90, 6, 28, 18, 4.1, 8);
  addBank(151, 14, 26, 19, 7.8, 48);
  addBank(-113, 11, 25, 18, 5.2, 12);
  addBank(8.5f, 1.75f, 22, 5.8, 1.85, 31);
  addBank(-25, 6, 18, 10, 4.9, 19);
  addBank(27, 9, 15, 11, 5.4, 3);
  std::vector<unsigned char> image(width * height * 4);
  std::atomic<int> nextRow{0};
  std::vector<std::thread> workers;
  for (int i = 0; i < 4; i++)
    workers.emplace_back([&]() {
      for (int y; (y = nextRow.fetch_add(1)) < height;) {
        float lat = pi * (.5f - (y + .5f) / height), c = std::cos(lat);
        for (int x = 0; x < width; x++) {
          float lon = 2 * pi * ((x + .5f) / width - .5f);
          Vec ray = {c * std::sin(lon), std::sin(lat), -c * std::cos(lon)};
          float jitter = lattice[(x * 1597 + y * 8719) % lattice.size()];
          CloudLayer layer{};
          for (const auto &bank : banks)
            layer = bank.composite(layer, ray, jitter);
          // Store straight color at half exposure to preserve highlights above 1.
          Vec rgb = layer.opacity > 0 ? layer.radiance * (.5f / layer.opacity) : Vec{};
          int k = (y * width + x) * 4;
          image[k] = encode(rgb.x, jitter);
          image[k + 1] = encode(rgb.y, jitter);
          image[k + 2] = encode(rgb.z, jitter);
          image[k + 3] = static_cast<unsigned char>(std::lround(clamp01(layer.opacity) * 255.f));
        }
      }
    });
  for (auto &w : workers)
    w.join();
  return std::fwrite(image.data(), 1, image.size(), stdout) == image.size() ? 0 : 1;
}
