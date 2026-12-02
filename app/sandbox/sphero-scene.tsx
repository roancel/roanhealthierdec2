"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { mountFinishControls, mountLightingControls, mountMotionControls } from "./finish-controls";
import { createDialRoot } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import { createLightStudio } from "./light-studio";
import { createAluminumFinishes } from "./aluminum";
import { bodyRadius, createSphero, modelHeight } from "./sphero-model";
import { createSpheroMotion } from "./sphero-motion";
import styles from "./sandbox.module.css";

export default function SpheroScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    } catch {
      errorRef.current!.hidden = false;
      return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#080708");
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.VSMShadowMap;

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(220, 220),
      new THREE.MeshStandardMaterial({ color: "#57565d", roughness: 0.46, metalness: 0.23 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.material.shadowSide = THREE.BackSide;
    scene.add(floor);

    const backlight = new THREE.SpotLight(0xffe1bf, 235, 24, 0.85, 1);
    backlight.position.set(-1.9, 5.5, -3.15);
    backlight.target.position.set(0.1, 0.7, -0.7);
    backlight.castShadow = true;
    backlight.shadow.mapSize.set(512, 512);
    backlight.shadow.intensity = 0.86;
    backlight.shadow.radius = 17;
    backlight.shadow.blurSamples = 20;
    backlight.shadow.normalBias = 0.012;
    scene.add(backlight, backlight.target);

    // Capture the light bouncing off the actual floor before adding the model.
    // The metal can reflect that pool of light from every camera angle.
    const capture = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType });
    const probe = new THREE.CubeCamera(0.05, 100, capture);
    probe.position.y = bodyRadius;
    probe.update(renderer, scene);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const reflection = pmrem.fromCubemap(capture.texture);

    const studio = createLightStudio(pmrem, floor.geometry);
    studio.group.visible = false;
    scene.add(studio.group);

    const geometry = new THREE.SphereGeometry(1, 96, 64);
    geometry.computeTangents();
    const aluminum = createAluminumFinishes(reflection.texture);
    const headMaterial = new THREE.MeshStandardMaterial({ color: "#969696", roughness: 0.65, envMap: reflection.texture });
    const { body, head } = createSphero(geometry, aluminum.satin, headMaterial);
    for (const sphere of [body, head]) {
      sphere.castShadow = true;
      sphere.receiveShadow = true;
      scene.add(sphere);
    }

    // Motion updates the shadows; only light edits require a new floor capture.
    backlight.shadow.autoUpdate = false;
    backlight.shadow.needsUpdate = true;

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    const controls = new OrbitControls(camera, canvas);
    controls.target.y = modelHeight / 2;
    camera.position.set(0, controls.target.y + 1.0, 13.5);
    controls.enablePan = false;
    controls.minDistance = 3.5;
    controls.maxDistance = 56;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.update();

    const render = () => renderer.render(scene, camera);
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      camera.aspect = width / height;
      // Give the body horizontal breathing room on narrow screens.
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(0.306, 0.23 / camera.aspect)));
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      render();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    controls.addEventListener("change", render);
    resize();

    let lightingFrame = 0;
    let dialRoot: ReturnType<typeof createDialRoot> | undefined;
    let lightMode: boolean;
    const removeLighting = mountLightingControls(backlight, (useLight, shadows) => {
      if (lightMode !== useLight) {
        lightMode = useLight;
        canvas.closest("main")!.dataset.studio = useLight ? "light" : "dark";
        // Both versions use the stock DialKit theme for their backdrop.
        dialRoot?.destroy();
        dialRoot = createDialRoot({ versions: "menu", theme: useLight ? "light" : "dark" });
        scene.background = new THREE.Color(useLight ? "#fcfcfb" : "#080708");
        floor.visible = !useLight;
        studio.group.visible = useLight;
        const env = useLight ? studio.reflection.texture : reflection.texture;
        for (const material of [headMaterial, aluminum.satin, aluminum.brushed, aluminum.turned]) {
          material.envMap = env;
        }
      }
      backlight.shadow.radius = shadows?.softness ?? 17;
      if (shadows) {
        studio.cast.opacity = shadows.castStrength;
        studio.contact.material.opacity = shadows.contactStrength;
      }
      if (lightingFrame) return;
      lightingFrame = requestAnimationFrame(() => {
        lightingFrame = 0;
        if (!lightMode) {
          body.visible = head.visible = false;
          floor.receiveShadow = false;
          probe.update(renderer, scene);
          pmrem.fromCubemap(capture.texture, reflection);
          floor.receiveShadow = true;
          body.visible = head.visible = true;
        }
        backlight.shadow.needsUpdate = true;
        render();
      });
    });

    const removePanel = mountFinishControls(aluminum, (material) => {
      body.material = material;
      render();
    });

    const pose = createSpheroMotion(body, head);
    let elapsed = 0;
    let previousTime = 0;
    let motionFrame = 0;
    let playing = false;

    function animate(now: number) {
      elapsed += (now - previousTime) / 1000;
      previousTime = now;
      pose(elapsed);
      studio.contact.position.x = body.position.x;
      studio.contact.position.z = body.position.z;
      backlight.shadow.needsUpdate = true;
      render();
      motionFrame = requestAnimationFrame(animate);
    }

    function syncPlayback() {
      cancelAnimationFrame(motionFrame);
      if (playing && !document.hidden) {
        previousTime = performance.now();
        motionFrame = requestAnimationFrame(animate);
      }
    }

    const removeMotion = mountMotionControls((enabled) => {
      playing = enabled;
      syncPlayback();
    });
    document.addEventListener("visibilitychange", syncPlayback);

    return () => {
      document.removeEventListener("visibilitychange", syncPlayback);
      cancelAnimationFrame(motionFrame);
      removeMotion();
      cancelAnimationFrame(lightingFrame);
      removeLighting();
      observer.disconnect();
      controls.removeEventListener("change", render);
      controls.dispose();
      geometry.dispose();
      removePanel();
      dialRoot?.destroy();
      studio.dispose();
      aluminum.dispose();
      headMaterial.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      backlight.shadow.dispose();
      reflection.dispose();
      pmrem.dispose();
      capture.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className={styles.canvas} role="img" aria-label="A small matte gray sphere hovering above a larger aluminum sphere" />
      <p ref={errorRef} className={styles.error} hidden>Enable WebGL 2 to view the Sphero sandbox.</p>
    </>
  );
}
