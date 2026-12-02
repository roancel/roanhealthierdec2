"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { createDialRoot } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import { glassFragment, glassVertex } from "./glass-shader";
import { drawInk } from "./ink";
import { mountRingControls } from "./ring-controls";
import styles from "./glass-ring.module.css";

const COUNT = 8;
/** Glass thickness, as a fraction of the sphere radius. */
const WALL = 0.02;
/** The Figma frame, which fills the page at one Figma pixel per --u. */
const FRAME = { width: 1131, height: 1080 };

export default function GlassRingScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const page = canvas.closest("main")!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: false });
    } catch {
      errorRef.current!.hidden = false;
      return;
    }
    const ratio = Math.min(devicePixelRatio, 2);
    renderer.setPixelRatio(ratio);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);
    camera.position.z = 5;
    const inkCanvas = document.createElement("canvas");
    let ink = new THREE.CanvasTexture(inkCanvas);
    const resolution = new THREE.Vector2(1, 1);
    const geometry = new THREE.PlaneGeometry(1, 1);
    const shared = {
      uResolution: { value: resolution },
      uInk: { value: ink },
      uRadius: { value: 1 },
      uWall: { value: WALL },
      uIor: { value: 1.5 },
      uTextDepth: { value: 0 },
      uShading: { value: 0 },
      uEdgeInk: { value: 1 },
    };
    const spheres = Array.from({ length: COUNT }, (_, i) => {
      // Every bubble is blown a little differently: its cavity and its light lean their own way.
      const angle = i * 2.4 + 0.6;
      const material = new THREE.ShaderMaterial({
        vertexShader: glassVertex,
        fragmentShader: glassFragment,
        transparent: true,
        depthTest: false,
        uniforms: {
          ...shared,
          uSeed: { value: i * 1.7 },
          uScar: { value: i === 0 || i === 3 ? 1 : 0 },
          uCavity: { value: new THREE.Vector3() },
          uLean: { value: new THREE.Vector2(Math.cos(angle), Math.sin(angle)) },
        },
      });
      const mesh = new THREE.Mesh(geometry, material);
      scene.add(mesh);
      return { mesh, material, angle };
    });

    const dials = mountRingControls();
    const dialRoot = createDialRoot({ versions: "menu", theme: "light", defaultOpen: false });

    const layout = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      const s = dials.values;
      const unit = Math.min(width / FRAME.width, height / FRAME.height);
      // Circles of radius r on a ring of radius R, with neighbors exactly one gap apart.
      const chord = 2 * Math.sin(Math.PI / COUNT);
      const radius = ((s.ringSize / 2) * chord - s.gap) / (2 + chord);
      const ring = s.ringSize / 2 - radius;
      shared.uRadius.value = radius * unit;
      shared.uIor.value = s.refraction;
      shared.uTextDepth.value = s.textDepth;
      shared.uShading.value = s.shading;
      shared.uEdgeInk.value = s.edgeInk;
      spheres.forEach(({ mesh, material, angle }, i) => {
        const a = Math.PI / 2 - (i / COUNT) * Math.PI * 2 - THREE.MathUtils.degToRad(s.rotation);
        mesh.position.set((ring * Math.cos(a) + 0.5) * unit, (ring * Math.sin(a) - 0.5) * unit, 0);
        mesh.scale.setScalar(radius * unit * 2.04);
        const lean = WALL * s.unevenness * (0.75 + 0.25 * Math.sin(i * 3.1));
        material.uniforms.uCavity.value.set(Math.cos(angle) * lean, Math.sin(angle) * lean, 0);
      });
      camera.left = -width / 2;
      camera.right = width / 2;
      camera.top = height / 2;
      camera.bottom = -height / 2;
      camera.updateProjectionMatrix();
      resolution.set(width, height);
      renderer.render(scene, camera);
    };
    const redraw = () => {
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      drawInk(inkCanvas, page, ratio);
      // Textures cannot change size once uploaded, so each redraw gets a new one.
      ink.dispose();
      ink = new THREE.CanvasTexture(inkCanvas);
      ink.generateMipmaps = false;
      ink.minFilter = THREE.LinearFilter;
      shared.uInk.value = ink;
      layout();
    };

    const observer = new ResizeObserver(redraw);
    observer.observe(canvas);
    const unsubscribe = dials.subscribe(layout);
    let live = true;
    document.fonts.ready.then(() => live && redraw());
    const images = [...page.querySelectorAll<HTMLImageElement>("img[data-ink]")];
    for (const image of images) image.addEventListener("load", redraw);
    // Button hovers fade, so follow them through for the part seen in the glass.
    page.addEventListener("transitionend", redraw);

    return () => {
      live = false;
      observer.disconnect();
      unsubscribe();
      for (const image of images) image.removeEventListener("load", redraw);
      page.removeEventListener("transitionend", redraw);
      dials.destroy();
      dialRoot.destroy();
      for (const { material } of spheres) material.dispose();
      geometry.dispose();
      ink.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className={styles.canvas} role="img" aria-label="Eight clear glass spheres in a ring" />
      <p ref={errorRef} className={styles.error} hidden>
        Enable WebGL 2 to view the glass ring.
      </p>
    </>
  );
}
