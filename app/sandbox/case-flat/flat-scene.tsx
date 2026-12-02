"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { createDialRoot } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import { createLiveNumbers } from "./live-numbers";
import { mountFlatControls } from "./flat-controls";
import { CHART_POINTS, MAX_SPOTS, planeFragment, planeVertex } from "./sheet-shader";
import { printSheet } from "./print-sheet";
import { LOOP, marks, traceAt } from "./timeline";
import styles from "./case-flat.module.css";

const FONTS = ['400 17px "ABC Diatype"', '700 17px "ABC Diatype"', '400 11px "ABC Diatype Mono"', '500 11px "ABC Diatype Mono"'];
/** A moment with the graph traced and the trials marked, for those who would rather it held still. */
const STILL = 8;

export default function FlatScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const sheet = canvas.closest("main")!.querySelector<HTMLElement>("[data-sheet]")!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    } catch {
      errorRef.current!.hidden = false;
      return;
    }
    renderer.setClearColor(0xffffff, 1);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);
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
      uChart: { value: chart },
      uHead: { value: 0 },
      uTail: { value: 0 },
      uPulse: { value: 0 },
    };
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: planeVertex,
        fragmentShader: planeFragment,
        depthTest: false,
        uniforms: {
          ...shared,
        },
      }),
    );
    plane.frustumCulled = false;
    plane.renderOrder = -1e6;
    scene.add(plane);
    const clock = { time: 0, written: 0 };
    const motion = mountFlatControls();
    const dialRoot = createDialRoot({ versions: "menu", theme: "light", defaultOpen: false });
    if (!motion.values.playing) clock.written = STILL;

    /** As large as the page allows, inside its margins. */
    const look = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      const scale = Math.min((width - 96) / size.width, (height - 96) / size.height);
      camera.left = -width / 2 / scale;
      camera.right = width / 2 / scale;
      camera.top = height / 2 / scale;
      camera.bottom = -height / 2 / scale;
      camera.position.z = 5;
      camera.updateProjectionMatrix();
    };

    const draw = () => {
      const time = clock.written % LOOP;
      const { head, tail } = traceAt(time, CHART_POINTS);
      shared.uTime.value = time;
      shared.uMarks.value = marks(time);
      shared.uHead.value = head;
      shared.uTail.value = tail;
      shared.uPulse.value = head >= CHART_POINTS - 1 ? (clock.time * 0.6) % 1 : 1;
      if (numbers?.update(clock.written)) shared.uLive.value!.needsUpdate = true;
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
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    };
    const resize = () => {
      if (!canvas.clientWidth || !canvas.clientHeight) return;
      setDensity();
      look();
      draw();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const subscriptions = [
      motion.subscribe(draw),
    ];
    let previous = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      const m = motion.values;
      if (!m.playing || !shared.uSheet.value) return;
      clock.time += dt;
      clock.written += dt * m.changes;
      draw();
    });

    return () => {
      live = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      for (const unsubscribe of subscriptions) unsubscribe();
      motion.destroy();
      dialRoot.destroy();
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
        Enable WebGL 2 to view the case chart.
      </p>
    </>
  );
}
