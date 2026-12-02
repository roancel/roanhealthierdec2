export type PaletteId = "green" | "blue" | "pink" | "orange" | "beige";

export interface LampPalette {
  id: PaletteId;
  label: string;
  /** Luminous milky-opal lower cap (unpainted blown glass) */
  base: string;
  /** First translucent paint dip (vibrant glowing middle band) */
  band1: string;
  /** Second paint dip (deep, luminous saturated upper band) */
  band2: string;
  /** Third dip / crown (dramatic dark tinted glass dome) */
  band3: string;
  /** Color of the real PointLight cast onto the floor and nearby spheres */
  lightColor: string;
  /** Subtle colored floor radiance pool beneath the rolling sphere */
  haloColor: string;
  /** Vivid, high-contrast solid background color for stacked thought chips (white text) */
  chipColor: string;
}

export const LAMP_PALETTES: Record<PaletteId, LampPalette> = {
  green: {
    id: "green",
    label: "Green",
    base: "#d4fbe0",
    band1: "#08df69",
    band2: "#04822e",
    band3: "#023311",
    lightColor: "#26e87c",
    haloColor: "#14cf68",
    chipColor: "#068c3a",
  },
  blue: {
    id: "blue",
    label: "Blue",
    base: "#d4e6ff",
    band1: "#0059ff",
    band2: "#041f9c",
    band3: "#020c40",
    lightColor: "#2b7aff",
    haloColor: "#125eff",
    chipColor: "#1449e8",
  },
  pink: {
    id: "pink",
    label: "Pink",
    base: "#ffd4e7",
    band1: "#ff2982",
    band2: "#a80d52",
    band3: "#3d041f",
    lightColor: "#ff5ca4",
    haloColor: "#f22e82",
    chipColor: "#d91668",
  },
  orange: {
    id: "orange",
    label: "Orange",
    base: "#ffe0c4",
    band1: "#ff6b08",
    band2: "#ba3004",
    band3: "#471002",
    lightColor: "#ff8833",
    haloColor: "#f26410",
    chipColor: "#d64506",
  },
  beige: {
    id: "beige",
    label: "Cashmere beige",
    base: "#f6ebd7",
    band1: "#e6cfa9",
    band2: "#a67f58",
    band3: "#47311e",
    lightColor: "#f7d4a3",
    haloColor: "#d9b584",
    chipColor: "#7a5b3b",
  },
};

export const PALETTE_ORDER: PaletteId[] = ["green", "blue", "pink", "orange", "beige"];

export const PALETTE_LABELS = PALETTE_ORDER.map((id) => LAMP_PALETTES[id].label);

export function paletteIdFromLabel(label: string): PaletteId {
  const match = PALETTE_ORDER.find((id) => LAMP_PALETTES[id].label === label);
  return match ?? "green";
}

export type LineupPreset =
  | "Hero · Patient + 4 Helpers"
  | "Four · Vibrant"
  | "Five · All Vibrant + Beige"
  | "Four · Warm (+ Beige)";

export const LINEUP_PRESETS: Record<LineupPreset, PaletteId[]> = {
  "Hero · Patient + 4 Helpers": ["beige", "green", "pink", "orange", "blue"],
  "Four · Vibrant": ["green", "blue", "pink", "orange"],
  "Five · All Vibrant + Beige": ["green", "blue", "pink", "orange", "beige"],
  "Four · Warm (+ Beige)": ["beige", "green", "pink", "orange"],
};
