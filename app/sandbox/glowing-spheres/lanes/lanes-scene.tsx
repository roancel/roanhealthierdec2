"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createDialRoot } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import { createDialColorSetter } from "../../hospital/gradient/dial-color";
import { createGlassStudioEnvironment } from "../glass-environment";
import { createProductEnvironment } from "../machine/materials";
import { CHIP_COUNT, createTrail, TRAILS } from "../orbits/trails";
import { mountLaneControls } from "./lane-controls";
import { frameLanes } from "./lane-framing";
import { createLaneRiders } from "./lane-riders";
import { createLanes } from "./lane-simulation";
import { FRONT, HALF_RUN, LaneCurve, RAIL_DROP, RAIL_RADIUS } from "./lane-track";
import styles from "../glowing-spheres.module.css";
import orbitStyles from "../orbits/orbits.module.css";

const FOV = 34;
/** Which lanes think out loud, back to front. All eight at once would bury the tracks. */
const THINKERS = [3, 5, 7];

export default function LanesScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const trailRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    let renderer: THREE.WebGLRenderer;
    try {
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
    const fog = new THREE.Fog("#ffffff", 1, 2);
    scene.fog = fog;
    const setColor = createDialColorSetter();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = createProductEnvironment(pmrem);
    const lampRoom = createGlassStudioEnvironment(pmrem);
    scene.environment = room.texture;

    const key = new THREE.DirectionalLight("#fffaf2");
    key.position.set(-4, 26, 7);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 2, far: 50 });
    key.shadow.radius = 5;
    key.shadow.normalBias = 0.03;
    scene.add(key);

    const { lanes, advance } = createLanes();
    const chrome = new THREE.MeshStandardMaterial({ metalness: 1 });
    const curve = new LaneCurve();
    curve.arcLengthDivisions = 800;
    const railGeometry = new THREE.TubeGeometry(curve, 480, RAIL_RADIUS, 24, true);
    const tracks = lanes.map(() => {
      const track = new THREE.Group();
      const rail = new THREE.Mesh(railGeometry, chrome);
      rail.position.y = -RAIL_DROP;
      rail.castShadow = rail.receiveShadow = true;
      track.add(rail);
      scene.add(track);
      return track;
    });
    const geometry = new THREE.SphereGeometry(1, 96, 64);
    const { riders, step: stepRiders } = createLaneRiders(lanes, geometry, lampRoom.texture);
    for (const { group } of riders) scene.add(group);

    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 300);
    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 0, FRONT);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.52;
    camera.position.set(0, 0.5, 1);
    // OrbitControls blocks touch scrolling; let vertical swipes move the page.
    canvas.style.touchAction = "pan-y";

    const dials = mountLaneControls();
    const dialRoot = createDialRoot({ versions: "menu", theme: "light", defaultOpen: false });
    const page = canvas.closest("main")!;
    const actions = page.querySelector<HTMLElement>("h1 ~ div");
    const trails = THINKERS.map((lane, i) => {
      const { thoughts } = TRAILS[i % TRAILS.length];
      // Start each stream somewhere else, so no two read the same.
      const from = (i * 4) % thoughts.length;
      return createTrail(trailRefs.current[i]!, [...thoughts.slice(from), ...thoughts.slice(0, from)], riders[lane].palette.chipColor);
    });

    function apply() {
      const s = dials.look.values;
      setColor(chrome.color, s.chromeColor);
      chrome.roughness = s.chromeRoughness;
      setColor(background, s.backgroundColor);
      fog.color.copy(background);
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
    // Settle the first pose so the tracks do not swing in from flat.
    advance(2, dials.motion.values);

    let time = 0;
    let previous = 0;
    let frame = 0;
    let visible = true;
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      const { playing, travelSeconds, showTrails } = dials.motion.values;
      const step = playing ? dt : 0;
      time += step;
      advance(step, dials.motion.values);
      tracks.forEach((track, i) => {
        track.position.copy(lanes[i].center);
        track.quaternion.copy(lanes[i].pose);
      });
      stepRiders(step);
      for (const { materials } of riders) {
        for (const { uniforms } of materials) uniforms.uPatternTime.value = time;
      }
      controls.update();
      // Lanes dissolve into the page with distance, starting just behind the front one.
      const distance = camera.position.distanceTo(controls.target);
      fog.near = distance + HALF_RUN * 0.5;
      fog.far = fog.near + THREE.MathUtils.lerp(60, 8, dials.look.values.fade);
      renderer.render(scene, camera);
      const { width, height, top } = canvas.getBoundingClientRect();
      const ceiling = actions ? actions.getBoundingClientRect().bottom - top + 10 : 0;
      trails.forEach((trail, i) => {
        const { speed, thinking } = lanes[THINKERS[i]];
        // Fastest partway along each run, so compare with the run's peak speed.
        trail.update(dt, Math.abs(speed) / (18 / travelSeconds), thinking || !playing, showTrails);
        trail.place(riders[THINKERS[i]].head, camera, width, height, ceiling);
        const { head } = riders[THINKERS[i]];
        const depth = -head.position.clone().applyMatrix4(camera.matrixWorldInverse).z;
        trailRefs.current[i]!.style.opacity = String(1 - THREE.MathUtils.smoothstep(depth, fog.near, fog.far));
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
      const { cameraTurn: turn, cameraHeight } = dials.look.values;
      const buttons = actions ? actions.offsetTop + actions.offsetHeight : 0;
      const view = frameLanes(
        { turn, height: cameraHeight, tilt: dials.motion.values.tilt, fov: FOV }, width, height, buttons + 20, height - 24,
      );
      camera.position.copy(view.position);
      controls.update();
      camera.setViewOffset(width, height, 0, height / 2 - view.middle, width, height);
      renderer.setSize(width, height, false);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    let framed = "";
    const reframe = () => {
      const { cameraTurn, cameraHeight } = dials.look.values;
      const next = [cameraTurn, cameraHeight, dials.motion.values.tilt].join();
      if (framed === next) return;
      framed = next;
      resize();
    };
    const stopReframing = [dials.motion.subscribe(reframe), dials.look.subscribe(reframe)];
    reframe();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      viewport.disconnect();
      unsubscribe();
      for (const stop of stopReframing) stop();
      dials.motion.destroy();
      dials.look.destroy();
      dialRoot.destroy();
      controls.dispose();
      for (const { materials } of riders) for (const skin of materials) skin.dispose();
      railGeometry.dispose();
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
        aria-label="Eight chrome tracks receding into the distance, each with a glowing gradient Sphero rolling back and forth"
      />
      <div className={styles.tracesLayer} aria-hidden="true">
        {THINKERS.map((lane, index) => (
          <div key={lane} className={styles.traceStack} ref={(element) => { trailRefs.current[index] = element; }}>
            {Array.from({ length: CHIP_COUNT }, (_, chip) => (
              <span key={chip} className={`${styles.traceChip} ${orbitStyles.chip}`} data-phase="hidden" />
            ))}
          </div>
        ))}
      </div>
      <p ref={errorRef} className={styles.error} hidden>
        Enable WebGL 2 to view the Sphero lanes.
      </p>
    </>
  );
}
