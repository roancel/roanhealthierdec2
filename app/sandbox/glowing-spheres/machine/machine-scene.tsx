"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { createDialRoot } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import { createDialColorSetter } from "../../hospital/gradient/dial-color";
import { createPeerReflectionState, patternModeToIndex } from "../dipping-material";
import { createStageSystem, floorSurfaceToIndex } from "../floor-surface";
import { createGlassStudioEnvironment } from "../glass-environment";
import { mountMachineControls } from "./controls";
import { createMachine } from "./machine";
import { createMachineMaterials, createProductEnvironment } from "./materials";
import { createRiders } from "./riders";
import { createSimulation } from "./simulation";
import styles from "../gradient/gradient.module.css";

const FOV = 24;

export default function MachineScene() {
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
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const background = new THREE.Color();
    scene.background = background;
    const setColor = createDialColorSetter();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = createProductEnvironment(pmrem);
    const lampRoom = createGlassStudioEnvironment(pmrem);
    scene.environment = room.texture;

    const peers = createPeerReflectionState();
    const stage = createStageSystem(peers);
    stage.shelfGroup.visible = false;
    const shadowMaterial = new THREE.ShadowMaterial();
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), shadowMaterial);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.01;
    shadow.receiveShadow = true;
    scene.add(stage.openFloor, shadow);

    const key = new THREE.DirectionalLight("#fffaf2");
    key.position.set(-9, 30, 18);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 2, far: 70 });
    key.shadow.radius = 5;
    key.shadow.normalBias = 0.03;
    scene.add(key);

    const simulation = createSimulation();
    const materials = createMachineMaterials();
    const machine = createMachine(simulation, materials);
    scene.add(machine.group);
    const geometry = new THREE.SphereGeometry(1, 96, 64);
    const riders = createRiders(simulation, geometry, lampRoom.texture, peers);
    for (const { group } of riders) scene.add(group);

    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 400);
    const orbit = new OrbitControls(camera, canvas);
    orbit.target.set(-0.8, 6.6, 0);
    orbit.enablePan = false;
    orbit.enableDamping = true;
    orbit.minDistance = 10;
    orbit.maxDistance = 160;
    orbit.maxPolarAngle = Math.PI / 2 - 0.03;
    camera.position.copy(orbit.target).add(new THREE.Vector3(0.62, 0.62, 1));

    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(renderer, target);
    const output = new OutputPass();
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(output);

    const dials = mountMachineControls();
    const dialRoot = createDialRoot({ versions: "menu", theme: "light", defaultOpen: false });
    const page = canvas.closest("main")!;
    const { uniforms: floor } = stage;

    function apply() {
      const m = dials.metal.values;
      const g = dials.glass.values;
      const s = dials.scene.values;
      setColor(materials.chrome.color, m.chromeColor);
      materials.chrome.roughness = m.chromeRoughness;
      setColor(materials.aluminum.color, m.aluminumColor);
      materials.aluminum.roughness = m.aluminumRoughness;
      materials.aluminum.bumpScale = m.aluminumGrain;

      setColor(materials.glass.color, g.tint);
      setColor(materials.glass.attenuationColor, g.depthColor);
      materials.glass.attenuationDistance = g.depth;
      materials.glass.roughness = g.frost;
      materials.glass.transmission = g.transmission;
      materials.glass.thickness = g.thickness;
      materials.glass.clearcoat = g.gloss;

      setColor(background, s.backgroundColor);
      const luminance = 0.2126 * background.r + 0.7152 * background.g + 0.0722 * background.b;
      const light = luminance > 0.36;
      page.dataset.backdrop = light ? "light" : "dark";
      page.style.backgroundColor = `#${background.getHexString()}`;
      dialRoot.element.dataset.theme = light ? "light" : "dark";
      scene.environmentIntensity = s.studioLight;
      key.intensity = s.keyLight;
      shadowMaterial.opacity = s.shadow;

      floor.uSurfaceMode.value = floorSurfaceToIndex("Smoked glass");
      floor.uFloorColor.value.copy(background);
      floor.uBackgroundColor.value.copy(background);
      floor.uFogDensity.value = 0.016;
      floor.uFloorReflections.value = s.floorReflections;
      floor.uFloorLight.value = 0.4;
      floor.uPatternMode.value = patternModeToIndex("Rich gradient");
      floor.uGlow.value = s.sphereGlow;
      riders.forEach(({ palette, materials: skins }, index) => {
        floor.uPeerLightColors.value[index].set(palette.lightColor);
        for (const { uniforms, material } of skins) {
          uniforms.uGlow.value = s.sphereGlow;
          uniforms.uSceneBg.value.copy(background);
          uniforms.uBgLuminance.value = luminance;
          material.envMapIntensity = light ? 1.5 : 1.35;
        }
      });
    }
    const unsubscribe = dials.kits.map((kit) => kit.subscribe(apply));
    apply();

    let time = 0;
    let previous = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      const { playing, speed } = dials.scene.values;
      const step = playing ? dt * speed : 0;
      time += step;
      simulation.advance(step, dials.balance.values);
      machine.sync();
      for (const rider of riders) {
        rider.step(step);
        for (const { uniforms } of rider.materials) uniforms.uPatternTime.value = time;
      }
      floor.uPatternTime.value = time;
      orbit.update();
      composer.render();
      frame = requestAnimationFrame(draw);
    };
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      // Frame the whole machine while keeping the visitor's orbit angle.
      const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
      const distance = Math.max(12 / half, 14 / (half * camera.aspect)) + 4;
      camera.position.sub(orbit.target).setLength(distance).add(orbit.target);
      renderer.setSize(width, height, false);
      composer.setPixelRatio(Math.min(devicePixelRatio, 2));
      composer.setSize(width, height);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      for (const stop of unsubscribe) stop();
      for (const kit of dials.kits) kit.destroy();
      dialRoot.destroy();
      orbit.dispose();
      machine.dispose();
      materials.dispose();
      for (const { materials: skins } of riders) for (const skin of skins) skin.dispose();
      geometry.dispose();
      shadow.geometry.dispose();
      shadowMaterial.dispose();
      stage.dispose();
      key.shadow.dispose();
      room.dispose();
      lampRoom.dispose();
      pmrem.dispose();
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
        aria-label="Glowing gradient Spheros rolling through a machine of chrome rails, frosted glass and sandblasted aluminum"
      />
      <p ref={errorRef} className={styles.error} hidden>
        Enable WebGL 2 to view the Sphero machine.
      </p>
    </>
  );
}
