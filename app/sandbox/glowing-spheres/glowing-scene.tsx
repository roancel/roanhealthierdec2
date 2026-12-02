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
import { createSphero, modelHeight } from "../sphero-model";
import { createDialColorSetter } from "../hospital/gradient/dial-color";
import {
  createDippingMaterial,
  createPeerReflectionState,
  patternModeToIndex,
  type DippingMaterialHandle,
} from "./dipping-material";
import { createStageSystem, floorSurfaceToIndex } from "./floor-surface";
import { createGlassStudioEnvironment } from "./glass-environment";
import { createSkyBackdrop } from "./sky-backdrop";
import { LAMP_PALETTES, LINEUP_PRESETS, type PaletteId } from "./palettes";
import {
  createRollingActor,
  ENTRANCE_SETTLE_SECONDS,
  isActorOnStage,
  resetActorPose,
  SPHERE_TRACKS,
  stepActor,
  type ActorMotionMode,
  type RollingActor,
} from "./choreography";
import {
  BACKDROP_DEFAULT_COLORS,
  DEFAULT_GRADIENT_SETTINGS,
  mountGlowingControls,
  type GradientSettings,
  type LampSettings,
  type StudioBackdrop,
  type StudioSettings,
} from "./glowing-controls";
import styles from "./glowing-spheres.module.css";

interface AgentTraceSpec {
  id: string;
  actorIndex: number;
  /** Multiple 3-chip single-line bursts that cycle asynchronously across the home screen */
  bursts: [string, string, string][];
  /** Seconds after entrance start when this helper begins its first burst */
  firstStart: number;
  /** Per-chip staggered entrance offsets within a burst (seconds) */
  chipDelays: [number, number, number];
  /** How long each individual chip stays visible before timing out & letting newer chips slide down */
  chipLife: number;
  /** Coprime-like per-Sphero loop period so bursts overlap irregularly and never sync up */
  cyclePeriod: number;
  nudgeX: number;
  nudgeY: number;
}

export const AGENT_TRACES: AgentTraceSpec[] = [
  {
    id: "trial",
    actorIndex: 1,
    bursts: [
      ["QUERYING TRIALS…", "14 MATCHES FOUND", "PHASE 2 ELIGIBLE"],
      ["CHECKING CRITERIA…", "BIOMARKER MATCH", "3 SITES NEARBY"],
      ["READING PROTOCOL…", "COHORT B OPEN", "NO PRIOR EXCLUSION"],
    ],
    firstStart: 2.85,
    chipDelays: [0, 0.8, 1.65],
    chipLife: 2.75,
    cyclePeriod: 7.95,
    nudgeX: -8,
    nudgeY: -8,
  },
  {
    id: "combo",
    actorIndex: 2,
    bursts: [
      ["QUERYING INDEX…", "11 STUDIES FOUND", "VERIFYING DOI…"],
      ["PARSING ASCO 2026…", "COMBO ARM +34%", "CITATION VERIFIED"],
      ["SCANNING PUBMED…", "9 PEER-REVIEWED", "TARGETED OPTION"],
    ],
    firstStart: 3.55,
    chipDelays: [0, 0.85, 1.75],
    chipLife: 2.9,
    cyclePeriod: 9.15,
    nudgeX: -4,
    nudgeY: -12,
  },
  {
    id: "file",
    actorIndex: 3,
    bursts: [
      ["READING YOUR FILE…", "PATHOLOGY PARSED", "HER2 RETEST FLAGGED"],
      ["DIFFING LABS…", "TREND STABILIZING", "GENOMIC PANEL READY"],
      ["CHECKING IMAGING…", "BASELINE LOGGED", "2 QUESTIONS DRAFTED"],
    ],
    firstStart: 4.75,
    chipDelays: [0, 0.82, 1.68],
    chipLife: 2.8,
    cyclePeriod: 8.45,
    nudgeX: 4,
    nudgeY: -12,
  },
  {
    id: "case",
    actorIndex: 4,
    bursts: [
      ["MATCHING CASES…", "8 SIMILAR PROFILES", "3-WK RESPONSE SEEN"],
      ["COMPARING OUTCOMES…", "SUBTYPE ALIGNED", "HIGH TOLERABILITY"],
      ["INDEXING COHORT…", "22 MATCHED CASES", "MEDIAN PFS +8 MO"],
    ],
    firstStart: 4.05,
    chipDelays: [0, 0.88, 1.8],
    chipLife: 2.95,
    cyclePeriod: 9.75,
    nudgeX: 8,
    nudgeY: -8,
  },
];

interface BackdropPresetStyle {
  fogDensity: number;
  floorLift: number;
  shelfTrimColor: string;
  shelfTrimRoughness: number;
  shelfTrimMetalness: number;
  keyIntensity: number;
  hemiIntensity: number;
  envIntensity: number;
  bloomScale: number;
  bloomThreshold: number;
  pointLightScale: number;
}

const STUDIO_STYLES: Record<StudioBackdrop, BackdropPresetStyle> = {
  "Charcoal gallery": {
    fogDensity: 0.02,
    floorLift: 0.045,
    shelfTrimColor: "#34343e",
    shelfTrimRoughness: 0.42,
    shelfTrimMetalness: 0.28,
    keyIntensity: 0.72,
    hemiIntensity: 0.24,
    envIntensity: 1.35,
    bloomScale: 1.0,
    bloomThreshold: 0.78,
    pointLightScale: 0.9,
  },
  "Warm slate": {
    fogDensity: 0.019,
    floorLift: 0.05,
    shelfTrimColor: "#3e3531",
    shelfTrimRoughness: 0.46,
    shelfTrimMetalness: 0.22,
    keyIntensity: 0.85,
    hemiIntensity: 0.28,
    envIntensity: 1.25,
    bloomScale: 0.92,
    bloomThreshold: 0.8,
    pointLightScale: 0.88,
  },
  "Deep midnight": {
    fogDensity: 0.023,
    floorLift: 0.025,
    shelfTrimColor: "#262630",
    shelfTrimRoughness: 0.38,
    shelfTrimMetalness: 0.35,
    keyIntensity: 0.42,
    hemiIntensity: 0.1,
    envIntensity: 1.35,
    bloomScale: 1.0,
    bloomThreshold: 0.78,
    pointLightScale: 0.85,
  },
  "Light studio": {
    fogDensity: 0.012,
    floorLift: -0.045,
    shelfTrimColor: "#d6d2c9",
    shelfTrimRoughness: 0.48,
    shelfTrimMetalness: 0.08,
    keyIntensity: 1.35,
    hemiIntensity: 0.68,
    envIntensity: 1.5,
    bloomScale: 0.45,
    bloomThreshold: 0.96,
    pointLightScale: 0.55,
  },
};

interface SphereEntry {
  group: THREE.Group;
  bodyMat: DippingMaterialHandle;
  headMat: DippingMaterialHandle;
  light: THREE.PointLight;
  actor: RollingActor;
}

export type GlowingSceneVariant = "studio" | "sky";

export default function GlowingSpheresScene({ variant = "studio" }: { variant?: GlowingSceneVariant }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const traceRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const isSky = variant === "sky";
    const canvas = canvasRef.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    } catch {
      errorRef.current!.hidden = false;
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.VSMShadowMap;

    const scene = new THREE.Scene();
    const initialBgHex = isSky ? "#a9d5f4" : BACKDROP_DEFAULT_COLORS["Charcoal gallery"];
    const bgColor = new THREE.Color(initialBgHex);
    const floorBaseColor = new THREE.Color();
    const setDialColor = createDialColorSetter();
    scene.background = bgColor.clone();

    const skyBackdrop = isSky ? createSkyBackdrop() : null;
    if (skyBackdrop) {
      scene.add(skyBackdrop.mesh);
    }

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = createGlassStudioEnvironment(pmrem);

    const peerState = createPeerReflectionState();
    const tmpPeerUp = new THREE.Vector3();
    const tmpPeerRight = new THREE.Vector3();
    const tmpProject = new THREE.Vector3();

    const stageSystem = createStageSystem(peerState);
    scene.add(stageSystem.openFloor, stageSystem.shelfGroup);

    const initialStyle = STUDIO_STYLES["Charcoal gallery"];
    const keyLight = new THREE.DirectionalLight("#fff8f0", initialStyle.keyIntensity);
    keyLight.position.set(-5.5, 13.5, 8.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -14;
    keyLight.shadow.camera.right = 14;
    keyLight.shadow.camera.top = 14;
    keyLight.shadow.camera.bottom = -14;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 36;
    keyLight.shadow.radius = 6;
    keyLight.shadow.blurSamples = 14;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight("#d8e2f0", "#222029", initialStyle.hemiIntensity);
    scene.add(hemiLight);

    const shelfRimLight = new THREE.DirectionalLight("#e6ecf5", 0.35);
    shelfRimLight.position.set(2, 2.5, 14);
    scene.add(shelfRimLight);

    const sphereGeometry = new THREE.SphereGeometry(1, 96, 64);
    const dummyGeo = new THREE.BufferGeometry();
    const dummyMat = new THREE.MeshBasicMaterial({ visible: false });

    const defaultIds: PaletteId[] = ["beige", "green", "pink", "orange", "blue"];
    const entries: SphereEntry[] = SPHERE_TRACKS.map((track, index) => {
      const palette = LAMP_PALETTES[defaultIds[index]];
      const bodyMat = createDippingMaterial(palette, envTarget.texture, peerState, index, {
        isHead: false,
        seed: index + 1,
      });
      const headMat = createDippingMaterial(palette, envTarget.texture, peerState, index + 5, {
        isHead: true,
        seed: index + 6,
      });

      const { body, head } = createSphero(sphereGeometry, bodyMat.material, headMat.material);
      body.castShadow = true;
      body.receiveShadow = true;
      head.castShadow = true;
      head.receiveShadow = true;

      const light = new THREE.PointLight(palette.lightColor, 8, 12, 2.0);
      const dummyGlow = new THREE.Mesh(dummyGeo, dummyMat);
      const dummyShadow = new THREE.Mesh(dummyGeo, dummyMat);
      dummyGlow.visible = false;
      dummyShadow.visible = false;

      const group = new THREE.Group();
      group.add(body, head, light);
      scene.add(group);

      const actor = createRollingActor(body, head, light, dummyGlow, dummyShadow, track);
      return { group, bodyMat, headMat, light, actor };
    });

    // Low-horizon perspective camera seated close to the glass shelf plane so the Spheros
    // read taller and more sculptural, while natural optical perspective makes the foreground
    // patient Sphero feel larger than the staggered assistants deeper across the shelf.
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 180);
    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0.0, modelHeight * 1.305, 0.0);
    camera.position.set(0.0, 2.55, 16.4);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    // Scroll navigates the page naturally rather than hijacking wheel events for zoom.
    controls.enableZoom = false;
    controls.maxPolarAngle = Math.PI * 0.62;
    controls.update();

    const renderTarget = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    const composer = new EffectComposer(renderer, renderTarget);
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.12, 0.42, initialStyle.bloomThreshold);
    const outputPass = new OutputPass();
    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    let lampSettings: LampSettings = {
      pattern: isSky ? "Geometric mosaic" : "Rich gradient",
      patternSeedOffset: 0,
      fixedTopCap: !isSky,
      breathingStripes: true,
      lineup: "Hero · Patient + 4 Helpers",
      showTraces: true,
      glow: 1.12,
      contrast: 1.0,
      layerGradient: 1.0,
      bloomStrength: 0.12,
      bulbWarmth: 0.45,
      bandSoftness: 0.0035,
      speed: 0.85,
      playing: false,
    };
    let studioSettings: StudioSettings = {
      backdrop: isSky ? "Light studio" : "Charcoal gallery",
      backgroundColor: initialBgHex,
      ambientLight: isSky ? 0.92 : 0.72,
      stage: "Architectural shelf",
      surface: "Smoked glass",
      floorReflections: 1.0,
      floorLight: 0.55,
      glassGloss: 1.0,
      sphereReflections: 1.0,
      headPattern: true,
    };
    let gradientSettings: GradientSettings = {
      ...DEFAULT_GRADIENT_SETTINGS,
      ease: [...DEFAULT_GRADIENT_SETTINGS.ease],
    };

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let simTime = reducedMotion ? ENTRANCE_SETTLE_SECONDS : 0;
    let traceTime = simTime;
    let patternTime = 0;
    let entranceActive = !reducedMotion;
    let inViewport = true;

    function syncPeerReflections() {
      const lineup = LINEUP_PRESETS[lampSettings.lineup];
      entries.forEach((entry, index) => {
        const bodySlot = index;
        const headSlot = index + 5;
        const paletteId = lineup[index];
        const onStage = Boolean(paletteId) && isActorOnStage(entry.actor.track, simTime);
        entry.group.visible = onStage;
        if (!onStage) {
          peerState.spheres[bodySlot].set(0, -100, 0, 0);
          peerState.spheres[headSlot].set(0, -100, 0, 0);
          return;
        }
        const { body, head } = entry.actor;
        peerState.spheres[bodySlot].set(body.position.x, body.position.y, body.position.z, body.scale.x);
        tmpPeerUp.set(0, 1, 0).applyQuaternion(body.quaternion).normalize();
        tmpPeerRight.set(1, 0, 0).applyQuaternion(body.quaternion).normalize();
        peerState.upAxes[bodySlot].copy(tmpPeerUp);
        peerState.rightAxes[bodySlot].copy(tmpPeerRight);

        peerState.spheres[headSlot].set(head.position.x, head.position.y, head.position.z, head.scale.x);
        tmpPeerUp.set(0, 1, 0).applyQuaternion(head.quaternion).normalize();
        tmpPeerRight.set(1, 0, 0).applyQuaternion(head.quaternion).normalize();
        peerState.upAxes[headSlot].copy(tmpPeerUp);
        peerState.rightAxes[headSlot].copy(tmpPeerRight);
      });
    }

    const heroSection = canvas.closest("section");
    const line1CharEls = heroSection
      ? Array.from(heroSection.querySelectorAll<HTMLElement>("[data-hero-char='1']"))
      : [];
    const line2CharEls = heroSection
      ? Array.from(heroSection.querySelectorAll<HTMLElement>("[data-hero-char='2']"))
      : [];
    let lastLine1Count = -1;
    let lastLine2Count = -1;

    function syncHeroStep() {
      if (!heroSection) return;
      // Act 1 (0..1.60s): Solo Sphero + Line 1 types in character-by-character in primary black ink.
      // Act 2 (1.60..5.75s): Helpers arrive -> Line 1 fades to gray & slides up while Line 2 types in beneath + thought chips pop in separately.
      // Act 3 (>=5.75s): All thoughts loaded -> logo above + subheadline & CTAs below scale smoothly into view.
      const step = simTime >= 5.75 ? "3" : simTime >= 1.6 ? "2" : "1";
      if (heroSection.dataset.heroStep !== step) {
        heroSection.dataset.heroStep = step;
      }

      const targetLine1 = reducedMotion
        ? line1CharEls.length
        : Math.max(0, Math.min(line1CharEls.length, Math.floor(((simTime - 0.12) / 1.2) * line1CharEls.length)));
      if (targetLine1 !== lastLine1Count) {
        for (let i = 0; i < line1CharEls.length; i++) {
          line1CharEls[i].dataset.visible = i < targetLine1 ? "true" : "false";
        }
        lastLine1Count = targetLine1;
      }

      const targetLine2 = reducedMotion
        ? line2CharEls.length
        : Math.max(0, Math.min(line2CharEls.length, Math.floor(((simTime - 1.72) / 0.96) * line2CharEls.length)));
      if (targetLine2 !== lastLine2Count) {
        for (let i = 0; i < line2CharEls.length; i++) {
          line2CharEls[i].dataset.visible = i < targetLine2 ? "true" : "false";
        }
        lastLine2Count = targetLine2;
      }
    }

    const traceChipEls = AGENT_TRACES.map((_, idx) => {
      const stackEl = traceRefs.current[idx];
      return stackEl ? Array.from(stackEl.querySelectorAll<HTMLElement>("[data-trace-chip]")) : [];
    });

    function syncTraceOverlays() {
      syncHeroStep();
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;

      const lineup = LINEUP_PRESETS[lampSettings.lineup];
      const topSafe = Math.max(320, height * 0.43);

      interface PlacedTrace {
        el: HTMLDivElement;
        x: number;
        y: number;
        w: number;
        h: number;
      }
      const placed: PlacedTrace[] = [];

      AGENT_TRACES.forEach((spec, idx) => {
        const el = traceRefs.current[idx];
        if (!el) return;

        const chips = traceChipEls[idx];
        const paletteId = lineup[spec.actorIndex];
        const entry = entries[spec.actorIndex];
        const canShowStack = Boolean(paletteId) && lampSettings.showTraces && entry.group.visible;
        const chipH = chips[0]?.offsetHeight || 22;
        const stride = chipH + 5;

        let anyActive = false;
        if (!canShowStack) {
          chips.forEach((chipEl, chipIdx) => {
            if (chipEl.dataset.phase !== "hidden") chipEl.dataset.phase = "hidden";
            chipEl.style.setProperty("--slot-y", `${-chipIdx * stride}px`);
          });
          return;
        }

        if (reducedMotion) {
          const burst = spec.bursts[0];
          chips.forEach((chipEl, chipIdx) => {
            if (chipEl.textContent !== burst[chipIdx]) chipEl.textContent = burst[chipIdx];
            chipEl.style.setProperty("--slot-y", `${-chipIdx * stride}px`);
            if (chipEl.dataset.phase !== "visible") chipEl.dataset.phase = "visible";
          });
          anyActive = true;
        } else if (traceTime < spec.firstStart) {
          const burst = spec.bursts[0];
          chips.forEach((chipEl, chipIdx) => {
            if (chipEl.textContent !== burst[chipIdx]) chipEl.textContent = burst[chipIdx];
            chipEl.style.setProperty("--slot-y", `${-chipIdx * stride}px`);
            if (chipEl.dataset.phase !== "hidden") chipEl.dataset.phase = "hidden";
          });
        } else {
          const elapsed = traceTime - spec.firstStart;
          const cycleIdx = Math.floor(elapsed / spec.cyclePeriod);
          const localT = elapsed - cycleIdx * spec.cyclePeriod;
          const lastExitDone = spec.chipDelays[chips.length - 1] + spec.chipLife + 0.28;
          const inQuietGap = localT >= lastExitDone;
          const burst = spec.bursts[(inQuietGap ? cycleIdx + 1 : cycleIdx) % spec.bursts.length];

          // First pass: determine each chip's phase so surviving visible chips pack down into a FIFO queue.
          const phases: ("hidden" | "visible" | "exiting")[] = chips.map((_, chipIdx) => {
            const appearAt = spec.chipDelays[chipIdx];
            const exitAt = appearAt + spec.chipLife;
            const exitDoneAt = exitAt + 0.26;
            if (localT >= appearAt && localT < exitAt) return "visible";
            if (localT >= exitAt && localT < exitDoneAt) return "exiting";
            return "hidden";
          });

          // Second pass: assign queue slots (0 = bottom closest to head, 1 = middle, 2 = top).
          // When chip 0 expires, chip 1 slides smoothly from slot 1 -> slot 0, and chip 2 slides from slot 2 -> slot 1.
          let visibleSlot = 0;
          chips.forEach((chipEl, chipIdx) => {
            const nextPhase = phases[chipIdx];

            if (nextPhase === "visible") {
              const targetY = `${-visibleSlot * stride}px`;
              if (chipEl.style.getPropertyValue("--slot-y") !== targetY) {
                chipEl.style.setProperty("--slot-y", targetY);
              }
              visibleSlot += 1;
              anyActive = true;
            } else if (nextPhase === "exiting") {
              // Exit cleanly from slot 0 (bottom of the queue) as newer chips slide down to take its place.
              anyActive = true;
            } else {
              // Hidden: pre-stage text and entry slot silently so it rises into the top of the current queue.
              if (chipEl.textContent !== burst[chipIdx]) {
                chipEl.textContent = burst[chipIdx];
              }
              const entrySlot = localT < spec.chipDelays[chipIdx] ? visibleSlot : chipIdx;
              const targetY = `${-entrySlot * stride}px`;
              if (chipEl.style.getPropertyValue("--slot-y") !== targetY) {
                chipEl.style.setProperty("--slot-y", targetY);
              }
            }

            if (chipEl.dataset.phase !== nextPhase) {
              chipEl.dataset.phase = nextPhase;
            }
          });
        }

        if (!anyActive || !paletteId) return;

        const palette = LAMP_PALETTES[paletteId];
        el.style.setProperty("--trace-bg-chip", palette.chipColor);

        const head = entry.actor.head;
        tmpProject.set(head.position.x, head.position.y + head.scale.y + 0.16, head.position.z);
        tmpProject.project(camera);

        let stackW = 140;
        for (const chipEl of chips) {
          const w = Math.round(chipEl.offsetWidth);
          if (w > stackW) stackW = w;
        }
        const stackH = stride * chips.length;

        const halfW = stackW / 2 + 12;
        const rawX = (tmpProject.x * 0.5 + 0.5) * width + spec.nudgeX;
        const rawY = (-tmpProject.y * 0.5 + 0.5) * height + spec.nudgeY;
        const x = Math.max(halfW, Math.min(width - halfW, rawX));
        const y = Math.max(topSafe + stackH, Math.min(height - 96, rawY));

        placed.push({ el, x, y, w: stackW, h: stackH });
      });

      // Resolve any horizontal/vertical overlap between neighboring stacks cleanly.
      const gapX = 14;
      const gapY = 12;
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < placed.length; i++) {
          for (let j = i + 1; j < placed.length; j++) {
            const a = placed[i];
            const b = placed[j];
            const overlapX = (a.w + b.w) / 2 + gapX - Math.abs(a.x - b.x);
            const overlapY = (a.h + b.h) / 2 + gapY - Math.abs((a.y - a.h / 2) - (b.y - b.h / 2));
            if (overlapX > 0 && overlapY > 0) {
              const dir = a.x <= b.x ? -1 : 1;
              const shift = overlapX * 0.52;
              a.x = Math.max(a.w / 2 + 12, Math.min(width - a.w / 2 - 12, a.x + dir * shift));
              b.x = Math.max(b.w / 2 + 12, Math.min(width - b.w / 2 - 12, b.x - dir * shift));
            }
          }
        }
      }

      // Anchor each queue's bottom edge (slot 0) directly at exact integer device pixels above the Sphero head.
      for (const item of placed) {
        const leftPx = Math.round(item.x - item.w / 2);
        const anchorY = Math.round(item.y);
        item.el.style.left = `${leftPx}px`;
        item.el.style.top = `${anchorY}px`;
      }
    }

    // Created after both DialKit panels register so DialRoot mounts straight into the
    // 2-panel layout with defaultOpen: false (never inheriting panel 1's expanded state).
    const dialRootRef: { current: ReturnType<typeof createDialRoot> | null } = { current: null };

    function applyAllSettings() {
      const style = STUDIO_STYLES[isSky ? "Light studio" : studioSettings.backdrop];

      if (isSky) {
        bgColor.set("#a9d5f4");
      } else {
        setDialColor(bgColor, studioSettings.backgroundColor);
      }
      const bgLum = 0.2126 * bgColor.r + 0.7152 * bgColor.g + 0.0722 * bgColor.b;
      const isLightBg = isSky || bgLum > 0.36;
      const dialTheme: "dark" | "light" = isLightBg ? "light" : "dark";

      const pageEl = canvas.closest("main");
      if (pageEl) {
        if (isSky) {
          pageEl.dataset.backdrop = "sky";
          pageEl.style.backgroundColor = "";
        } else {
          pageEl.dataset.backdrop = isLightBg ? "light" : "dark";
          pageEl.style.backgroundColor = `#${bgColor.getHexString()}`;
        }
      }

      if (dialRootRef.current && dialRootRef.current.element.dataset.theme !== dialTheme) {
        dialRootRef.current.element.dataset.theme = dialTheme;
      }

      // NeutralToneMapping compresses linear 1.0 slightly to ~0.94 sRGB (#f1f1f1).
      // For near-pure white backgrounds, boost the clear color cleanly so Light Studio renders
      // as true seamless #ffffff matching the white HTML section below, and disable bloom wash.
      const isPureWhiteBg = !isSky && bgColor.r > 0.96 && bgColor.g > 0.96 && bgColor.b > 0.96;
      const sceneBg = scene.background as THREE.Color;
      if (isPureWhiteBg) {
        sceneBg.copy(bgColor).multiplyScalar(18.0);
      } else {
        sceneBg.copy(bgColor);
      }

      floorBaseColor.copy(bgColor);
      if (isSky) {
        // Airy sunlit sky-tinted architectural glass shelf reflecting the Spheros against the cumulus sky.
        floorBaseColor.set("#d8edfb");
      } else if (isPureWhiteBg) {
        floorBaseColor.set("#f6f7f9");
      } else if (isLightBg) {
        floorBaseColor.multiplyScalar(0.94);
      } else {
        floorBaseColor.offsetHSL(0, 0, style.floorLift);
      }

      const ambient = studioSettings.ambientLight;
      keyLight.intensity = style.keyIntensity * (0.35 + 0.65 * ambient);
      hemiLight.intensity = style.hemiIntensity * (0.25 + 0.85 * ambient);
      shelfRimLight.intensity = (isLightBg ? 0.55 : 0.42) * (0.35 + 0.65 * ambient);

      bloomPass.enabled = !isPureWhiteBg && !isSky;
      bloomPass.threshold = isLightBg ? Math.max(0.96, style.bloomThreshold) : style.bloomThreshold;
      bloomPass.strength = lampSettings.bloomStrength * (isLightBg ? 0.45 : style.bloomScale);

      const lineup = LINEUP_PRESETS[lampSettings.lineup];
      const isShelf = studioSettings.stage === "Architectural shelf";
      const patternIndex = patternModeToIndex(lampSettings.pattern);
      const surfaceIndex = floorSurfaceToIndex(studioSettings.surface);

      stageSystem.openFloor.visible = !isShelf;
      stageSystem.shelfGroup.visible = isShelf;
      stageSystem.setShelfDimensions(220.0, 24.0, 0.0, -7.8);

      const fu = stageSystem.uniforms;
      fu.uSurfaceMode.value = surfaceIndex;
      fu.uIsShelf.value = isShelf ? 1.0 : 0.0;
      fu.uFloorColor.value.copy(floorBaseColor);
      fu.uBackgroundColor.value.copy(bgColor);
      fu.uFogDensity.value = style.fogDensity;
      fu.uAmbientFill.value = ambient;
      fu.uFloorLight.value = studioSettings.floorLight;
      fu.uFloorReflections.value = studioSettings.floorReflections;
      fu.uHasSky.value = skyBackdrop ? 1.0 : 0.0;
      const patternFlow = lampSettings.breathingStripes && !reducedMotion ? 1.0 : 0.0;
      const fixedCap = lampSettings.fixedTopCap ? 1.0 : 0.0;
      fu.uPatternMode.value = patternIndex;
      fu.uPatternFlow.value = patternFlow;
      fu.uPatternTime.value = patternTime;
      fu.uFixedTopCap.value = fixedCap;
      fu.uGradientEase.value.set(
        gradientSettings.ease[0],
        gradientSettings.ease[1],
        gradientSettings.ease[2],
        gradientSettings.ease[3],
      );
      fu.uGradientStops.value.set(
        gradientSettings.stop1,
        gradientSettings.stop2,
        gradientSettings.midpointBlend,
        gradientSettings.chromaRichness,
      );
      fu.uGradientStyle.value.set(
        gradientSettings.crownGlow,
        gradientSettings.gradientShift,
        gradientSettings.headLift,
        gradientSettings.tiltSpread,
      );
      fu.uGlow.value = lampSettings.glow;
      fu.uContrast.value = lampSettings.contrast;
      fu.uLayerGradient.value = lampSettings.layerGradient;
      fu.uWarmth.value = lampSettings.bulbWarmth;

      const warmthTint = new THREE.Color(lampSettings.bulbWarmth < 0.4 ? "#b8dcff" : "#ff9b38");
      const warmthMix =
        lampSettings.bulbWarmth < 0.4
          ? ((0.4 - lampSettings.bulbWarmth) / 0.4) * 0.34
          : ((lampSettings.bulbWarmth - 0.4) / 0.6) * 0.42;

      entries.forEach((entry, index) => {
        const paletteId = lineup[index];
        if (!paletteId) return;

        const palette = LAMP_PALETTES[paletteId];
        entry.bodyMat.applyPalette(palette);
        entry.headMat.applyPalette(palette);

        const bodySeed = index + 1 + lampSettings.patternSeedOffset * 6;
        const headSeed = index + 1 + lampSettings.patternSeedOffset * 6 + 0.37;

        peerState.seeds[index] = bodySeed;
        peerState.seeds[index + 5] = studioSettings.headPattern ? headSeed : -headSeed;

        for (const slot of [index, index + 5]) {
          peerState.baseColors[slot].set(palette.base);
          peerState.band1Colors[slot].set(palette.band1);
          peerState.band2Colors[slot].set(palette.band2);
          peerState.band3Colors[slot].set(palette.band3);
        }
        fu.uPeerLightColors.value[index].set(palette.lightColor).lerp(warmthTint, warmthMix * 0.7);

        entry.bodyMat.uniforms.uPatternSeed.value = bodySeed;
        entry.headMat.uniforms.uPatternSeed.value = headSeed;
        entry.bodyMat.uniforms.uSolidOpal.value = 0;
        entry.headMat.uniforms.uSolidOpal.value = studioSettings.headPattern ? 0 : 1;

        for (const handle of [entry.bodyMat, entry.headMat]) {
          handle.uniforms.uPatternMode.value = patternIndex;
          handle.uniforms.uPatternFlow.value = patternFlow;
          handle.uniforms.uPatternTime.value = patternTime;
          handle.uniforms.uFixedTopCap.value = fixedCap;
          handle.uniforms.uGradientEase.value.set(
            gradientSettings.ease[0],
            gradientSettings.ease[1],
            gradientSettings.ease[2],
            gradientSettings.ease[3],
          );
          handle.uniforms.uGradientStops.value.set(
            gradientSettings.stop1,
            gradientSettings.stop2,
            gradientSettings.midpointBlend,
            gradientSettings.chromaRichness,
          );
          handle.uniforms.uGradientStyle.value.set(
            gradientSettings.crownGlow,
            gradientSettings.gradientShift,
            gradientSettings.headLift,
            gradientSettings.tiltSpread,
          );
          handle.uniforms.uGlow.value = lampSettings.glow;
          handle.uniforms.uContrast.value = lampSettings.contrast;
          handle.uniforms.uLayerGradient.value = lampSettings.layerGradient;
          handle.uniforms.uWarmth.value = lampSettings.bulbWarmth;
          handle.uniforms.uEdgeSoftness.value = lampSettings.bandSoftness;
          handle.uniforms.uPeerReflection.value = studioSettings.sphereReflections;
          handle.uniforms.uSceneBg.value.copy(bgColor);
          handle.uniforms.uBgLuminance.value = bgLum;
          handle.material.clearcoat = studioSettings.glassGloss;
          handle.material.envMapIntensity = style.envIntensity * (0.2 + 0.8 * studioSettings.glassGloss);
        }

        entry.headMat.uniforms.uBandShift.value = 0.02;

        entry.light.color.set(palette.lightColor).lerp(warmthTint, warmthMix);
        entry.light.intensity =
          7.5 * studioSettings.floorLight * style.pointLightScale * (0.45 + 0.55 * lampSettings.glow);
      });

      // Immediately refresh body/head orientations when switching pattern motion modes.
      const motionMode: ActorMotionMode =
        lampSettings.pattern === "Vertical stripes"
          ? "directional"
          : lampSettings.pattern === "Geometric mosaic"
            ? "mosaic"
            : "rolling";
      for (const entry of entries) {
        stepActor(entry.actor, simTime, lampSettings.playing, motionMode);
      }
      syncPeerReflections();
      syncTraceOverlays();
    }

    const render = () => {
      composer.render();
      syncTraceOverlays();
    };

    const resize = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(0.35, 0.43 / camera.aspect)));
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      composer.setSize(width, height);
      bloomPass.resolution.set(width, height);
      render();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const visibilityObserver = new IntersectionObserver(
      ([entry]) => {
        inViewport = entry.isIntersecting;
        if (!inViewport) {
          cancelAnimationFrame(frameId);
          frameId = 0;
        } else {
          ensureLoop();
        }
      },
      { threshold: 0.05 },
    );
    visibilityObserver.observe(canvas);

    let prevNow = performance.now();
    let frameId = 0;
    let scrollFrameId = 0;
    let interacting = false;
    let lastScrollProgress = 0;

    const applyScrollPerspective = () => {
      const heroH = Math.max(1, canvas.clientHeight);
      const nextProgress = Math.max(0, Math.min(1, window.scrollY / heroH));
      const delta = nextProgress - lastScrollProgress;
      if (Math.abs(delta) < 1e-5) return;
      lastScrollProgress = nextProgress;
      // As the user scrolls down, smoothly glide the camera lower toward the glass plane
      // without ever dipping below the shelf surface, shifting perspective upward across the Spheros.
      camera.position.y -= delta * 1.95;
      controls.target.y -= delta * 0.65;
      controls.update();
      render();
    };

    const onScroll = () => {
      if (scrollFrameId) return;
      scrollFrameId = requestAnimationFrame(() => {
        scrollFrameId = 0;
        applyScrollPerspective();
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    const needsWebGL = () =>
      entranceActive || lampSettings.playing || interacting || (lampSettings.breathingStripes && !reducedMotion);
    const needsTraces = () => !reducedMotion && lampSettings.showTraces;
    const shouldAnimate = () => inViewport && !document.hidden && (needsWebGL() || needsTraces());

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - prevNow) / 1000);
      prevNow = now;
      traceTime += dt;

      if (needsWebGL()) {
        if (lampSettings.breathingStripes && !reducedMotion) {
          patternTime += dt;
          stageSystem.uniforms.uPatternTime.value = patternTime;
          for (const entry of entries) {
            entry.bodyMat.uniforms.uPatternTime.value = patternTime;
            entry.headMat.uniforms.uPatternTime.value = patternTime;
          }
        }

        if (entranceActive || (lampSettings.playing && lampSettings.speed > 0)) {
          const rate = entranceActive ? 1.0 : lampSettings.speed;
          const motionMode: ActorMotionMode =
            lampSettings.pattern === "Vertical stripes"
              ? "directional"
              : lampSettings.pattern === "Geometric mosaic"
                ? "mosaic"
                : "rolling";
          simTime += dt * rate;
          for (const entry of entries) {
            stepActor(entry.actor, simTime, lampSettings.playing, motionMode);
          }
          syncPeerReflections();

          if (entranceActive && simTime >= ENTRANCE_SETTLE_SECONDS) {
            entranceActive = false;
          }
        }

        controls.update();
        render();
      } else {
        // 3D scene is settled and quiet: keep irregular thought bursts cycling with zero GPU re-render cost.
        syncTraceOverlays();
      }

      if (shouldAnimate()) {
        frameId = requestAnimationFrame(tick);
      } else {
        frameId = 0;
      }
    };

    const ensureLoop = () => {
      if (frameId || !shouldAnimate()) return;
      prevNow = performance.now();
      frameId = requestAnimationFrame(tick);
    };

    const replayEntrance = () => {
      simTime = 0;
      traceTime = 0;
      entranceActive = true;
      const motionMode: ActorMotionMode =
        lampSettings.pattern === "Vertical stripes"
          ? "directional"
          : lampSettings.pattern === "Geometric mosaic"
            ? "mosaic"
            : "rolling";
      for (const entry of entries) {
        resetActorPose(entry.actor, 0, lampSettings.playing, motionMode);
      }
      syncPeerReflections();
      render();
      ensureLoop();
    };

    const onControlStart = () => {
      interacting = true;
      ensureLoop();
    };
    const onControlEnd = () => {
      interacting = false;
      render();
    };
    const onControlChange = () => {
      if (!frameId) render();
    };

    controls.addEventListener("start", onControlStart);
    controls.addEventListener("end", onControlEnd);
    controls.addEventListener("change", onControlChange);

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      } else {
        ensureLoop();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    // Initialize starting pose (t = 0 for entrance playback, or settled pose for reduced-motion).
    const initialMotionMode: ActorMotionMode =
      lampSettings.pattern === "Vertical stripes"
        ? "directional"
        : lampSettings.pattern === "Geometric mosaic"
          ? "mosaic"
          : "rolling";
    for (const entry of entries) {
      resetActorPose(entry.actor, simTime, false, initialMotionMode);
    }

    const removeControls = mountGlowingControls(
      (nextLamp) => {
        lampSettings = nextLamp;
        applyAllSettings();
        render();
        ensureLoop();
      },
      (nextStudio) => {
        studioSettings = nextStudio;
        applyAllSettings();
        render();
      },
      (nextGradient) => {
        gradientSettings = nextGradient;
        applyAllSettings();
        render();
      },
      replayEntrance,
      variant,
    );

    // Mount DialRoot AFTER both panels exist so it always starts cleanly collapsed on refresh.
    if (isSky) {
      bgColor.set("#a9d5f4");
    } else {
      setDialColor(bgColor, studioSettings.backgroundColor);
    }
    const initialTheme: "dark" | "light" =
      isSky || 0.2126 * bgColor.r + 0.7152 * bgColor.g + 0.0722 * bgColor.b > 0.36 ? "light" : "dark";
    dialRootRef.current = createDialRoot({ versions: "menu", theme: initialTheme, defaultOpen: false });

    resize();
    applyAllSettings();
    applyScrollPerspective();
    render();
    ensureLoop();

    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(scrollFrameId);
      document.removeEventListener("visibilitychange", onVisibility);
      cancelAnimationFrame(frameId);
      visibilityObserver.disconnect();
      removeControls();
      dialRootRef.current?.destroy();
      skyBackdrop?.dispose();
      observer.disconnect();
      controls.removeEventListener("start", onControlStart);
      controls.removeEventListener("end", onControlEnd);
      controls.removeEventListener("change", onControlChange);
      controls.dispose();
      for (const entry of entries) {
        entry.bodyMat.dispose();
        entry.headMat.dispose();
      }
      sphereGeometry.dispose();
      dummyGeo.dispose();
      dummyMat.dispose();
      stageSystem.dispose();
      keyLight.shadow.dispose();
      envTarget.dispose();
      pmrem.dispose();
      bloomPass.dispose();
      outputPass.dispose();
      renderTarget.dispose();
      composer.dispose();
      renderer.dispose();
    };
  }, [variant]);

  return (
    <>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        role="img"
        aria-label="A central blown-glass Sphero joined by four glowing helper Spheros bringing clinical trial and case insights"
      />
      <div className={styles.tracesLayer} aria-hidden="true">
        {AGENT_TRACES.map((spec, index) => (
          <div
            key={spec.id}
            ref={(el) => {
              traceRefs.current[index] = el;
            }}
            className={styles.traceStack}
          >
            {spec.bursts[0].map((text, chipIndex) => (
              <span
                key={chipIndex}
                className={styles.traceChip}
                data-trace-chip={chipIndex}
                data-phase="hidden"
              >
                {text}
              </span>
            ))}
          </div>
        ))}
      </div>
      <p ref={errorRef} className={styles.error} hidden>
        Enable WebGL 2 to view the glowing spheres scene.
      </p>
    </>
  );
}
