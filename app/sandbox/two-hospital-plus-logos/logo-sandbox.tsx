"use client";

import { useEffect, useState } from "react";
import { createDialRoot, type DialConfig } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import { createSettingsKit } from "../settings-kit";
import { defaultPlus, defaults, plusPair } from "./plus-pair";
import styles from "./logos.module.css";

const plusControls = {
  ...defaultPlus,
  _collapsed: true,
  thicknessPercent: [defaultPlus.thicknessPercent, 2, 96, 1],
  roundingPercent: [defaultPlus.roundingPercent, 0, 100, 1],
} satisfies DialConfig;

const controls = {
  previewSizePx: [defaults.previewSizePx, 12, 400, 1],
  spacingPercent: [defaults.spacingPercent, 0, 150, 1],
  leftPlus: { ...plusControls, left: defaults.leftPlus.left },
  rightPlus: plusControls,
} satisfies DialConfig;

export default function LogoSandbox() {
  const [settings, setSettings] = useState(defaults);

  useEffect(() => {
    const kit = createSettingsKit("Two Hospital Plus Logos", controls, "two-hospital-plus-logos");
    const root = createDialRoot({ theme: "light", versions: "menu" });
    kit.subscribe(setSettings);
    return () => {
      kit.destroy();
      root.destroy();
    };
  }, []);

  const { left, right, rightX, width, height, top } = plusPair(settings);
  const scale = settings.previewSizePx / 100;

  return (
    <main className={styles.stage} aria-label="Two Hospital Plus Logos">
      <svg
        className={styles.logo}
        role="img"
        aria-label="Two black hospital plus symbols"
        viewBox={`${left.left} ${top} ${width} ${height}`}
        width={width * scale}
        height={height * scale}
        fill="#000"
      >
        <path d={left.path} />
        <path d={right.path} transform={`translate(${rightX} 0)`} />
      </svg>
    </main>
  );
}
