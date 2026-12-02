import { createSettingsKit } from "../settings-kit";
import { LINEUP_PRESETS, type LineupPreset } from "./palettes";
import type { SpherePatternMode } from "./dipping-material";
import type { FloorSurfaceMode, StageLayoutMode } from "./floor-surface";

export type StudioBackdrop = "Charcoal gallery" | "Warm slate" | "Deep midnight" | "Light studio";

export const BACKDROP_DEFAULT_COLORS: Record<StudioBackdrop, string> = {
  "Charcoal gallery": "#1b1b21",
  "Warm slate": "#241f1d",
  "Deep midnight": "#09090d",
  "Light studio": "#ffffff",
};

export interface LampSettings {
  pattern: SpherePatternMode;
  patternSeedOffset: number;
  fixedTopCap: boolean;
  breathingStripes: boolean;
  lineup: LineupPreset;
  showTraces: boolean;
  glow: number;
  contrast: number;
  layerGradient: number;
  bloomStrength: number;
  bulbWarmth: number;
  bandSoftness: number;
  speed: number;
  playing: boolean;
}

export interface StudioSettings {
  backdrop: StudioBackdrop;
  backgroundColor: string;
  ambientLight: number;
  stage: StageLayoutMode;
  surface: FloorSurfaceMode;
  floorReflections: number;
  floorLight: number;
  glassGloss: number;
  sphereReflections: number;
  headPattern: boolean;
}

export interface GradientSettings {
  ease: [number, number, number, number];
  stop1: number;
  stop2: number;
  midpointBlend: number;
  chromaRichness: number;
  crownGlow: number;
  gradientShift: number;
  headLift: number;
  tiltSpread: number;
}

export const DEFAULT_GRADIENT_SETTINGS: GradientSettings = {
  ease: [0.28, 0.14, 0.72, 0.86],
  stop1: 0.34,
  stop2: 0.67,
  midpointBlend: 0.48,
  chromaRichness: 0.62,
  crownGlow: 0.19,
  gradientShift: 0.0,
  headLift: -0.04,
  tiltSpread: 0.24,
};

const STUDIO_STORAGE_KEY = "healthier:glowing-spheres:dialkit:v1";
const SKY_STORAGE_KEY = "healthier:glowing-spheres:sky:dialkit:v1";

interface SavedDialState {
  patternVersion?: number;
  lamp?: Partial<LampSettings>;
  studio?: Partial<StudioSettings>;
  gradient?: Partial<GradientSettings>;
}

const patternOptions: SpherePatternMode[] = [
  "Rich gradient",
  "Geometric mosaic",
  "Vertical stripes",
  "Six-pole rings",
  "Mixed arrangements",
  "Graphic circles",
  "Hemisphere & quarters",
  "Dipped stripes",
];
const lineupOptions = Object.keys(LINEUP_PRESETS) as LineupPreset[];
const backdropOptions: StudioBackdrop[] = [
  "Charcoal gallery",
  "Warm slate",
  "Deep midnight",
  "Light studio",
];
const stageOptions: StageLayoutMode[] = ["Architectural shelf", "Open floor"];
const surfaceOptions: FloorSurfaceMode[] = ["Smoked glass", "Mirror glass", "Satin matte"];

function loadSavedState(storageKey: string): SavedDialState {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as SavedDialState) : {};
  } catch {
    return {};
  }
}

function writeSavedState(storageKey: string, next: SavedDialState) {
  try {
    if (!next.lamp && !next.studio && !next.gradient) {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    }
  } catch {
    // Ignore storage quota / private browsing errors.
  }
}

function isValidEase(value: unknown): value is [number, number, number, number] {
  return (
    Array.isArray(value) &&
    value.length === 4 &&
    value.every((n) => typeof n === "number" && Number.isFinite(n))
  );
}

export function mountGlowingControls(
  onLampChange: (settings: LampSettings) => void,
  onStudioChange: (settings: StudioSettings) => void,
  onGradientChange: (settings: GradientSettings) => void,
  onReplayEntrance: () => void,
  variant: "studio" | "sky" = "studio",
) {
  const isSky = variant === "sky";
  const storageKey = isSky ? SKY_STORAGE_KEY : STUDIO_STORAGE_KEY;
  const saved = loadSavedState(storageKey);
  let patternSeedOffset =
    typeof saved.lamp?.patternSeedOffset === "number" && Number.isFinite(saved.lamp.patternSeedOffset)
      ? saved.lamp.patternSeedOffset
      : 0;
  let hydrating = true;

  const defaultPattern: SpherePatternMode = isSky ? "Geometric mosaic" : "Rich gradient";
  const defaultFixedCap = !isSky;

  const lampKit = createSettingsKit(
    "Lamp spheres",
    {
      replayEntrance: { type: "action", label: "Replay Entrance" },
      showTraces: true,
      pattern: {
        type: "select",
        options: patternOptions,
        default: defaultPattern,
      },
      shufflePattern: { type: "action", label: "Shuffle Pattern" },
      fixedTopCap: defaultFixedCap,
      breathingStripes: true,
      lineup: {
        type: "select",
        options: lineupOptions,
        default: "Hero · Patient + 4 Helpers" satisfies LineupPreset,
      },
      glow: [1.12, 0.35, 1.9, 0.02],
      contrast: [1.0, 0.2, 1.4, 0.02],
      layerGradient: [1.0, 0, 2.0, 0.05],
      bloomStrength: [0.12, 0, 1.0, 0.01],
      bulbWarmth: [0.45, 0, 1, 0.02],
      bandSoftness: [0.0035, 0.001, 0.05, 0.001],
      speed: [0.85, 0, 2.2, 0.05],
      playing: false,
    },
    "glowing-spheres-lamps",
    false,
    (action) => {
      if (action === "replayEntrance") {
        onReplayEntrance();
      } else if (action === "shufflePattern") {
        patternSeedOffset += 1;
        emitLamp(true);
      } else if (action === "resetToDefaults") {
        patternSeedOffset = 0;
        const current = loadSavedState(storageKey);
        delete current.lamp;
        writeSavedState(storageKey, current);
        emitLamp(false);
      }
    },
  );

  let lastBackdrop: StudioBackdrop =
    saved.studio?.backdrop && backdropOptions.includes(saved.studio.backdrop)
      ? saved.studio.backdrop
      : "Charcoal gallery";

  const sharedSurfaceControls = {
    ambientLight: [isSky ? 0.92 : 0.72, 0, 2.0, 0.05] as [number, number, number, number],
    stage: {
      type: "select" as const,
      options: stageOptions,
      default: "Architectural shelf" satisfies StageLayoutMode,
    },
    surface: {
      type: "select" as const,
      options: surfaceOptions,
      default: "Smoked glass" satisfies FloorSurfaceMode,
    },
    floorReflections: [1.0, 0, 2.0, 0.05] as [number, number, number, number],
    floorLight: [0.55, 0, 2.0, 0.05] as [number, number, number, number],
    glassGloss: [1.0, 0, 1, 0.02] as [number, number, number, number],
    sphereReflections: [1.0, 0, 2.2, 0.05] as [number, number, number, number],
    headPattern: true,
  };

  const skyKit = isSky
    ? createSettingsKit(
        "Sky & Surface",
        {
          ...sharedSurfaceControls,
        },
        "glowing-spheres-sky-surface",
        false,
        (action) => {
          if (action === "resetToDefaults") {
            const current = loadSavedState(storageKey);
            delete current.studio;
            writeSavedState(storageKey, current);
            emitStudio(false);
          }
        },
      )
    : null;

  const studioKit = !isSky
    ? createSettingsKit(
        "Scene & Surface",
        {
          backdrop: {
            type: "select" as const,
            options: backdropOptions,
            default: "Charcoal gallery" satisfies StudioBackdrop,
          },
          backgroundColor: BACKDROP_DEFAULT_COLORS["Charcoal gallery"],
          ...sharedSurfaceControls,
        },
        "glowing-spheres-studio",
        false,
        (action) => {
          if (action === "resetToDefaults") {
            lastBackdrop = "Charcoal gallery";
            const current = loadSavedState(storageKey);
            delete current.studio;
            writeSavedState(storageKey, current);
            emitStudio(false);
          }
        },
      )
    : null;

  let lastEase: [number, number, number, number] = isValidEase(saved.gradient?.ease)
    ? [...saved.gradient.ease]
    : [...DEFAULT_GRADIENT_SETTINGS.ease];

  const gradientKit = createSettingsKit(
    "Rich gradient",
    {
      curve: {
        type: "easing" as const,
        duration: 1.0,
        ease: [...DEFAULT_GRADIENT_SETTINGS.ease] as [number, number, number, number],
      },
      stop1: [DEFAULT_GRADIENT_SETTINGS.stop1, 0.05, 0.85, 0.01],
      stop2: [DEFAULT_GRADIENT_SETTINGS.stop2, 0.15, 0.95, 0.01],
      midpointBlend: [DEFAULT_GRADIENT_SETTINGS.midpointBlend, 0, 1, 0.02],
      chromaRichness: [DEFAULT_GRADIENT_SETTINGS.chromaRichness, 0, 1.5, 0.02],
      crownGlow: [DEFAULT_GRADIENT_SETTINGS.crownGlow, 0.04, 0.6, 0.01],
      gradientShift: [DEFAULT_GRADIENT_SETTINGS.gradientShift, -0.45, 0.45, 0.01],
      headLift: [DEFAULT_GRADIENT_SETTINGS.headLift, -0.35, 0.35, 0.01],
      tiltSpread: [DEFAULT_GRADIENT_SETTINGS.tiltSpread, 0, 1.0, 0.02],
    },
    "glowing-spheres-gradient",
    false,
    (action) => {
      if (action === "resetToDefaults") {
        lastEase = [...DEFAULT_GRADIENT_SETTINGS.ease];
        const current = loadSavedState(storageKey);
        delete current.gradient;
        writeSavedState(storageKey, current);
        emitGradient(false);
      }
    },
  );

  // Hydrate any locally saved DialKit parameters while preserving declared factory defaults for Reset to Defaults.
  if (saved.lamp) {
    const s = saved.lamp;
    const minVersion = isSky ? 5 : 6;
    if ((saved.patternVersion ?? 0) >= minVersion && s.pattern && patternOptions.includes(s.pattern)) {
      lampKit.setValue("pattern", s.pattern);
    }
    if ((saved.patternVersion ?? 0) >= minVersion && typeof s.fixedTopCap === "boolean") {
      lampKit.setValue("fixedTopCap", s.fixedTopCap);
    }
    if (typeof s.breathingStripes === "boolean") lampKit.setValue("breathingStripes", s.breathingStripes);
    if (s.lineup && lineupOptions.includes(s.lineup)) lampKit.setValue("lineup", s.lineup);
    if (typeof s.showTraces === "boolean") lampKit.setValue("showTraces", s.showTraces);
    if (typeof s.glow === "number") lampKit.setValue("glow", s.glow);
    if (typeof s.contrast === "number") lampKit.setValue("contrast", s.contrast);
    if (typeof s.layerGradient === "number") lampKit.setValue("layerGradient", s.layerGradient);
    if (typeof s.bloomStrength === "number") lampKit.setValue("bloomStrength", s.bloomStrength);
    if (typeof s.bulbWarmth === "number") lampKit.setValue("bulbWarmth", s.bulbWarmth);
    if (typeof s.bandSoftness === "number") lampKit.setValue("bandSoftness", s.bandSoftness);
    if (typeof s.speed === "number") lampKit.setValue("speed", s.speed);
    if (typeof s.playing === "boolean") lampKit.setValue("playing", s.playing);
  }

  if (saved.studio) {
    const s = saved.studio;
    if (skyKit) {
      if (typeof s.ambientLight === "number") skyKit.setValue("ambientLight", s.ambientLight);
      if (s.stage && stageOptions.includes(s.stage)) skyKit.setValue("stage", s.stage);
      if (s.surface && surfaceOptions.includes(s.surface)) skyKit.setValue("surface", s.surface);
      if (typeof s.floorReflections === "number") skyKit.setValue("floorReflections", s.floorReflections);
      if (typeof s.floorLight === "number") skyKit.setValue("floorLight", s.floorLight);
      if (typeof s.glassGloss === "number") skyKit.setValue("glassGloss", s.glassGloss);
      if (typeof s.sphereReflections === "number") skyKit.setValue("sphereReflections", s.sphereReflections);
      if (typeof s.headPattern === "boolean") skyKit.setValue("headPattern", s.headPattern);
    } else if (studioKit) {
      if (s.backdrop && backdropOptions.includes(s.backdrop)) studioKit.setValue("backdrop", s.backdrop);
      if (typeof s.backgroundColor === "string") studioKit.setValue("backgroundColor", s.backgroundColor);
      if (typeof s.ambientLight === "number") studioKit.setValue("ambientLight", s.ambientLight);
      if (s.stage && stageOptions.includes(s.stage)) studioKit.setValue("stage", s.stage);
      if (s.surface && surfaceOptions.includes(s.surface)) studioKit.setValue("surface", s.surface);
      if (typeof s.floorReflections === "number") studioKit.setValue("floorReflections", s.floorReflections);
      if (typeof s.floorLight === "number") studioKit.setValue("floorLight", s.floorLight);
      if (typeof s.glassGloss === "number") studioKit.setValue("glassGloss", s.glassGloss);
      if (typeof s.sphereReflections === "number") studioKit.setValue("sphereReflections", s.sphereReflections);
      if (typeof s.headPattern === "boolean") studioKit.setValue("headPattern", s.headPattern);
    }
  }

  if (saved.gradient) {
    const g = saved.gradient;
    if (isValidEase(g.ease)) {
      lastEase = [...g.ease];
      gradientKit.setValue("curve", { type: "easing", duration: 1.0, ease: [...g.ease] });
    }
    if (typeof g.stop1 === "number") gradientKit.setValue("stop1", g.stop1);
    if (typeof g.stop2 === "number") gradientKit.setValue("stop2", g.stop2);
    if (typeof g.midpointBlend === "number") gradientKit.setValue("midpointBlend", g.midpointBlend);
    if (typeof g.chromaRichness === "number") gradientKit.setValue("chromaRichness", g.chromaRichness);
    if (typeof g.crownGlow === "number") gradientKit.setValue("crownGlow", g.crownGlow);
    if (typeof g.gradientShift === "number") gradientKit.setValue("gradientShift", g.gradientShift);
    if (typeof g.headLift === "number") gradientKit.setValue("headLift", g.headLift);
    if (typeof g.tiltSpread === "number") gradientKit.setValue("tiltSpread", g.tiltSpread);
  }

  hydrating = false;

  function emitLamp(persist: boolean) {
    const v = lampKit.values;
    const settings: LampSettings = {
      pattern: v.pattern as SpherePatternMode,
      patternSeedOffset,
      fixedTopCap: v.fixedTopCap,
      breathingStripes: v.breathingStripes,
      lineup: v.lineup as LineupPreset,
      showTraces: v.showTraces,
      glow: v.glow,
      contrast: v.contrast,
      layerGradient: v.layerGradient,
      bloomStrength: v.bloomStrength,
      bulbWarmth: v.bulbWarmth,
      bandSoftness: v.bandSoftness,
      speed: v.speed,
      playing: v.playing,
    };
    if (persist && !hydrating) {
      const current = loadSavedState(storageKey);
      current.patternVersion = 6;
      current.lamp = settings;
      writeSavedState(storageKey, current);
    }
    onLampChange(settings);
  }

  function emitStudio(persist: boolean) {
    let settings: StudioSettings;
    if (skyKit) {
      const v = skyKit.values;
      settings = {
        backdrop: "Light studio",
        backgroundColor: "#a9d5f4",
        ambientLight: v.ambientLight,
        stage: v.stage as StageLayoutMode,
        surface: v.surface as FloorSurfaceMode,
        floorReflections: v.floorReflections,
        floorLight: v.floorLight,
        glassGloss: v.glassGloss,
        sphereReflections: v.sphereReflections,
        headPattern: v.headPattern,
      };
    } else {
      const v = studioKit!.values;
      const nextBackdrop = v.backdrop as StudioBackdrop;
      if (nextBackdrop !== lastBackdrop) {
        lastBackdrop = nextBackdrop;
        const presetHex = BACKDROP_DEFAULT_COLORS[nextBackdrop];
        if (v.backgroundColor !== presetHex) {
          studioKit!.setValue("backgroundColor", presetHex);
          return;
        }
      }
      settings = {
        backdrop: nextBackdrop,
        backgroundColor: v.backgroundColor,
        ambientLight: v.ambientLight,
        stage: v.stage as StageLayoutMode,
        surface: v.surface as FloorSurfaceMode,
        floorReflections: v.floorReflections,
        floorLight: v.floorLight,
        glassGloss: v.glassGloss,
        sphereReflections: v.sphereReflections,
        headPattern: v.headPattern,
      };
    }
    if (persist && !hydrating) {
      const current = loadSavedState(storageKey);
      current.studio = settings;
      writeSavedState(storageKey, current);
    }
    onStudioChange(settings);
  }

  function emitGradient(persist: boolean) {
    const v = gradientKit.values;
    if (v.curve.type === "easing" && isValidEase(v.curve.ease)) {
      lastEase = [...v.curve.ease];
    }
    const settings: GradientSettings = {
      ease: [...lastEase],
      stop1: v.stop1,
      stop2: v.stop2,
      midpointBlend: v.midpointBlend,
      chromaRichness: v.chromaRichness,
      crownGlow: v.crownGlow,
      gradientShift: v.gradientShift,
      headLift: v.headLift,
      tiltSpread: v.tiltSpread,
    };
    if (persist && !hydrating) {
      const current = loadSavedState(storageKey);
      current.gradient = settings;
      writeSavedState(storageKey, current);
      // If the user edits the gradient curve while viewing another pattern, switch to Rich gradient
      // immediately so their curve adjustments are visible live.
      if (lampKit.values.pattern !== "Rich gradient") {
        lampKit.setValue("pattern", "Rich gradient");
      }
    }
    onGradientChange(settings);
  }

  let lampInitial = true;
  lampKit.subscribe(() => {
    const persist = !lampInitial;
    lampInitial = false;
    emitLamp(persist);
  });

  let studioInitial = true;
  const activeSurfaceKit = skyKit ?? studioKit!;
  activeSurfaceKit.subscribe(() => {
    const persist = !studioInitial;
    studioInitial = false;
    emitStudio(persist);
  });

  let gradientInitial = true;
  gradientKit.subscribe(() => {
    const persist = !gradientInitial;
    gradientInitial = false;
    emitGradient(persist);
  });

  return () => {
    lampKit.destroy();
    activeSurfaceKit.destroy();
    gradientKit.destroy();
  };
}
