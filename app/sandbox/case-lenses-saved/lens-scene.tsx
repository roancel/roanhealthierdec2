"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { createDialRoot } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import { framePlane } from "./frame-plane";
import { createLiveNumbers } from "./live-numbers";
import { mountLensControls } from "./lens-controls";
import { placeLenses } from "./lens-paths";
import { CHART_POINTS, MAX_LENSES, MAX_SPOTS, lensFragment, lensVertex, planeFragment, planeVertex } from "./lens-shader";
import { printSheet } from "./print-sheet";
import { createAdaptiveQuality } from "./quality";
import { LOOP, marks, traceAt } from "./timeline";
import styles from "./case-lenses.module.css";

const FONTS = ['400 17px "ABC Diatype"', '700 17px "ABC Diatype"', '400 11px "ABC Diatype Mono"', '500 11px "ABC Diatype Mono"'];
/** A moment with the graph traced and the trials marked, for those who would rather it held still. */
const STILL = 8;

export default function LensScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const stage = canvas.closest("main")!;
    const sheet = stage.querySelector<HTMLElement>("[data-sheet]")!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    } catch {
      errorRef.current!.hidden = false;
      return;
    }
    renderer.setClearColor(0xffffff, 1);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 1, 1, 10);
    const size = { width: 1304, height: 800 };
    const chart = Array.from({ length: CHART_POINTS }, () => new THREE.Vector2());
    const spots = Array.from({ length: MAX_SPOTS }, () => new THREE.Vector4());
    const slots = Array.from({ length: MAX_SPOTS }, () => new THREE.Vector4());
    let numbers: ReturnType<typeof createLiveNumbers> | null = null;
    const shared = {
      uSheet: { value: null as THREE.Texture | null },
      uOrder: { value: null as THREE.Texture | null },
      uSheetSize: { value: new THREE.Vector2(size.width, size.height) },
      uTime: { value: 0 },
      uMarks: { value: 1 },
      uLive: { value: null as THREE.Texture | null },
      uSpotCount: { value: 0 },
      uSpots: { value: spots },
      uSlots: { value: slots },
      uVignette: { value: 1 },
      uSoftness: { value: 0.5 },
      uChart: { value: chart },
      uHead: { value: 0 },
      uTail: { value: 0 },
      uPulse: { value: 0 },
    };
    const places = Array.from({ length: MAX_LENSES }, () => new THREE.Vector4());
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: planeVertex,
        fragmentShader: planeFragment,
        depthTest: false,
        uniforms: {
          ...shared, uCount: { value: 0 }, uPlaces: { value: places },
          uShadow: { value: 0 },
        },
      }),
    );
    plane.frustumCulled = false;
    plane.renderOrder = -1e6;
    scene.add(plane);
    const glass = {
      uIor: { value: 1.5 }, uDispersion: { value: 0 }, uShine: { value: 1 }, uRim: { value: 1 },
      uHeight: { value: 0.3 }, uEye: { value: new THREE.Vector3() },
    };
    // Only marks out the pixels a lens may cover; the shader finds its surface.
    const block = new THREE.BoxGeometry(2.06, 2.06, 1);
    block.translate(0, 0, 0.5);
    const lenses = places.map(() => {
      const own = { uCenter: { value: new THREE.Vector2() }, uRadius: { value: 1 } };
      const mesh = new THREE.Mesh(block, new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: lensVertex,
        fragmentShader: lensFragment,
        transparent: true,
        depthTest: false,
        uniforms: { ...shared, ...glass, ...own },
      }));
      mesh.frustumCulled = false;
      scene.add(mesh);
      return { mesh, own };
    });

    const clock = { travelled: 0, time: 0, written: 0 };
    const { view, glass: glassDials, motion } = mountLensControls();
    const dialRoot = createDialRoot({ versions: "menu", theme: "light", defaultOpen: false });
    if (!motion.values.playing) clock.written = STILL;
    const quality = createAdaptiveQuality();

    const look = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      const v = view.values;
      const frame = framePlane(size, { width, height }, v);
      const turn = THREE.MathUtils.degToRad(v.turn);
      const forward = new THREE.Vector3(-Math.sin(turn), Math.cos(turn), 0);
      camera.fov = THREE.MathUtils.radToDeg(frame.fov);
      camera.aspect = width / height;
      camera.position.copy(forward).multiplyScalar(-frame.sin * frame.distance);
      camera.position.z = frame.cos * frame.distance;
      camera.up.copy(forward);
      camera.lookAt(0, 0, 0);
      camera.near = Math.max(1, frame.distance * 0.02);
      camera.far = frame.distance * 12;
      camera.setViewOffset(width, height, 0, frame.lift + v.rise * height, width, height);
      camera.updateMatrixWorld();
      glass.uEye.value.copy(camera.position);
      shared.uVignette.value = v.vignette;
      shared.uSoftness.value = v.softness;
      // The headline is centered in what is left above the plane.
      const top = height * (0.5 - v.rise) - (v.nearEdge * v.height * width) / 2;
      stage.style.setProperty("--above", `${Math.max(220, top)}px`);
    };

    const draw = () => {
      const g = glassDials.values;
      const placed = placeLenses(g.count, clock.travelled, clock.time, g.size, motion.values.sway, size);
      const u = plane.material.uniforms;
      u.uCount.value = g.count;
      u.uShadow.value = g.shadow;
      glass.uIor.value = g.refraction;
      glass.uDispersion.value = g.dispersion;
      glass.uShine.value = g.shine;
      glass.uRim.value = g.rim;
      glass.uHeight.value = g.dome;
      const time = clock.written % LOOP;
      const { head, tail } = traceAt(time, CHART_POINTS);
      shared.uTime.value = time;
      shared.uMarks.value = marks(time);
      shared.uHead.value = head;
      shared.uTail.value = tail;
      shared.uPulse.value = head >= CHART_POINTS - 1 ? (clock.time * 0.6) % 1 : 1;
      if (numbers?.update(clock.written)) shared.uLive.value!.needsUpdate = true;
      lenses.forEach(({ mesh, own }, i) => {
        const lens = placed[i];
        mesh.visible = Boolean(lens);
        if (!lens) return;
        places[i].set(lens.x, lens.y, lens.radius, 0);
        own.uCenter.value.set(lens.x, lens.y);
        mesh.position.set(lens.x, lens.y, 0);
        mesh.scale.set(lens.radius, lens.radius, lens.radius * g.dome * 1.04);
        own.uRadius.value = lens.radius;
        // Far ones first, so a near one stands in front.
        mesh.renderOrder = -mesh.position.distanceTo(camera.position);
      });
      renderer.render(scene, camera);
    };

    let live = true;
    const print = () => {
      // Enough to stay sharp where the plane comes close, within what graphics cards hold.
      const density = Math.min(4, renderer.capabilities.maxTextureSize / sheet.offsetWidth);
      const printed = printSheet(sheet, density);
      printed.points.forEach(({ x, y }, i) => chart[i]?.set(x, y));
      Object.assign(size, { width: printed.width, height: printed.height });
      shared.uSheetSize.value.set(size.width, size.height);
      plane.geometry.dispose();
      plane.geometry = new THREE.PlaneGeometry(size.width * 1.6, size.height * 1.6);
      const texture = new THREE.CanvasTexture(printed.canvas);
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      const order = new THREE.CanvasTexture(printed.order);
      order.minFilter = order.magFilter = THREE.NearestFilter;
      order.generateMipmaps = false;
      shared.uSheet.value = texture;
      shared.uOrder.value = order;
      numbers = createLiveNumbers(printed.spots, density);
      numbers.update(0);
      const live = new THREE.CanvasTexture(numbers.canvas);
      live.anisotropy = texture.anisotropy;
      shared.uLive.value = live;
      shared.uSpotCount.value = printed.spots.length;
      printed.spots.forEach((spot, i) => {
        // On the plane, y runs up from the middle; in the texture, up from the bottom.
        spots[i].set(spot.left - size.width / 2, size.height / 2 - spot.top - spot.height, spot.width, spot.height);
        const [left, top, width, height] = numbers!.place(i);
        slots[i].set(left, 1 - top - height, width, height);
      });
      look();
      draw();
    };
    Promise.all(FONTS.map((font) => document.fonts.load(font))).then(() => live && print());

    const setDensity = () => {
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * quality.level.display);
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    };
    const resize = () => {
      if (!canvas.clientWidth || !canvas.clientHeight) return;
      quality.reset();
      setDensity();
      look();
      draw();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const subscriptions = [
      view.subscribe(() => {
        look();
        draw();
      }),
      glassDials.subscribe(draw),
      motion.subscribe(draw),
    ];
    let previous = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      frame = requestAnimationFrame(tick);
      const elapsed = (now - previous) / 1000;
      const dt = Math.min(0.05, elapsed);
      previous = now;
      const m = motion.values;
      if (!m.playing || !shared.uSheet.value) return;
      clock.travelled += dt * m.speed;
      clock.time += dt;
      clock.written += dt * m.changes;
      // The first moments are loading, not drawing.
      if (elapsed < 0.25 && clock.time > 1 && quality.frame(elapsed)) setDensity();
      draw();
    });

    return () => {
      live = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      for (const unsubscribe of subscriptions) unsubscribe();
      for (const kit of [view, glassDials, motion]) kit.destroy();
      dialRoot.destroy();
      for (const { mesh } of lenses) mesh.material.dispose();
      block.dispose();
      plane.geometry.dispose();
      plane.material.dispose();
      shared.uSheet.value?.dispose();
      shared.uOrder.value?.dispose();
      shared.uLive.value?.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      <p ref={errorRef} className={styles.error} hidden>
        Enable WebGL 2 to view the case lenses.
      </p>
    </>
  );
}
