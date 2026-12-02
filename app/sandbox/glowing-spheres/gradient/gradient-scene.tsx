"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { createDialRoot } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import { createDialColorSetter } from "../../hospital/gradient/dial-color";
import { modelHeight } from "../../sphero-model";
import { createPeerReflectionState, patternModeToIndex } from "../dipping-material";
import { createStageSystem, floorSurfaceToIndex } from "../floor-surface";
import { createGlassStudioEnvironment } from "../glass-environment";
import { characterCount, createCharacter, lineupHalfWidth } from "./characters";
import { mountGradientControls } from "./gradient-controls";
import styles from "./gradient.module.css";

const FOV = 26;
const CLICK_SLOP = 6;

export default function GradientScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    } catch {
      errorRef.current!.hidden = false;
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.VSMShadowMap;

    const scene = new THREE.Scene();
    const background = new THREE.Color();
    scene.background = background;
    const setDialColor = createDialColorSetter();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const environment = createGlassStudioEnvironment(pmrem);
    const peers = createPeerReflectionState();
    const stage = createStageSystem(peers);
    stage.openFloor.visible = false;
    stage.setShelfDimensions(220, 24, 0, -5.6);
    scene.add(stage.openFloor, stage.shelfGroup);

    const key = new THREE.DirectionalLight("#fff8f0");
    key.position.set(-5.5, 13.5, 8.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 2, far: 36 });
    key.shadow.radius = 6;
    key.shadow.blurSamples = 14;
    key.shadow.bias = -0.0005;
    const hemisphere = new THREE.HemisphereLight("#d8e2f0", "#222029");
    const rim = new THREE.DirectionalLight("#e6ecf5");
    rim.position.set(2, 2.5, 14);
    scene.add(key, hemisphere, rim);

    const geometry = new THREE.SphereGeometry(1, 96, 64);
    const characters = Array.from({ length: characterCount }, (_, index) =>
      createCharacter(index, geometry, environment.texture, peers));
    for (const character of characters) scene.add(character.group);

    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
    const orbit = new OrbitControls(camera, canvas);
    orbit.target.set(0, modelHeight * 0.5, 0);
    camera.position.set(0, modelHeight * 0.5 + 1.7, 18);
    orbit.enablePan = false;
    orbit.enableZoom = false;
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.06;
    orbit.minPolarAngle = Math.PI * 0.3;
    orbit.maxPolarAngle = Math.PI * 0.5;
    orbit.minAzimuthAngle = -Math.PI * 0.28;
    orbit.maxAzimuthAngle = Math.PI * 0.28;

    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(renderer, target);
    const renderPass = new RenderPass(scene, camera);
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.12, 0.42, 0.78);
    const output = new OutputPass();
    composer.addPass(renderPass);
    composer.addPass(bloom);
    composer.addPass(output);

    const dials = mountGradientControls(() => apply());
    const dialRoot = createDialRoot({ versions: "menu", theme: "dark", defaultOpen: false });
    const page = canvas.closest("main")!;
    const pattern = patternModeToIndex("Rich gradient");
    const { uniforms: floor } = stage;

    function apply() {
      const g = dials.gradient;
      const s = dials.scene;
      setDialColor(background, s.backgroundColor);
      const luminance = 0.2126 * background.r + 0.7152 * background.g + 0.0722 * background.b;
      const light = luminance > 0.36;
      page.dataset.backdrop = light ? "light" : "dark";
      page.style.backgroundColor = `#${background.getHexString()}`;
      dialRoot.element.dataset.theme = light ? "light" : "dark";

      key.intensity = (light ? 1.35 : 0.72) * (0.35 + 0.65 * s.ambientLight);
      hemisphere.intensity = (light ? 0.68 : 0.24) * (0.25 + 0.85 * s.ambientLight);
      rim.intensity = (light ? 0.55 : 0.42) * (0.35 + 0.65 * s.ambientLight);
      bloom.enabled = !light && s.bloomStrength > 0;
      bloom.strength = s.bloomStrength;

      floor.uSurfaceMode.value = floorSurfaceToIndex("Smoked glass");
      floor.uIsShelf.value = 1;
      floor.uFloorColor.value.copy(background);
      if (light) floor.uFloorColor.value.multiplyScalar(0.94);
      else floor.uFloorColor.value.offsetHSL(0, 0, 0.045);
      floor.uBackgroundColor.value.copy(background);
      floor.uAmbientFill.value = s.ambientLight;
      floor.uFloorLight.value = s.floorLight;
      floor.uFloorReflections.value = s.floorReflections;
      floor.uPatternMode.value = pattern;

      const surfaces = [floor, ...characters.flatMap(({ materials }) => materials.map(({ uniforms }) => uniforms))];
      for (const u of surfaces) {
        u.uGradientEase.value.set(...g.ease);
        u.uGradientStops.value.set(g.stop1, g.stop2, g.midpointBlend, g.chromaRichness);
        u.uGradientStyle.value.set(g.crownGlow, g.gradientShift, g.headLift, g.tiltSpread);
        u.uGlow.value = s.glow;
        u.uWarmth.value = s.bulbWarmth;
      }

      const cool = s.bulbWarmth < 0.4;
      const warmth = new THREE.Color(cool ? "#b8dcff" : "#ff9b38");
      const warmthMix = cool ? ((0.4 - s.bulbWarmth) / 0.4) * 0.34 : ((s.bulbWarmth - 0.4) / 0.6) * 0.42;
      characters.forEach(({ materials, light: lamp, palette }, index) => {
        for (const { uniforms, material } of materials) {
          uniforms.uPeerReflection.value = s.sphereReflections;
          uniforms.uSceneBg.value.copy(background);
          uniforms.uBgLuminance.value = luminance;
          material.envMapIntensity = light ? 1.5 : 1.35;
        }
        lamp.color.set(palette.lightColor).lerp(warmth, warmthMix);
        lamp.intensity = 7.5 * s.floorLight * (light ? 0.55 : 0.9) * (0.45 + 0.55 * s.glow);
        floor.uPeerLightColors.value[index].set(palette.lightColor).lerp(warmth, warmthMix * 0.7);
      });
      wake();
    }

    let frame = 0;
    let previous = 0;
    let time = 0;
    // Gaze, spins and orbit damping all finish within this window, so a paused scene can stop drawing.
    let awakeUntil = 0;
    let gazeTarget: THREE.Vector3 | null = null;

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      const { playing, sway, gaze } = dials.scene;
      if (playing) time += dt;
      for (const character of characters) {
        character.step(time, dt, gazeTarget, gaze, sway);
        for (const { uniforms } of character.materials) uniforms.uPatternTime.value = time;
      }
      floor.uPatternTime.value = time;
      orbit.update();
      composer.render();
      frame = !document.hidden && (playing || now < awakeUntil) ? requestAnimationFrame(draw) : 0;
    };

    function wake() {
      awakeUntil = performance.now() + 2400;
      if (frame || document.hidden) return;
      previous = performance.now();
      frame = requestAnimationFrame(draw);
    }

    const resize = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      // Step back until the whole line fits, keeping the visitor's orbit angle.
      const tangent = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
      const distance = Math.max(13.5, (lineupHalfWidth + 1.1) / (tangent * camera.aspect) + 1.2);
      camera.position.sub(orbit.target).setLength(distance).add(orbit.target);
      orbit.update();
      renderer.setSize(width, height, false);
      composer.setPixelRatio(Math.min(devicePixelRatio, 2));
      composer.setSize(width, height);
      composer.render();
      wake();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const ray = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const gazePlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -2.5);
    const gazePoint = new THREE.Vector3();
    const aim = ({ clientX, clientY }: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      pointer.set(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2);
      ray.setFromCamera(pointer, camera);
    };
    let pressX = 0;
    let pressY = 0;
    const onMove = (event: PointerEvent) => {
      aim(event);
      gazeTarget = ray.ray.intersectPlane(gazePlane, gazePoint);
      wake();
    };
    const onLeave = () => {
      gazeTarget = null;
      wake();
    };
    const onDown = ({ clientX, clientY }: PointerEvent) => {
      pressX = clientX;
      pressY = clientY;
      wake();
    };
    const onUp = (event: PointerEvent) => {
      if (Math.hypot(event.clientX - pressX, event.clientY - pressY) > CLICK_SLOP) return;
      aim(event);
      const hit = ray.intersectObjects(characters.map(({ group }) => group))[0];
      if (!hit) return;
      characters[hit.object.userData.character].spin();
      wake();
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointerup", onUp);
    document.addEventListener("visibilitychange", wake);

    for (const character of characters) character.step(0, 0, null, 0, dials.scene.sway);
    apply();
    resize();

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      document.removeEventListener("visibilitychange", wake);
      observer.disconnect();
      dials.destroy();
      dialRoot.destroy();
      orbit.dispose();
      for (const character of characters) character.dispose();
      geometry.dispose();
      stage.dispose();
      key.shadow.dispose();
      environment.dispose();
      pmrem.dispose();
      bloom.dispose();
      output.dispose();
      target.dispose();
      composer.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        role="img"
        aria-label="Five glowing gradient Spheros in green, pink, beige, orange and blue, lined up on a smoked glass shelf"
      />
      <p ref={errorRef} className={styles.error} hidden>
        Enable WebGL 2 to view the gradient Spheros.
      </p>
    </>
  );
}
