import { createSettingsKit } from "../../settings-kit";
import { BACKDROP_DEFAULT_COLORS, DEFAULT_GRADIENT_SETTINGS as defaults } from "../glowing-controls";

type Ease = [number, number, number, number];
type Saved = Record<string, Record<string, unknown>>;

const STORAGE_KEY = "healthier:gradient-spheros:dialkit:v1";

function loadSaved(): Saved {
  try {
    return (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Saved | null) ?? {};
  } catch {
    return {};
  }
}

export function mountGradientControls(onChange: () => void) {
  const gradient = createSettingsKit("Gradient", {
    curve: { type: "easing" as const, duration: 1, ease: [...defaults.ease] as Ease },
    stop1: [defaults.stop1, 0.05, 0.85, 0.01] as Ease,
    stop2: [defaults.stop2, 0.15, 0.95, 0.01] as Ease,
    midpointBlend: [defaults.midpointBlend, 0, 1, 0.02] as Ease,
    chromaRichness: [defaults.chromaRichness, 0, 1.5, 0.02] as Ease,
    crownGlow: [defaults.crownGlow, 0.04, 0.6, 0.01] as Ease,
    gradientShift: [defaults.gradientShift, -0.45, 0.45, 0.01] as Ease,
    headLift: [defaults.headLift, -0.35, 0.35, 0.01] as Ease,
    tiltSpread: [defaults.tiltSpread, 0, 1, 0.02] as Ease,
  }, "gradient-spheros-gradient");

  const scene = createSettingsKit("Scene & motion", {
    backgroundColor: BACKDROP_DEFAULT_COLORS["Charcoal gallery"],
    glow: [1.12, 0.35, 1.9, 0.02] as Ease,
    bulbWarmth: [0.45, 0, 1, 0.02] as Ease,
    bloomStrength: [0.12, 0, 1, 0.01] as Ease,
    ambientLight: [0.72, 0, 2, 0.05] as Ease,
    floorLight: [0.55, 0, 2, 0.05] as Ease,
    floorReflections: [1, 0, 2, 0.05] as Ease,
    sphereReflections: [1, 0, 2.2, 0.05] as Ease,
    playing: !matchMedia("(prefers-reduced-motion: reduce)").matches,
    sway: [1, 0, 2, 0.05] as Ease,
    gaze: [1, 0, 1.6, 0.05] as Ease,
  }, "gradient-spheros-scene");

  // Restore saved tuning on top of the declared defaults, which Reset to Defaults still returns to.
  const saved = loadSaved();
  for (const [name, kit] of [["gradient", gradient], ["scene", scene]] as const) {
    const setValue = kit.setValue as (path: string, value: unknown) => void;
    for (const [key, value] of Object.entries(saved[name] ?? {})) {
      const current = (kit.values as Record<string, unknown>)[key];
      if (current !== undefined && typeof current === typeof value) setValue.call(kit, key, value);
    }
  }

  let ready = false;
  const changed = () => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ gradient: gradient.values, scene: scene.values }));
    } catch {
      // Storage can be unavailable in private browsing; tuning still applies to this visit.
    }
    onChange();
  };
  const stops = [gradient.subscribe(changed), scene.subscribe(changed)];
  ready = true;

  let ease: Ease = [...defaults.ease];
  return {
    get gradient() {
      const { curve } = gradient.values;
      // The curve editor can also emit springs; only an easing curve maps onto color stops.
      if (curve.type === "easing") ease = curve.ease as Ease;
      return { ...gradient.values, ease };
    },
    get scene() {
      return scene.values;
    },
    destroy() {
      for (const stop of stops) stop();
      gradient.destroy();
      scene.destroy();
    },
  };
}
