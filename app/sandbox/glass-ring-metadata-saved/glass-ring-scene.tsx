"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { createDialRoot } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import { createDialColorSetter } from "../hospital/gradient/dial-color";
import { MAX_COUNT, TILE, glassFragment, glassVertex, lightFragment, lightVertex } from "./glass-shader";
import { appear, spinLeft } from "./entrance";
import { createHover, type Circle } from "./hover";
import { createPalette } from "./palette";
import { createAdaptiveQuality } from "./resolution";
import { mountRingControls } from "./ring-controls";
import { hoverDirection, stepHue, type PaletteName } from "./palettes";
import { createTypeRings } from "./type-rings";
import styles from "./glass-ring.module.css";

/** Glass thickness, as a fraction of the sphere radius. */
const WALL = 0.02;
/** The Figma frame, which fills the page at one Figma pixel per --u. */
const FRAME = { width: 1131, height: 1080 };
/** A long lens: enough perspective to read as space, little enough to keep the circles round. */
const FOV = 14;
/** Traced pixels, at most, which keeps three traces within reach of ordinary graphics memory. */
const MAX_PIXELS = 3e6;
/** Seconds for one rotation at speed 1. */
const ROTATION_SECONDS = 30;
/** The farthest the ring may move between two traces, in degrees. */
const MAX_STEP = 6;
/** The least time one trace takes to glide into the next, in seconds. */
const SHORTEST_BLEND = 0.35;

/** Tracing settings, best first. `slices` spreads one trace over that many frames. */
const FINE = { samples: 4, faintest: 0.006, slices: 32 };
const BRISK = { samples: 1, faintest: 0.015, slices: 14 };
const ROUGH = { samples: 1, faintest: 0.04, slices: 1 };
const MOVING = { samples: 2, faintest: 0.015, slices: 1 };

/** One trace of the glass, and when in the ring's motion it was made. */
interface Key {
  target: THREE.WebGLRenderTarget;
  at: number;
}

export default function GlassRingScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const typeRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, powerPreference: "high-performance" });
    } catch {
      errorRef.current!.hidden = false;
      return;
    }
    renderer.setClearColor(0x000000, 0);

    const traceScene = new THREE.Scene();
    const lightScene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 1);

    const vectors = () => Array.from({ length: MAX_COUNT }, () => new THREE.Vector3());
    const createKey = (): Key => ({
      target: new THREE.WebGLRenderTarget(1, 1, {
        count: 4, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false,
      }),
      at: 0,
    });
    // The page shows something between two finished traces while the next one is made in slices.
    const keys = [createKey(), createKey(), createKey()];
    let [from, to, next] = keys;

    // Only marks out which pixels each sphere covers; the shaders find the exact surface.
    const geometry = new THREE.IcosahedronGeometry(1.06, 4);
    const tileGeometry = new THREE.PlaneGeometry(1, 1);
    const centers = vectors();
    const orientations = centers.map((_, i) => new THREE.Matrix3().setFromMatrix4(
      new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i * 1.9, i * 2.7 + 0.4, i * 0.8)),
    ));
    const glass = {
      uRadius: { value: 1 },
      uWall: { value: WALL },
      uIor: { value: 1.5 },
      uRipple: { value: 0 },
      uBacklight: { value: 1 },
      uCenters: { value: centers },
      uCount: { value: 1 },
      uReach: { value: 1 },
      uFaintest: { value: 0.006 },
      uRimSamples: { value: 4 },
      uSpins: { value: orientations.map((orientation) => orientation.clone()) },
      uBlend: { value: 0 },
    };
    const drift = new THREE.Vector2();
    const lighting = {
      uFrom: { value: from.target.textures },
      uTo: { value: to.target.textures },
      uBetween: { value: 0 },
      uDrift: { value: drift },
      uColor: { value: 1 },
      // The white at the center: radius, blur and opacity, in drawn pixels.
      uGlow: { value: new THREE.Vector3() },
      uMiddle: { value: new THREE.Vector2() },
      uFloodEdge: { value: 0.5 },
    };
    const material = (vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader,
        fragmentShader,
        transparent: true,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        depthTest: false,
        uniforms,
      });
    const spheres = centers.map((_, i) => {
      const palette = createPalette();
      const own = {
        uMean: { value: palette.mean },
        uHarmonics: { value: palette.harmonics },
        uTile: { value: new THREE.Vector4() },
        uCenter: { value: new THREE.Vector3() },
        uRight: { value: new THREE.Vector3() },
        uUp: { value: new THREE.Vector3() },
        uRadius: { value: 1 },
        uOutward: { value: new THREE.Vector2() },
        uFlood: { value: 1 },
        uOpacity: { value: 1 },
        uTraceTile: { value: new THREE.Vector4() },
        uTileBehind: { value: new THREE.Vector4() },
        uBehind: { value: 0 },
        uHue: { value: 0 },
      };
      const { uMean, uHarmonics, uTile, uTraceTile, uTileBehind, uBehind, uCenter, uRight, uUp, uRadius, uOutward, uFlood, uOpacity, uHue } = own;
      const traced = new THREE.Mesh(tileGeometry, material(glassVertex, glassFragment, { ...glass, uTile: uTraceTile, uCenter, uRight, uUp, uIndex: { value: i } }));
      traced.frustumCulled = false;
      const lit = new THREE.Mesh(geometry, material(lightVertex, lightFragment, { ...lighting, uMean, uHarmonics, uTile, uTileBehind, uBehind, uRadius, uOutward, uFlood, uOpacity, uHue }));
      traceScene.add(traced);
      lightScene.add(lit);
      return { traced, lit, own, palette };
    });

    // Seconds of motion so far at speed 1; every pose follows from it.
    let moment = 0;
    // Seconds since the entrance began; it is over for anyone who prefers reduced motion.
    let entered = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1e6 : 0;
    const adaptive = createAdaptiveQuality();
    const { glass: dials, color: colorDials, motion, spin, entrance, center, hover: hoverDials, type } = mountRingControls(() => {
      moment = 0;
      restart();
    }, () => {
      entered = 0;
      moment = 0;
      rings.restart();
      restart();
    });
    const dialRoot = createDialRoot({ versions: "menu", theme: "light", defaultOpen: false });

    const ring = { unit: 1, radius: 1, distance: 1 };
    const euler = new THREE.Euler();
    const matrix = new THREE.Matrix4();
    const posture = new THREE.Matrix3();
    const forward = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const wave = (cycles: number) => Math.sin(cycles * Math.PI * 2);
    const moving = () => spin.values.spinning && spin.values.speed > 0;
    /** The ring's quickest movement, in degrees a second. */
    const briskness = () => {
      const { speed, tiltRange, turnRange } = spin.values;
      return speed * (360 / ROTATION_SECONDS + Math.PI * 2 * (tiltRange / 17 + turnRange / 23));
    };
    const lasting = (quality: typeof FINE) => (quality.slices / 60) * 1.3;
    /** At a gentle pace a sphere's traces stay so alike that one can glide into the next. */
    const gliding = () => briskness() * lasting(BRISK) <= MAX_STEP;

    const setPose = (at: number) => {
      const s = dials.values;
      euler.set(
        THREE.MathUtils.degToRad(s.tilt + wave(at / 17) * spin.values.tiltRange),
        THREE.MathUtils.degToRad(s.turn + wave(at / 23) * spin.values.turnRange),
        -THREE.MathUtils.degToRad(s.rotation) - (at / ROTATION_SECONDS) * Math.PI * 2,
        "YXZ",
      );
    };
    /** Puts a sphere `slot` places clockwise of the first. */
    const placeSphere = (target: THREE.Vector3, slot: number) => {
      const a = Math.PI / 2 - (slot / dials.values.circles) * Math.PI * 2;
      target.set(Math.cos(a), Math.sin(a), 0).applyEuler(euler).multiplyScalar(ring.distance);
      target.x += 0.5 * ring.unit;
      target.y -= 0.5 * ring.unit;
    };

    /** Traces one slice of a key, bottom to top, or all of it. */
    const trace = (key: Key, quality: typeof FINE, slice = 0, slices = 1) => {
      const size = glass.uRadius.value;
      setPose(key.at);
      posture.setFromMatrix4(matrix.makeRotationFromEuler(euler)).transpose();
      spheres.forEach(({ traced, own }, i) => {
        if (!traced.visible) return;
        const center = own.uCenter.value;
        placeSphere(center, i);
        forward.copy(center).sub(camera.position).normalize();
        own.uRight.value.crossVectors(forward, up).normalize();
        own.uUp.value.crossVectors(own.uRight.value, forward).multiplyScalar(size * TILE);
        own.uRight.value.multiplyScalar(size * TILE);
        centers[i].copy(center).divideScalar(size);
        glass.uSpins.value[i].multiplyMatrices(orientations[i], posture);
      });
      glass.uFaintest.value = quality.faintest;
      glass.uRimSamples.value = quality.samples;
      const { target } = key;
      const bottom = Math.floor((target.height * slice) / slices);
      target.scissorTest = true;
      target.scissor.set(0, bottom, target.width, Math.floor((target.height * (slice + 1)) / slices) - bottom);
      renderer.setRenderTarget(target);
      renderer.render(traceScene, camera);
      renderer.setRenderTarget(null);
    };

    const hover = createHover(canvas.closest("main")!, MAX_COUNT);
    const circles: Circle[] = Array.from({ length: MAX_COUNT }, () => ({ x: 0, y: 0, radius: 0, depth: 0, shown: false, presence: 0 }));
    const leanAxis = new THREE.Vector3();
    const picked = new THREE.Color();
    // Each circle's color as shown, and the one it is on its way to.
    const hues = Array.from({ length: MAX_COUNT }, () => new THREE.Color());
    const goals = Array.from({ length: MAX_COUNT }, () => new THREE.Color());
    let painting = false;
    const chosen = () => colorDials.values.palette as PaletteName;
    const paint = (atOnce = false) => {
      const c = colorDials.values;
      const [first, last] = (chosen() === "warm" ? [c.warmFrom, c.warmTo] : [c.coolFrom, c.coolTo]).map((value) => {
        setColor(picked, value);
        // The shader works in display values, like the page itself.
        return picked.clone().convertLinearToSRGB();
      });
      goals.forEach((goal, i) => {
        goal.copy(stepHue(first, last, i, dials.values.circles));
      });
      painting = true;
      if (atOnce) mixPaint(1);
    };
    const mixPaint = (amount: number) => {
      painting = false;
      spheres.forEach(({ palette }, i) => {
        const hue = hues[i].lerp(goals[i], amount);
        if (Math.abs(hue.r - goals[i].r) + Math.abs(hue.g - goals[i].g) + Math.abs(hue.b - goals[i].b) < 0.004) hue.copy(goals[i]);
        else painting = true;
        palette.setColor(hue, colorDials.values.variety);
      });
    };
    /** The gap has to hold two lines of type, one for each neighbor. */
    const gap = () => {
      const { showType, offset, size } = type.values;
      const needed = showType ? (2 * (offset + size * 1.8)) / ring.unit : 0;
      return Math.max(dials.values.gap, needed);
    };
    const setColor = createDialColorSetter();
    // Clocks run in cycles rather than seconds, so changing a speed never makes the color jump.
    const clock = { flow: 0, sway: 0 };
    const placeGlow = () => {
      const { size, blur, opacity } = center.values;
      const pixels = canvas.width / Math.max(1, canvas.clientWidth);
      lighting.uGlow.value.set((size / 2) * ring.unit * pixels, Math.max(0.01, blur) * ring.unit * pixels, opacity);
      lighting.uMiddle.value.set(canvas.width / 2, canvas.height / 2);
    };
    /** Lights the glass as it stands right now, from the two traces around this moment. */
    const show = () => {
      const { color } = colorDials.values;
      const m = motion.values;
      // Two unrelated rhythms, so the softbox wanders instead of circling.
      drift.set(wave(clock.sway), wave(clock.sway * 0.73 + 0.2)).multiplyScalar(m.sway);
      lighting.uBetween.value = from === to ? 1 : THREE.MathUtils.clamp((moment - work.begins) / (work.ends - work.begins), 0, 1);
      lighting.uColor.value = color;
      placeGlow();
      lighting.uFrom.value = from.target.textures;
      lighting.uTo.value = to.target.textures;
      lighting.uFloodEdge.value = entrance.values.colorSoftness;
      setPose(moment);
      // Sphere 0 rests at the top, turned by the dial. Find the one at nine o'clock as the ring starts moving.
      const slot = 360 / dials.values.circles;
      const first = Math.round((270 - dials.values.rotation + entrance.values.spinIn) / slot) % dials.values.circles;
      const behind = spinLeft(entered, dials.values.circles, entrance.values) * dials.values.circles;
      const tiles = Math.floor(behind);
      leanAxis.set(hover.lean.y, -hover.lean.x, 0);
      const leanAngle = THREE.MathUtils.degToRad(leanAxis.length());
      leanAxis.normalize();
      spheres.forEach(({ lit, own, palette }, i) => {
        circles[i].shown = false;
        circles[i].presence = 0;
        if (i >= dials.values.circles) return;
        // It leads, swept over the top from left to right; each next one appears behind it, where it just was.
        const order = (((first - i) % dials.values.circles) + dials.values.circles) % dials.values.circles;
        const shown = appear(entered, order, entrance.values);
        lit.visible = shown > 0;
        placeSphere(lit.position, i - behind);
        // The hovered circle tips toward the viewer, and the whole ring with it.
        lit.position.applyAxisAngle(leanAxis, leanAngle);
        // While the ring whips around, each sphere borrows the traces made for the places it passes.
        const count = dials.values.circles;
        const wrap = (slot: number) => ((slot % count) + count) % count;
        own.uTile.value.copy(tileAt(wrap(i - tiles)));
        own.uTileBehind.value.copy(tileAt(wrap(i - tiles - 1)));
        own.uBehind.value = behind - tiles;
        const reach = Math.hypot(lit.position.x, lit.position.y) || 1;
        own.uOutward.value.set(lit.position.x / reach, lit.position.y / reach);
        own.uRadius.value = glass.uRadius.value * THREE.MathUtils.lerp(entrance.values.startScale, 1, shown);
        // Each circle's color wanders by itself, some one way around and some the other.
        palette.turn(clock.flow * (i % 2 ? -1 : 1) + i * 0.31);
        own.uFlood.value = shown;
        own.uOpacity.value = shown;
        lit.scale.setScalar(own.uRadius.value);
        own.uHue.value = THREE.MathUtils.degToRad(hoverDials.values.hueShift) * hover.amounts[i] * hoverDirection(chosen(), i, dials.values.circles);
        const nearness = camera.position.z / (camera.position.z - lit.position.z);
        Object.assign(circles[i], {
          x: lit.position.x * nearness,
          y: lit.position.y * nearness,
          radius: own.uRadius.value * nearness,
          depth: lit.position.z,
          shown: shown > 0.5,
          presence: shown,
        });
      });
      renderer.render(lightScene, camera);
    };

    /** Progress of the next trace. */
    const work = { slice: 0, quality: FINE, seconds: 0, elapsed: 0, settled: false, begins: 0, ends: 0 };
    const atlas = { columns: 1, rows: 1, tile: 1 };
    const tileRect = new THREE.Vector4();
    const tileAt = (i: number) => tileRect.set(
      (i % atlas.columns) / atlas.columns, Math.floor(i / atlas.columns) / atlas.rows, 1 / atlas.columns, 1 / atlas.rows,
    );
    const fit = (key: Key, scale = 1) => {
      const tile = Math.max(8, Math.round(atlas.tile * scale));
      const [width, height] = [tile * atlas.columns, tile * atlas.rows];
      if (key.target.width !== width || key.target.height !== height) key.target.setSize(width, height);
    };
    const aim = () => {
      // At a brisk pace finish sooner, so the traces stay close enough together to blend.
      work.quality = moving() && briskness() * lasting(FINE) > MAX_STEP ? BRISK : FINE;
      work.slice = 0;
      work.elapsed = 0;
      next.at = moment;
      if (moving()) {
        const wait = Math.max(work.seconds * 1.3, lasting(work.quality));
        const ahead = Math.min(wait * spin.values.speed, (MAX_STEP / briskness()) * spin.values.speed);
        next.at = Math.max(work.ends, moment) + ahead;
      }
      fit(next, adaptive.level.trace);
    };
    /** Something about the glass changed: show a rough trace at once, then make a fine one. */
    const restart = () => {
      if (!canvas.clientWidth || !canvas.clientHeight) return;
      const s = dials.values;
      const { clientWidth: width, clientHeight: height } = canvas;
      ring.unit = Math.min(width / FRAME.width, height / FRAME.height);
      // Circles of radius r on a ring of radius R, with neighbors exactly one gap apart.
      const chord = 2 * Math.sin(Math.PI / s.circles);
      ring.radius = ((s.ringSize / 2) * chord - gap()) / (2 + chord);
      ring.distance = (s.ringSize / 2 - ring.radius) * ring.unit;
      glass.uRadius.value = ring.radius * ring.unit;
      glass.uCount.value = s.circles;
      glass.uReach.value = ring.distance / glass.uRadius.value + 1;
      glass.uIor.value = s.refraction;
      glass.uRipple.value = s.ripple;
      glass.uBacklight.value = s.backlight;
      glass.uBlend.value = colorDials.values.blend;

      // The plane through the ring's middle maps one unit to one CSS pixel.
      const distance = height / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
      const reach = (s.ringSize / 2) * ring.unit;
      camera.aspect = width / height;
      camera.near = Math.max(1, distance - reach * 2);
      camera.far = distance + reach * 2;
      camera.position.z = distance;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      atlas.columns = Math.ceil(Math.sqrt(s.circles));
      atlas.rows = Math.ceil(s.circles / atlas.columns);
      atlas.tile = Math.min(
        Math.ceil(glass.uRadius.value * 2 * TILE * Math.min(devicePixelRatio, 2)),
        Math.floor(Math.sqrt(MAX_PIXELS / (atlas.columns * atlas.rows))),
      );
      spheres.forEach(({ traced, lit, own }, i) => {
        traced.visible = lit.visible = i < s.circles;
        own.uTraceTile.value.copy(tileAt(i));
      });

      work.settled = false;
      work.begins = work.ends = moment;
      hold(ROUGH, adaptive.level.trace);
      if (gliding() || !moving()) aim();
      show();
    };
    /** Traces the ring as it stands and shows that alone. */
    const hold = (quality: typeof FINE, scale = 1) => {
      from = to = keys[0];
      next = keys[1];
      fit(from, scale);
      from.at = moment;
      trace(from, quality);
    };
    const advance = (dt: number) => {
      if (work.settled) return;
      if (work.slice < work.quality.slices) {
        work.elapsed += dt;
        trace(next, { ...work.quality, samples: Math.min(work.quality.samples, adaptive.level.samples) }, work.slice, work.quality.slices);
        work.slice++;
        return;
      }
      // Ready early: wait until the ring has reached the pose it is already showing.
      if (moving() && moment < work.ends - 1e-6) return;
      work.seconds = work.elapsed;
      [from, to] = [to, next];
      // Always from what is on screen now, even when the trace came late, so the light never jumps.
      work.begins = moment;
      work.ends = Math.max(to.at, moment + SHORTEST_BLEND * spin.values.speed);
      if (moving()) {
        next = keys.find((key) => key !== from && key !== to)!;
        aim();
      } else {
        from = to;
        work.settled = true;
      }
    };

    const setDensity = () => {
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * adaptive.level.display);
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    };
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      adaptive.reset();
      setDensity();
      rings.resize(Math.min(devicePixelRatio, 2));
      restart();
    };

    const rings = createTypeRings(typeRef.current!, MAX_COUNT);
    document.fonts.load('500 12px "ABC Diatype Mono"').then(() => rings.relayout());
    paint(true);
    let wasGap = gap();
    let wasPalette = chosen();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    let { blend } = colorDials.values;
    const subscriptions = [
      dials.subscribe(() => {
        paint(true);
        rings.relayout();
        restart();
      }),
      center.subscribe(() => show()),
      colorDials.subscribe(() => {
        // A new palette washes over; a color being picked is shown as it is.
        paint(wasPalette === chosen());
        if (wasPalette !== chosen()) rings.relayout();
        wasPalette = chosen();
        if (blend === colorDials.values.blend) return show();
        blend = colorDials.values.blend;
        restart();
      }),
      type.subscribe(() => {
        paint(true);
        rings.relayout();
        if (wasGap !== gap()) {
          wasGap = gap();
          restart();
        }
      }),
      motion.subscribe(() => show()),
      entrance.subscribe(() => show()),
      spin.subscribe(() => {
        adaptive.reset();
        restart();
      }),
    ];
    let previous = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      frame = requestAnimationFrame(tick);
      const elapsed = (now - previous) / 1000;
      const dt = Math.min(0.05, elapsed);
      previous = now;
      const m = motion.values;
      if (m.playing) {
        clock.flow += (dt * m.flow) / 60;
        clock.sway += dt / m.swaySeconds;
      }
      // A slow first frame should not swallow the start of the entrance.
      entered += dt;
      // A long gap is a hidden tab, not a slow frame. The first second is loading, not drawing.
      if (elapsed < 0.25 && entered > 1 && adaptive.frame(elapsed)) setDensity();
      // Rhythms that never quite line up, so the ring keeps finding new poses.
      if (moving()) moment += dt * spin.values.speed;
      if (moving() && !gliding()) {
        hold(MOVING, adaptive.level.trace * 0.65);
      } else advance(dt);
      if (painting) mixPaint(1 - Math.exp(-dt * 4));
      const hovering = hover.update(dt, circles, hoverDials.values);
      if (moving() || m.playing || hovering || painting || !work.settled || entered < 60) show();
      rings.draw(dt, circles, type.values, canvas.clientWidth, canvas.clientHeight);
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      hover.destroy();
      rings.destroy();
      for (const unsubscribe of subscriptions) unsubscribe();
      for (const kit of [dials, colorDials, motion, spin, entrance, center, hoverDials, type]) kit.destroy();
      dialRoot.destroy();
      for (const { target } of keys) target.dispose();
      for (const { traced, lit } of spheres) {
        traced.material.dispose();
        lit.material.dispose();
      }
      geometry.dispose();
      tileGeometry.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className={styles.canvas} role="img" aria-label="Clear glass spheres in a ring" />
      <div ref={typeRef} className={styles.type} aria-hidden="true" />
      <p ref={errorRef} className={styles.error} hidden>
        Enable WebGL 2 to view the glass ring.
      </p>
    </>
  );
}
