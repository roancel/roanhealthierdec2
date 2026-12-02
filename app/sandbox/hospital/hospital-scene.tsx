"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createDialRoot } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import { useEffect, useRef } from "react";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createAluminumFinishes } from "../aluminum";
import { createSettingsKit } from "../settings-kit";
import { buildHospital, floorY, stories } from "./building";
import { buildMilanHospital, milanFloors, milanLiftX } from "./blueprint/milan";
import { lowestTerraceLevel, terracedBayCount, terracedLifts, terracedLiftWidth, terraceSlabThickness } from "./blueprint/terraced";
import { createTraffic } from "./traffic";
import { towerEnvelope } from "./gradient/footprint";
import type { TowerRenderer } from "./tower-view";
import styles from "./hospital.module.css";

function hospitalLighting(renderer: T.WebGLRenderer, scene: T.Scene, blueprint: boolean) {
  if (blueprint) {
    scene.background = new T.Color("white");
    scene.add(new T.AmbientLight(0xffffff, 2));
    const shell = new T.MeshStandardMaterial({ color: "#000000", roughness: 1 });
    return { shell, dispose: () => shell.dispose() };
  }
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const sun = new T.DirectionalLight("#fff1d9", 2.1);
  sun.position.set(-24, 40, 24);
  sun.target.position.set(0, 7, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -43,
    right: 43,
    top: 32,
    bottom: -32,
    near: 0.1,
    far: 115,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.055;
  sun.shadow.bias = -0.0004;
  scene.add(
    sun,
    sun.target,
    new T.HemisphereLight("#e5f3ff", "#a69c8c", 1.05),
  );
  const room = new RoomEnvironment();
  const generator = new T.PMREMGenerator(renderer);
  const env = generator.fromScene(room, 0.035);
  room.dispose();
  generator.dispose();
  const aluminum = createAluminumFinishes(env.texture);
  return {
    shell: aluminum.satin,
    dispose() {
      aluminum.dispose();
      env.dispose();
      sun.shadow.dispose();
    },
  };
}

export default function HospitalScene({
  perspective = false,
  tower,
  gradient = false,
  cloudStudy = false,
  study,
}: {
  perspective?: boolean;
  tower?: TowerRenderer;
  gradient?: boolean;
  cloudStudy?: boolean;
  study?: "original" | "milan" | "terraced";
}) {
  const router = useRouter();
  const blueprint = study !== undefined;
  const milan = study === "milan";
  const terraced = study === "terraced";
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const view = useRef<{
    zoom: (factor: number) => void;
    fit: () => void;
    toggle: () => void;
  } | null>(null);
  const playRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: Boolean(tower) });
    } catch {
      errorRef.current!.hidden = false;
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    const scene = new T.Scene();
    let requestedFrame = 0;
    const invalidate = () => {
      if (!requestedFrame) requestedFrame = requestAnimationFrame(() => {
        requestedFrame = 0;
        towerModel?.reflection.invalidate();
        occlusion?.invalidate();
        cachedFrame?.invalidate();
        render();
      });
    };
    let mounted = true;
    let skyRefreshTimer: number | undefined;
    let reflectionsReady = false;
    function captureReflections(refresh = false) {
      if (!mounted || !towerModel) return;
      towerLighting?.refreshSkyEnvironment();
      towerModel.glazing.capture(renderer, scene, [lighting.shell, ...towerModel.metals], refresh);
      renderer.shadowMap.needsUpdate = true;
      invalidate();
    }
    const assets = new T.LoadingManager(() => {
      if (!mounted || !towerModel) return;
      towerLighting?.bindMaterials();
      captureReflections();
      reflectionsReady = true;
    });
    const towerModel = tower ? tower.build(scene, invalidate, () => {
      renderer.shadowMap.needsUpdate = true;
      invalidate();
    }, Math.min(renderer.capabilities.getMaxAnisotropy(), 8), assets, gradient) : null;
    const sky = towerModel?.gradientSky;
    const environmentSky = sky?.illuminatesTower ? sky : undefined;
    const towerLighting = tower ? tower.lighting(renderer, scene, invalidate, assets, gradient, environmentSky) : null;
    const lighting = towerLighting ?? hospitalLighting(renderer, scene, blueprint);
    const disposeBuilding = towerModel ? towerModel.dispose : milan ? buildMilanHospital(scene) : buildHospital(scene, blueprint, terraced);
    let trafficLayout;
    if (tower && towerModel) {
      trafficLayout = {
        floors: tower.floors, lifts: [towerModel.lift], ramp: [], figureScale: 0.34,
        liftCornerRadius: gradient ? 0.12 : undefined,
        walkersPerFloor: 3, laneSpacing: 4.7, renderLayer:tower.trafficLayer, contactMaterial:towerModel?.contact,
      };
    } else if (milan) {
      trafficLayout = { floors: milanFloors, lifts: [{ x: milanLiftX, z: 3, floors: milanFloors }], laneSpacing: 28, ramp: [] };
    } else if (terraced) {
      trafficLayout = {
        floors: stories, lifts: terracedLifts, ramp: [],
        figureScale: 0.4, liftWidth: terracedLiftWidth, walkersPerFloor: 5,
        galleryScale: (level: number) => terracedBayCount(level) / 12,
        conversationAt: new T.Vector3(20.5, floorY(lowestTerraceLevel) + terraceSlabThickness / 2, 2.9),
      };
    }
    const traffic = createTraffic(scene, lighting.shell, blueprint, trafficLayout);
    traffic.update(0);
    towerLighting?.bindMaterials();
    // The facade is static. Small moving figures use the existing gallery shadows.

    const facadeZ = 4;
    const viewingDistance = tower ? 27 : 32;
    const camera = perspective
      ? new T.PerspectiveCamera(50, 1, 0.2, tower ? 1500 : 500)
      : new T.OrthographicCamera(-35, 35, 18, -18, 0.5, 500);
    const occlusion = tower && towerModel && camera instanceof T.PerspectiveCamera ? tower.occlusion(renderer, scene, camera, towerModel.root) : null;
    const cachedFrame = tower && towerModel ? tower.frame(renderer, scene, camera, towerModel.root, towerModel.glazing.panes, towerModel.projected, sky?.finish) : null;
    const controls = new OrbitControls(camera, canvas);
    const cameraKit = blueprint
      ? createSettingsKit("Hospital camera", {
          height: [17, 0, 50, 0.25],
        }, "hospital-blueprint-framing", true)
      : tower ? createSettingsKit("Tower camera", {
          startHeight: [tower.roof + 4.5, 0, 90, 0.25],
          endHeight: [5, 1, 40, 0.25],
        }, gradient ? "hospital-gradient-camera" : "hospital-tower-camera", true)
      : createSettingsKit("Hospital camera", {
          startHeight: [24, 0, 50, 0.25],
          endHeight: [12, 0, 50, 0.25],
        }, "hospital-camera");
    const lightDefaults = { ...tower?.lightDefaults };
    if (gradient) delete lightDefaults.riverReflections;
    const gradientLightKit = tower && gradient && towerModel?.floorFinish
      ? createSettingsKit("Tower lighting", {
          ...lightDefaults,
          "interiorFloorSkyFill (%)": [50, 0, 100, 1],
          fullyMatteStone: true,
        }, "hospital-gradient-lighting", true)
      : null;
    const lightKit = gradientLightKit ?? (tower ? createSettingsKit("Tower lighting", lightDefaults, "hospital-tower-lighting", true) : null);
    const applyLighting = () => {
      if (!lightKit || !towerLighting || !towerModel || !tower) return;
      if (towerModel.floorFinish && gradientLightKit) {
        const values = gradientLightKit.values;
        towerModel.floorFinish.skyFill.value = values["interiorFloorSkyFill (%)"] / 100;
        towerModel.floorFinish.matte.value = Number(values.fullyMatteStone);
      }
      const settings = { ...tower.lightDefaults, ...lightKit.values };
      towerLighting.apply(settings);
      towerModel.setPracticalLights(settings.wardLights, settings.entranceLights, settings.contactShadows);
      towerModel.glazing.set(settings.skyReflections);
      towerModel.horizon.water?.(settings.riverReflections);
      towerModel.reflection.set(settings.pavingReflections);
      occlusion?.enable(settings.contactShadows);
      cachedFrame?.setGlow(settings.fixtureGlow);
      invalidate();
    };
    lightKit?.subscribe(applyLighting);
    applyLighting();
    const interiorColorsKit = towerModel?.connectInteriorColors?.(invalidate);
    const projectedGlassKit = towerModel?.connectProjectedGlass?.(invalidate);
    const skyKit = sky?.connectControls?.((skyChanged = true) => {
      invalidate();
      // The backdrop and facade update immediately. Recapture the room probes
      // once the sky slider settles, without adding work to animation frames.
      if (skyChanged && environmentSky && reflectionsReady) {
        window.clearTimeout(skyRefreshTimer);
        skyRefreshTimer = window.setTimeout(() => captureReflections(true), 220);
      }
    });
    const tourControls = gradient ? createSettingsKit("Tower controls", {
      hideDesignElements: false,
      showRooftopLogo: false,
      animateSpheros: false,
      zoomOut: { type: "action", label: "Zoom out" },
      zoomIn: { type: "action", label: "Zoom in" },
      compareSkies: { type: "action", label: "Compare cloud studies" },
      recenter: { type: "action", label: "Recenter view" },
    }, "hospital-gradient-controls", true, (action) => {
      if (action === "compareSkies") router.push("/sandbox/cloud-studies");
      if (action === "zoomOut") view.current?.zoom(0.8);
      if (action === "zoomIn") view.current?.zoom(1.25);
      if (action === "recenter" || action === "resetToDefaults") view.current?.fit();
    }) : null;
    const dialRoot = createDialRoot({ theme: "light", versions: "menu", defaultOpen: !tower });
    const home = new T.Vector3(0, 0, 1.4);
    const fit = () => {
      controls.target.copy(home);
      camera.position.copy(home);
      if (perspective) {
        // Square to the long facade: only its depth lines have a finite vanishing point.
        camera.position.z = facadeZ + viewingDistance;
        if (tower && !gradient) {
          camera.position.x += 4.5;
          camera.position.y += 1.6;
        }
      } else if (blueprint) {
        camera.position.z += 80;
      } else {
        camera.position.add(new T.Vector3(9.46, 20.68, 220));
      }
      camera.zoom = 1;
      camera.updateProjectionMatrix();
      controls.update();
    };
    fit();
    controls.enableRotate = false;
    controls.enableZoom = false;
    controls.enablePan = true;
    controls.minZoom = 0.82;
    controls.maxZoom = 5;
    if (perspective) {
      controls.minDistance = 10;
      controls.maxDistance = 80;
    }
    controls.mouseButtons.LEFT = T.MOUSE.PAN;
    controls.touches.ONE = null;
    canvas.style.removeProperty("touch-action");
    const render = () => {
      towerLighting?.update(controls.target.y);
      occlusion?.render();
      if (cachedFrame) cachedFrame.render();
      else renderer.render(scene, camera);
    };
    controls.addEventListener("change", render);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const tour = tower ? canvas.closest<HTMLElement>("section") : null;
    const centeredIntro = tour?.querySelector<HTMLElement>("[data-centered]");
    const headline = centeredIntro?.querySelector("h1");
    let markViewHeight = 0;
    let startHeightAdjustment = 0;
    function alignIntro() {
      const settings = cameraKit.values;
      if (cloudStudy || !headline || !centeredIntro || !tower || !markViewHeight || !("startHeight" in settings)) return;
      const h = canvas.clientHeight;
      const gap = T.MathUtils.clamp(h * 0.045, 16, 44);
      const introBottom = centeredIntro.offsetHeight;
      const headlineCenter = headline.offsetTop + headline.offsetHeight / 2;
      const minimumSky = Math.max(introBottom + gap, 2 * (introBottom - headlineCenter + gap));
      const minimumRise = (minimumSky / h - 0.5) * markViewHeight;
      startHeightAdjustment = Math.max(0, minimumRise - (4.5 - 3.2));
      // Project the top of the rooftop mark at the start of the tour.
      const rise = settings.startHeight + startHeightAdjustment - (tower.roof + 3.2);
      const skyHeight = h * (0.5 + rise / markViewHeight);
      const shift = Math.max(0, Math.min(skyHeight / 2 - headlineCenter, skyHeight - introBottom - gap));
      centeredIntro.style.setProperty("--copy-shift", `${shift}px`);
    }
    const updateCameraHeight = () => {
      const settings = cameraKit.values;
      let nextHeight: number;
      if ("height" in settings) {
        nextHeight = settings.height;
      } else {
        const bounds = (tour ?? canvas).getBoundingClientRect();
        const travel = tour ? bounds.height - canvas.clientHeight : bounds.height;
        const progress = travel > 0 && (tour || !reducedMotion.matches)
          ? T.MathUtils.clamp(-bounds.top / travel, 0, 1) : 0;
        nextHeight = T.MathUtils.lerp(settings.startHeight + startHeightAdjustment, settings.endHeight, progress);
      }
      // Translate the camera and its target together, preserving any manual pan or zoom.
      const rise = nextHeight - home.y;
      home.y = nextHeight;
      camera.position.y += rise;
      controls.target.y += rise;
      return rise !== 0;
    };
    const refreshCamera = () => {
      if (updateCameraHeight() && !frame) render();
    };
    if (!blueprint) {
      window.addEventListener("scroll", refreshCamera, { passive: true });
      reducedMotion.addEventListener("change", refreshCamera);
    }
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      const aspect = w / h;
      if (tower) {
        const centeredX = gradient ? (towerEnvelope.left + towerEnvelope.right) / 2 : aspect > 1 ? -2.2 : -1;
        camera.position.x += centeredX - home.x;
        controls.target.x += centeredX - home.x;
        home.x = centeredX;
      }
      const width = tower ? Math.max(14, (cloudStudy ? 14.8 : 18.5) * aspect) : blueprint ? Math.max(milan ? 98 : 76, 40 * aspect) : Math.max(69, 36 * aspect);
      const height = width / aspect;
      if (centeredIntro) {
        const markDepth = facadeZ + viewingDistance - 0.8;
        markViewHeight = height * markDepth / viewingDistance;
        alignIntro();
      }
      updateCameraHeight();
      if (camera instanceof T.PerspectiveCamera) {
        // Frame the same width at the facade for both projections, even on resize.
        camera.aspect = aspect;
        camera.fov = T.MathUtils.radToDeg(
          2 * Math.atan(height / (2 * viewingDistance)),
        );
      } else {
        camera.left = -width / 2;
        camera.right = width / 2;
        camera.top = height / 2;
        camera.bottom = -camera.top;
      }
      camera.updateProjectionMatrix();
      sky?.frame?.(camera);
      renderer.setSize(w, h, false);
      render();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    if (centeredIntro) observer.observe(centeredIntro);
    // Populate the static shadow once using the architecture layer.
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    resize();
    cameraKit.subscribe(() => {
      alignIntro();
      refreshCamera();
    });
    let elapsed = 0,
      previous = 0;
    let heroVisible = true;
    let running = tourControls?.values.animateSpheros ?? !reducedMotion.matches;
    const playbackButton = playRef.current;
    const updateButton = () => {
      if (playbackButton) playbackButton.textContent = running ? "Pause" : "Play";
    };
    updateButton();
    const animate = (now: number) => {
      elapsed += (now - previous) / 1000;
      previous = now;
      traffic.update(elapsed);
      render();
      frame = requestAnimationFrame(animate);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      if (running && heroVisible && !document.hidden) {
        previous = performance.now();
        frame = requestAnimationFrame(animate);
      }
    };
    const visibility = new IntersectionObserver(([entry]) => {
      heroVisible = entry.isIntersecting;
      sync();
    });
    visibility.observe(canvas);
    view.current = {
      zoom(factor) {
        if (perspective) {
          const distance = T.MathUtils.clamp(
            controls.getDistance() / factor,
            controls.minDistance,
            controls.maxDistance,
          );
          camera.position
            .sub(controls.target)
            .setLength(distance)
            .add(controls.target);
          controls.update();
        } else {
          camera.zoom = T.MathUtils.clamp(
            camera.zoom * factor,
            controls.minZoom,
            controls.maxZoom,
          );
          camera.updateProjectionMatrix();
        }
        render();
      },
      fit() {
        fit();
        render();
      },
      toggle() {
        running = !running;
        updateButton();
        sync();
      },
    };
    tourControls?.subscribe(({ animateSpheros, hideDesignElements, showRooftopLogo }) => {
      towerModel?.setRooftopLogo(showRooftopLogo);
      if (centeredIntro) centeredIntro.inert = hideDesignElements;
      dialRoot.element.classList.toggle(styles.captureControls, hideDesignElements);
      if (running === animateSpheros) return;
      running = animateSpheros;
      sync();
    });
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      mounted = false;
      window.clearTimeout(skyRefreshTimer);
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", sync);
      view.current = null;
      observer.disconnect();
      visibility.disconnect();
      window.removeEventListener("scroll", refreshCamera);
      reducedMotion.removeEventListener("change", refreshCamera);
      controls.removeEventListener("change", render);
      controls.dispose();
      cameraKit.destroy();
      tourControls?.destroy();
      if (centeredIntro) centeredIntro.inert = false;
      lightKit?.destroy();
      skyKit?.destroy();
      interiorColorsKit?.destroy();
      projectedGlassKit?.destroy();
      cancelAnimationFrame(requestedFrame);
      dialRoot.destroy();
      traffic.dispose();
      disposeBuilding();
      cachedFrame?.dispose();
      occlusion?.dispose();
      lighting.dispose();
      renderer.dispose();
    };
  }, [perspective, blueprint, milan, terraced, tower, gradient, cloudStudy, router]);

  return (
    <>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        role="img"
        aria-label={tower ? `${tower.floors}-story hospital tower with open wards and Spheros` : milan
          ? "Five-floor hospital elevation with two angular glass wings, linked galleries, and moving Spheros"
          : terraced ? "Hospital elevation with a rooftop cross, three descending terraces, and two Spheros taking turns nodding on the lowest roof terrace"
          : "Wide cutaway of a six-floor hospital with tiny Spheros riding an exterior ramp and lift"}
      />
      <p className={styles.error} ref={errorRef} hidden>
        Enable WebGL 2 to view the hospital.
      </p>
      {!gradient && <div className={styles.tools} role="group" aria-label={tower ? "Tower controls" : "Elevation controls"}>
        <Link
          href={
            perspective ? "/sandbox/hospital/elevation" : "/sandbox/hospital/perspective"
          }
        >
          {tower ? "Wide view" : perspective ? "Elevation" : "Perspective"}
        </Link>
        <Link href={blueprint ? "/sandbox/hospital/elevation" : "/sandbox/hospital/blueprint"}>
          {blueprint ? "Elevation" : "Blueprint"}
        </Link>
        <button ref={playRef} onClick={() => view.current?.toggle()}>
          Pause
        </button>
        <button aria-label="Zoom out" onClick={() => view.current?.zoom(0.8)}>
          −
        </button>
        <button aria-label="Zoom in" onClick={() => view.current?.zoom(1.25)}>
          +
        </button>
        <button onClick={() => view.current?.fit()}>Fit view</button>
      </div>}
    </>
  );
}
