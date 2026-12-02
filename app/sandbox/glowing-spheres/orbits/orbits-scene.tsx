"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createDialRoot } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import { createDialColorSetter } from "../../hospital/gradient/dial-color";
import { createPeerReflectionState } from "../dipping-material";
import { createGlassStudioEnvironment } from "../glass-environment";
import { createProductEnvironment } from "../machine/materials";
import { createRiders } from "../machine/riders";
import { frameRing } from "./framing";
import { mountOrbitControls } from "./orbit-controls";
import { createCenter } from "./center";
import { createOrbits, HALF_GAUGE, RAIL_DROP, RAIL_RADIUS, SIZE } from "./orbit-simulation";
import { CHIP_COUNT, createTrail, TRAILS } from "./trails";
import styles from "../glowing-spheres.module.css";
import orbitStyles from "./orbits.module.css";

const FOV = 24;
const CENTER_SIZE = 1;

export default function OrbitsScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const trailRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      // Transparent, so the page color runs unbroken behind the scene and into the section below.
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      errorRef.current!.hidden = false;
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.VSMShadowMap;

    const scene = new THREE.Scene();
    const background = new THREE.Color();
    const setColor = createDialColorSetter();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = createProductEnvironment(pmrem);
    const lampRoom = createGlassStudioEnvironment(pmrem);
    scene.environment = room.texture;

    const key = new THREE.DirectionalLight("#fffaf2");
    key.position.set(-4, 26, 7);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 2, far: 50 });
    key.shadow.radius = 9;
    key.shadow.blurSamples = 16;
    key.shadow.normalBias = 0.03;
    scene.add(key);

    const orbits = createOrbits();
    const chrome = new THREE.MeshStandardMaterial({ metalness: 1 });
    // Two bare, complete rails per ring.
    const tracks = orbits.rings.map(({ radius }) => {
      const track = new THREE.Group();
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(
          new THREE.TorusGeometry(radius + side * HALF_GAUGE, RAIL_RADIUS, 32, 320),
          chrome,
        );
        rail.rotation.x = Math.PI / 2;
        rail.position.y = -RAIL_DROP;
        rail.castShadow = rail.receiveShadow = true;
        track.add(rail);
      }
      scene.add(track);
      return track;
    });

    const geometry = new THREE.SphereGeometry(1, 96, 64);
    const peers = createPeerReflectionState();
    const riders = createRiders(orbits, geometry, lampRoom.texture, peers, ["orange", "blue"], [SIZE, SIZE]);
    const center = createCenter(geometry, peers, riders.length, CENTER_SIZE);
    scene.add(center.group);
    for (const { group } of riders) scene.add(group);

    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 300);
    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 0, 0);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.enableDamping = true;
    controls.minPolarAngle = Math.PI * 0.2;
    controls.maxPolarAngle = Math.PI * 0.52;
    camera.position.set(0, 0.5, 1);
    // OrbitControls blocks touch scrolling; let vertical swipes move the page.
    canvas.style.touchAction = "pan-y";

    const dials = mountOrbitControls();
    const dialRoot = createDialRoot({ versions: "menu", theme: "light", defaultOpen: false });
    const page = canvas.closest("main")!;
    const actions = page.querySelector<HTMLElement>("h1 ~ div");
    const trails = riders.map(({ palette }, i) => createTrail(trailRefs.current[i]!, TRAILS[i].thoughts, palette.chipColor));

    function apply() {
      const s = dials.look.values;
      setColor(chrome.color, s.chromeColor);
      chrome.roughness = s.chromeRoughness;
      setColor(background, s.backgroundColor);
      const luminance = 0.2126 * background.r + 0.7152 * background.g + 0.0722 * background.b;
      const light = luminance > 0.36;
      page.dataset.backdrop = light ? "light" : "dark";
      page.style.backgroundColor = `#${background.getHexString()}`;
      dialRoot.element.dataset.theme = light ? "light" : "dark";
      scene.environmentIntensity = s.studioLight;
      key.intensity = s.keyLight;
      for (const { materials } of riders) {
        for (const { uniforms, material } of materials) {
          uniforms.uGlow.value = s.sphereGlow;
          uniforms.uSceneBg.value.copy(background);
          uniforms.uBgLuminance.value = luminance;
          material.envMapIntensity = light ? 1.5 : 1.35;
        }
      }
    }
    const unsubscribe = dials.look.subscribe(apply);
    apply();

    // Settle the first pose so the rings do not swing in from flat.
    orbits.advance(1, dials.orbit.values);

    let time = 0;
    let previous = 0;
    let frame = 0;
    let visible = true;
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      const step = dials.orbit.values.playing ? dt : 0;
      time += step;
      orbits.advance(step, dials.orbit.values);
      center.update(time, dials.look.values.centerGlow);
      tracks.forEach((track, i) => track.quaternion.copy(orbits.rings[i].pose));
      for (const rider of riders) {
        rider.step(step);
        for (const { uniforms } of rider.materials) uniforms.uPatternTime.value = time;
      }
      controls.update();
      renderer.render(scene, camera);
      // Chips keep thinking while the tracks are paused, and never climb over the buttons.
      const { width, height, top } = canvas.getBoundingClientRect();
      const ceiling = actions ? actions.getBoundingClientRect().bottom - top + 10 : 0;
      trails.forEach((trail, i) => {
        const { speed, thinking: pausing } = orbits.riders[i];
        const { playing, dashSpeed, showTrails } = dials.orbit.values;
        trail.update(dt, speed / dashSpeed, pausing || !playing, showTrails);
        trail.place(riders[i].head, camera, width, height, ceiling);
      });
      frame = requestAnimationFrame(draw);
    };
    const play = () => {
      cancelAnimationFrame(frame);
      if (!visible) return;
      previous = performance.now();
      frame = requestAnimationFrame(draw);
    };
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      play();
    });
    viewport.observe(canvas);

    const resize = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      camera.aspect = width / height;
      const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
      const buttons = actions ? actions.offsetTop + actions.offsetHeight : 0;
      const view = frameRing(orbits.rings[1].radius, dials.orbit.values.weight, half, width, height, buttons + 16, height - 16);
      // Keep whichever way round the visitor has turned it.
      const turn = controls.getAzimuthalAngle();
      camera.position.setFromSphericalCoords(view.distance, Math.PI / 2 - view.elevation, turn).add(controls.target);
      controls.update();
      camera.setViewOffset(width, height, 0, height / 2 - view.middle, width, height);
      renderer.setSize(width, height, false);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    // A heavier tilt needs more room.
    let framedWeight = dials.orbit.values.weight;
    const stopReframing = dials.orbit.subscribe(() => {
      if (dials.orbit.values.weight === framedWeight) return;
      framedWeight = dials.orbit.values.weight;
      resize();
    });
    resize();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      viewport.disconnect();
      unsubscribe();
      stopReframing();
      dials.orbit.destroy();
      dials.look.destroy();
      dialRoot.destroy();
      controls.dispose();
      for (const track of tracks) {
        for (const rail of track.children) (rail as THREE.Mesh).geometry.dispose();
      }
      for (const { materials } of riders) for (const skin of materials) skin.dispose();
      center.dispose();
      chrome.dispose();
      geometry.dispose();
      key.shadow.dispose();
      room.dispose();
      lampRoom.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        role="img"
        aria-label="Two glowing gradient Spheros orbiting a glowing white sphere on tilting, concentric chrome tracks"
      />
      <div className={styles.tracesLayer} aria-hidden="true">
        {TRAILS.map((trail, index) => (
          <div key={trail.id} className={styles.traceStack} ref={(element) => { trailRefs.current[index] = element; }}>
            {Array.from({ length: CHIP_COUNT }, (_, chip) => (
              <span key={chip} className={`${styles.traceChip} ${orbitStyles.chip}`} data-phase="hidden" />
            ))}
          </div>
        ))}
      </div>
      <p ref={errorRef} className={styles.error} hidden>
        Enable WebGL 2 to view the orbiting Spheros.
      </p>
    </>
  );
}
