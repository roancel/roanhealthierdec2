import { createDialKit, type DialConfig } from "dialkit/vanilla";
import { Color, MathUtils, type MeshStandardMaterial, type SpotLight } from "three";
import { createSettingsKit } from "./settings-kit";
import type { createAluminumFinishes } from "./aluminum";

const satinName = "Satin anodized";
const brushedName = "Linear brushed";
const turnedName = "Lathe turned";

export function mountFinishControls(
  aluminum: ReturnType<typeof createAluminumFinishes>,
  showMaterial: (material: MeshStandardMaterial) => void,
) {
  const selector = createDialKit("Body material", {
    finish: { type: "select", options: [satinName, brushedName, turnedName], default: satinName },
  });
  let settings: { destroy(): void } | undefined;
  let active = "";

  selector.subscribe(({ finish }) => {
    if (active === finish) return;
    active = finish;
    settings?.destroy();

    if (finish === satinName) {
      const kit = createSettingsKit(satinName, {
        roughness: [0.53, 0, 1, 0.01],
        grainStrength: [1, 0, 4, 0.05],
        grainSize: [1, 0.25, 6, 0.05],
        grainRelief: [1, 0, 6, 0.05],
        grainImage: { type: "image" },
        tint: "#edeef0",
        metalness: [1, 0, 1, 0.01],
        reflectionIntensity: [1, 0, 3, 0.05],
      }, "sphero-body-" + finish);
      settings = kit;
      kit.subscribe((v) => {
        const material = aluminum.satin;
        material.roughness = v.roughness;
        material.bumpScale = 0.0003 * v.grainRelief;
        material.color.set(v.tint);
        material.metalness = v.metalness;
        material.envMapIntensity = v.reflectionIntensity;
        aluminum.setGrain(v.grainStrength, v.grainSize);
        const refresh = () => {
          if (active === satinName) showMaterial(material);
        };
        aluminum.setGrainImage(v.grainImage, refresh).catch(() => {
          if (active === satinName && kit.values.grainImage === v.grainImage) kit.setValue("grainImage", "");
        });
        refresh();
      });
    } else if (finish === brushedName) {
      const kit = createSettingsKit(brushedName, {
        roughness: [0.34, 0, 1, 0.01],
        anisotropy: [0.62, 0, 1, 0.01],
        highlightAngle: [90, 0, 180, 1],
      }, "sphero-body-" + finish);
      settings = kit;
      kit.subscribe((v) => {
        aluminum.brushed.roughness = v.roughness;
        aluminum.brushed.anisotropy = v.anisotropy;
        aluminum.brushed.anisotropyRotation = v.highlightAngle * Math.PI / 180;
        showMaterial(aluminum.brushed);
      });
    } else {
      const kit = createSettingsKit(turnedName, {
        roughness: [0.31, 0, 1, 0.01],
        grooveDepth: [1, 0, 4, 0.05],
        grooveDensity: [15, 1, 40, 1],
      }, "sphero-body-" + finish);
      settings = kit;
      kit.subscribe((v) => {
        aluminum.turned.roughness = v.roughness;
        aluminum.turned.normalScale.setScalar(v.grooveDepth);
        aluminum.turned.normalMap!.repeat.y = v.grooveDensity;
        showMaterial(aluminum.turned);
      });
    }
  });
  return () => {
    active = "";
    selector.destroy();
    settings?.destroy();
  };
}

type ShadowSettings = { castStrength: number; contactStrength: number; softness: number };

export function mountLightingControls(
  light: SpotLight,
  refresh: (lightMode: boolean, shadows?: ShadowSettings) => void,
) {
  const selector = createSettingsKit("Lighting", {
    setup: { type: "select", options: ["V2 Light", "V1 Dark"], default: "V2 Light" },
  }, "sphero-lighting-setup");
  const darkPosition = light.position.clone();
  const darkColor = light.color.clone();
  const darkIntensity = light.intensity;
  const darkBeam = MathUtils.radToDeg(light.angle) * 2;
  const cool = new Color("#c5deff");
  const warm = new Color("#ffa450");
  let active = "";
  let settings: { destroy(): void } | undefined;

  selector.subscribe(({ setup }) => {
    if (active === setup) return;
    active = setup;
    settings?.destroy();
    const lightMode = setup === "V2 Light";
    const baseColor = lightMode ? new Color("#fffaf4") : darkColor;
    const controls = {
      positionX: [lightMode ? -3 : darkPosition.x, -12, 12, 0.05],
      positionY: [lightMode ? 8 : darkPosition.y, 0.25, 12, 0.05],
      positionZ: [lightMode ? 3 : darkPosition.z, -12, 12, 0.05],
      intensity: [lightMode ? 165 : darkIntensity, 0, 1200, 1],
      warmth: [50, 0, 100, 1],
      beamWidthDegrees: [lightMode ? 105 : darkBeam, 5, 160, 0.1],
    } satisfies DialConfig;

    function updateLight(v: Record<keyof typeof controls, number>) {
      light.position.set(v.positionX, v.positionY, v.positionZ);
      light.intensity = v.intensity;
      light.color.copy(baseColor).lerp(v.warmth < 50 ? cool : warm, Math.abs(v.warmth - 50) / 50);
      light.angle = MathUtils.degToRad(v.beamWidthDegrees) / 2;
    }

    if (lightMode) {
      const kit = createSettingsKit("Light studio", {
        ...controls,
        castStrength: [0.16, 0, 1, 0.01],
        contactStrength: [0.28, 0, 1, 0.01],
        softness: [9, 1, 24, 0.5],
      }, "sphero-light-studio", true);
      settings = kit;
      kit.subscribe((v) => {
        updateLight(v);
        refresh(true, v);
      });
    } else {
      const kit = createSettingsKit("Dark studio", controls, "sphero-lighting", true);
      settings = kit;
      kit.subscribe((v) => {
        updateLight(v);
        refresh(false);
      });
    }
  });
  return () => {
    selector.destroy();
    settings?.destroy();
  };
}

export function mountMotionControls(setPlaying: (playing: boolean) => void) {
  const kit = createSettingsKit("Motion", {
    playing: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  }, "sphero-motion", true);
  kit.subscribe(({ playing }) => setPlaying(playing));
  return () => kit.destroy();
}
