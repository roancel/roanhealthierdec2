import * as THREE from "three";
import { BLENDS, CENTERS, type Settings } from "./settings";
import { MAX_BARS, MAX_ORBS } from "./limits";
import { channels } from "./orb-tint";
import { fragment, vertex } from "./shader";
import type { Sheet } from "./sheets";

export interface Frame { x: number; y: number; width: number; height: number }
export interface Drawn { x: number; y: number; radius: number; arcs: number[]; ticks: number[]; bars: number[] }

const TEXTURES = 8;

/** Draws any number of variations, each in a frame of its own. Null where the browser cannot. */
export function createScene(canvas: HTMLCanvasElement) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  renderer.autoClear = false;
  const orbs = Array.from({ length: MAX_ORBS }, () => new THREE.Vector4());
  const arcs = Array.from({ length: MAX_ORBS }, () => new THREE.Vector4());
  const ticks = Array.from({ length: MAX_ORBS }, () => new THREE.Vector4());
  const bars = new Array<number>(MAX_ORBS * MAX_BARS * 2).fill(0);
  const page = new THREE.Vector2();
  const origin = new THREE.Vector2();
  const barShape = new THREE.Vector4();
  const uniforms: Record<string, { value: unknown }> = { uSheet: { value: null }, uPage: { value: page }, uOrigin: { value: origin }, uOrbs: { value: orbs }, uArcs: { value: arcs }, uTicks: { value: ticks }, uBars: { value: bars }, uBarShape: { value: barShape }, uCount: { value: 0 }, uCenter: { value: 0 }, uBlend: { value: 0 }, uLanding: { value: false } };
  for (const name of ["uRatio", "uScale", "uUnit", "uDay", "uOpacity", "uMagnify", "uIor", "uDispersion", "uInkAmount", "uGlass", "uSolid", "uAmbient", "uReflect", "uHeight", "uBow", "uReach", "uSoft", "uGather", "uFringe", "uBand", "uStrength", "uFalloff", "uHaze", "uSpill", "uBounce", "uShadow", "uWeight", "uReticle", "uArcCount", "uRings", "uDash", "uTickCount", "uOver", "uVignette", "uLineOpacity"]) uniforms[name] = { value: 1 };
  for (const name of ["uPaper", "uCharts", "uAccent", "uBody", "uInk", "uLamp", "uLampColor", "uArcColor", "uTickColor", "uBarColor", "uCenterColor", "uOverColor"]) uniforms[name] = { value: new THREE.Vector3() };
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment, uniforms, depthTest: false });
  const geometry = new THREE.PlaneGeometry(2, 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  const eye = new THREE.Camera();
  const textures = new Map<Sheet, THREE.CanvasTexture>();
  let [before, pace, eased, fine] = [performance.now(), 16.7, 0, 1];
  let size = { width: 0, height: 0 };

  const textureOf = (sheet: Sheet) => {
    let texture = textures.get(sheet);
    if (!texture) {
      texture = new THREE.CanvasTexture(sheet.canvas);
      texture.flipY = false;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    } else textures.delete(sheet);
    textures.set(sheet, texture);
    for (const [old, stale] of textures) {
      if (textures.size <= TEXTURES) break;
      stale.dispose();
      textures.delete(old);
    }
    return texture;
  };

  return {
    begin(width: number, height: number, clear: string) {
      // Where it cannot keep up, a little less fine.
      const now = performance.now();
      const took = now - before;
      before = now;
      if (took < 120) pace += (took - pace) * 0.04;
      if (pace > 18.2 && now - eased > 1200 && fine > 0.6) {
        fine -= 0.1;
        eased = now;
        pace = 16.7;
      }
      const ratio = Math.max(1, Math.min(devicePixelRatio, 2) * fine);
      if (size.width !== width || size.height !== height || renderer.getPixelRatio() !== ratio) {
        renderer.setPixelRatio(ratio);
        renderer.setSize(width, height, false);
        size = { width, height };
      }
      renderer.setScissorTest(false);
      renderer.setClearColor(clear, 1);
      renderer.clear();
      renderer.setScissorTest(true);
    },
    draw(frame: Frame, s: Settings, sheet: Sheet, list: Drawn[], scale: number, unit: number, landing: boolean) {
      const below = size.height - frame.y - frame.height;
      if (below > size.height || frame.y > size.height) return;
      renderer.setViewport(frame.x, below, frame.width, frame.height);
      renderer.setScissor(frame.x, below, frame.width, frame.height);
      const ratio = renderer.getPixelRatio();
      page.set(frame.width, frame.height);
      origin.set(frame.x * ratio, below * ratio);
      const { colors: c, shape: f, type: t, page: p, glass: g, lamp: l } = s;
      const numbers = {
        uRatio: ratio, uScale: scale, uUnit: unit, uDay: p.lightMode ? 1 : 0, uOpacity: t.strength,
        uMagnify: t.magnify, uIor: t.bend, uDispersion: t.dispersion, uInkAmount: t.ink,
        uGlass: g.glass, uSolid: g.solid, uAmbient: g.ambient, uReflect: g.reflection, uHeight: g.poolHeight, uBow: g.poolBow, uReach: g.poolReach, uSoft: g.poolSoftness, uGather: g.poolGather, uFringe: g.fringe, uBand: g.band,
        uStrength: l.strength, uFalloff: l.falloff, uHaze: l.haze, uSpill: l.spill * g.glass, uBounce: l.bounce, uShadow: l.shadow * g.glass,
        uWeight: f.weight, uReticle: f.size, uArcCount: Math.round(f.arcCount), uRings: Math.round(f.rings), uDash: Math.round(f.dashes), uTickCount: Math.round(f.tickCount),
        uVignette: t.vignette, uOver: c.overTypeAmount, uLineOpacity: c.opacity,
        uCenter: Math.max(0, CENTERS.indexOf(f.center)), uBlend: Math.max(0, BLENDS.indexOf(c.blend)), uCount: list.length,
      };
      for (const [name, value] of Object.entries(numbers)) uniforms[name].value = value;
      const tones = { uPaper: p.page, uCharts: p.type, uAccent: p.accent, uBody: g.body, uInk: g.typeInside, uLampColor: l.color, uArcColor: c.arcs, uTickColor: c.ticks, uBarColor: c.bars, uCenterColor: c.center, uOverColor: c.overType };
      for (const [name, value] of Object.entries(tones)) (uniforms[name].value as THREE.Vector3).fromArray(channels(value));
      (uniforms.uLamp.value as THREE.Vector3).set(l.x * unit, l.y * unit, l.z * unit);
      barShape.set(f.barFrom, f.barGap, 0, Math.round(f.barCount));
      uniforms.uLanding.value = landing;
      uniforms.uSheet.value = textureOf(sheet);
      list.forEach((orb, i) => {
        orbs[i].set(orb.x, orb.y, orb.radius, 0);
        arcs[i].fromArray(orb.arcs);
        ticks[i].fromArray(orb.ticks);
        for (let b = 0; b < MAX_BARS * 2; b++) bars[i * MAX_BARS * 2 + b] = orb.bars[b];
      });
      renderer.render(scene, eye);
    },
    destroy() {
      for (const texture of textures.values()) texture.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
