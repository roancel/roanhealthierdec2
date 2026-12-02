import * as THREE from "three";

function tile(data: Uint8Array<ArrayBuffer>, width: number, height: number, repeatX: number, repeatY: number) {
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function createAluminumFinishes(reflection: THREE.Texture) {
  const base = { color: 0xedeef0, metalness: 1, envMap: reflection };
  const size = 256;
  const stipple = new Uint8Array(size * size * 4);
  const strokes = new Uint8Array(size * size * 4);
  let seed = 1217;
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  for (let y = 0; y < size; y++) {
    const depth = noise();
    const phase = noise() * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const offset = (y * size + x) * 4;
      const grain = Math.round(186 + 40 * noise());
      // The brush pressure varies slowly along each stroke, periodically in U.
      const stroke = Math.round(170 + 45 * depth + 16 * Math.sin(x / size * 2 * Math.PI + phase));
      stipple.set([grain, grain, grain, 255], offset);
      strokes.set([stroke, stroke, stroke, 255], offset);
    }
  }
  const satinGrain = tile(stipple, size, size, 4, 2);
  const brushGrain = tile(strokes, size, size, 2, 4);

  // Tangent-space normals encode the shallow flanks of a lathe tool path.
  // Each repeat contains complete turns, so filtering stays seamless.
  const profile = new Uint8Array(size * 4);
  for (let y = 0; y < size; y++) {
    const phase = 2 * Math.PI * y / size;
    const slope = 0.075 * Math.sin(phase * 10 + 0.28 * Math.sin(phase * 2));
    const length = Math.hypot(1, slope);
    profile.set([128, Math.round(127.5 * (1 + slope / length)), Math.round(127.5 * (1 + 1 / length)), 255], y * 4);
  }
  const toolMarks = tile(profile, 1, size, 1, 15);

  const satin = new THREE.MeshStandardMaterial({
    ...base, roughness: 0.53, roughnessMap: satinGrain,
    bumpMap: satinGrain, bumpScale: 0.0003,
  });
  const brushed = new THREE.MeshPhysicalMaterial({
    ...base, roughness: 0.34, roughnessMap: brushGrain,
    anisotropy: 0.62, anisotropyRotation: Math.PI / 2,
  });
  const turned = new THREE.MeshStandardMaterial({
    ...base, roughness: 0.31, normalMap: toolMarks,
  });

  // Keep the source pixels intact. Strength changes the contrast around the
  // tile's mean, so dialing out the grain keeps the overall finish consistent.
  let source = stipple.slice();
  let mean = meanGreen(source);
  let strength = 1;
  let activeGrain = satinGrain;
  let imageSource = "";
  let disposed = false;

  function meanGreen(pixels: Uint8Array) {
    let sum = 0;
    for (let i = 1; i < pixels.length; i += 4) sum += pixels[i];
    return sum / (pixels.length / 4);
  }

  function applyStrength() {
    const pixels = activeGrain.image.data;
    for (let i = 0; i < pixels.length; i += 4) {
      const value = THREE.MathUtils.clamp(Math.round(mean + (source[i + 1] - mean) * strength), 0, 255);
      pixels[i] = pixels[i + 1] = pixels[i + 2] = value;
    }
    activeGrain.needsUpdate = true;
  }

  const generatedSource = source;

  async function setGrainImage(url: string, render: () => void) {
    if (url === imageSource) return;
    imageSource = url;
    let nextTexture = satinGrain;
    let nextSource = generatedSource;
    if (url) {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (disposed || imageSource !== url) return;
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1024 / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      nextSource = new Uint8Array(context.getImageData(0, 0, canvas.width, canvas.height).data);
      nextTexture = tile(nextSource.slice(), canvas.width, canvas.height, 1, 1);
    }
    nextTexture.repeat.copy(activeGrain.repeat);
    if (activeGrain !== satinGrain) activeGrain.dispose();
    activeGrain = nextTexture;
    source = nextSource;
    mean = meanGreen(source);
    satin.bumpMap = satin.roughnessMap = activeGrain;
    applyStrength();
    render();
  }

  return {
    satin, brushed, turned, setGrainImage,
    setGrain(strengthMultiplier: number, sizeMultiplier: number) {
      activeGrain.repeat.set(4 / sizeMultiplier, 2 / sizeMultiplier);
      if (strength !== strengthMultiplier) {
        strength = strengthMultiplier;
        applyStrength();
      }
    },
    dispose() {
      disposed = true;
      for (const material of [satin, brushed, turned]) material.dispose();
      for (const texture of [satinGrain, brushGrain, toolMarks]) texture.dispose();
      if (activeGrain !== satinGrain) activeGrain.dispose();
    },
  };
}
