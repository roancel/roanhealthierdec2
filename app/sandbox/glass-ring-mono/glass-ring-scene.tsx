"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { createDialRoot } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import { MAX_COUNT, glassFragment, glassVertex } from "./glass-shader";
import { drawInk } from "./ink";
import { mountRingControls } from "./ring-controls";
import styles from "./glass-ring.module.css";

/** Glass thickness, as a fraction of the sphere radius. */
const WALL = 0.02;
/** The Figma frame, which fills the page at one Figma pixel per --u. */
const FRAME = { width: 1131, height: 1080 };
/** A long lens: enough perspective to read as space, little enough to keep the circles round. */
const FOV = 14;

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
    const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 1);
    const inkCanvas = document.createElement("canvas");
    let ink = new THREE.CanvasTexture(inkCanvas);
    // Only marks out which pixels each sphere covers; the shader finds the exact surface.
    const geometry = new THREE.IcosahedronGeometry(1.06, 4);
    const centers = Array.from({ length: MAX_COUNT }, () => new THREE.Vector3());
    const spins = centers.map((_, i) => new THREE.Matrix3().setFromMatrix4(
      new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i * 1.9, i * 2.7 + 0.4, i * 0.8)),
    ));
    const shared = {
      uRadius: { value: 1 },
      uWall: { value: WALL },
      uIor: { value: 1.5 },
      uRipple: { value: 0 },
      uInkPlane: { value: -1 },
      uBacklight: { value: 1 },
      uCenters: { value: centers },
      uCount: { value: 1 },
      uReach: { value: 1 },
      uSpins: { value: spins },
      uView: { value: new THREE.Matrix4() },
      uInk: { value: ink },
    };
    const spheres = centers.map((_, i) => {
      const material = new THREE.ShaderMaterial({
        vertexShader: glassVertex,
        fragmentShader: glassFragment,
        transparent: true,
        depthTest: false,
        uniforms: { ...shared, uIndex: { value: i } },
      });
      const mesh = new THREE.Mesh(geometry, material);
      scene.add(mesh);
      return { mesh, material };
    });

    const dials = mountRingControls();
    const dialRoot = createDialRoot({ versions: "menu", theme: "light", defaultOpen: false });

    const pose = new THREE.Euler();
    const axis = new THREE.Vector3();
    const layout = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      const s = dials.values;
      const unit = Math.min(width / FRAME.width, height / FRAME.height);
      // Circles of radius r on a ring of radius R, with neighbors exactly one gap apart.
      const chord = 2 * Math.sin(Math.PI / s.circles);
      const radius = ((s.ringSize / 2) * chord - s.gap) / (2 + chord);
      const ring = s.ringSize / 2 - radius;
      const size = radius * unit;
      shared.uRadius.value = size;
      shared.uCount.value = s.circles;
      shared.uReach.value = ring / radius + 1;
      shared.uIor.value = s.refraction;
      shared.uRipple.value = s.ripple;
      shared.uBacklight.value = s.backlight;

      // The plane through the ring's middle maps one unit to one CSS pixel.
      const distance = height / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
      const reach = (ring + radius) * unit;
      camera.aspect = width / height;
      camera.near = distance - reach * 2;
      camera.far = distance + reach * 2;
      camera.position.z = distance;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      shared.uView.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);

      pose.set(THREE.MathUtils.degToRad(s.tilt), THREE.MathUtils.degToRad(s.turn), -THREE.MathUtils.degToRad(s.rotation), "YXZ");
      axis.set(0, 0, 1).applyEuler(pose);
      // The page hangs just behind the rearmost sphere.
      const back = (ring / radius) * Math.sqrt(Math.max(0, 1 - axis.z * axis.z));
      shared.uInkPlane.value = -(back + 1 + s.textDepth);
      spheres.forEach(({ mesh }, i) => {
        mesh.visible = i < s.circles;
        if (!mesh.visible) return;
        const a = Math.PI / 2 - (i / s.circles) * Math.PI * 2;
        mesh.position.set(Math.cos(a), Math.sin(a), 0).applyEuler(pose).multiplyScalar(ring * unit);
        mesh.position.x += 0.5 * unit;
        mesh.position.y -= 0.5 * unit;
        mesh.scale.setScalar(size);
        centers[i].copy(mesh.position).divideScalar(size);
      });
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
      <canvas ref={canvasRef} className={styles.canvas} role="img" aria-label="Clear glass spheres in a ring" />
      <p ref={errorRef} className={styles.error} hidden>
        Enable WebGL 2 to view the glass ring.
      </p>
    </>
  );
}
