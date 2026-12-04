import type { Placement } from "./field-layout";

/**
 * The research field, as laid out in the field composer on Dec 4: the pieces in it, where each sits on the sheet (its top left,
 * sheet pixels) and how large. Every other piece starts out of it. The composer's Reset comes back to this.
 */
export const FIELD_DEFAULT: Record<string, Placement> = {
  "records": { on: true, x: 36, y: 224, scale: 1.26 },
  "genes": { on: true, x: 1425, y: 593, scale: 1 },
  "fig-3": { on: true, x: 677, y: 865, scale: 1 },
  "table-2": { on: true, x: 391, y: 1077, scale: 1 },
  "fig-11": { on: true, x: 1422, y: -56, scale: 1 },
  "table-1": { on: true, x: 464, y: -73, scale: 1.07 },
  "resistance": { on: true, x: 1077, y: 95, scale: 1.19 },
  "fig-6": { on: true, x: 371, y: 429, scale: 1.08 },
  "exons": { on: true, x: 24, y: 957, scale: 1.35 },
  "fig-8": { on: true, x: 958, y: 1077, scale: 1 },
  "trials": { on: true, x: 1426, y: 211, scale: 1 },
  "guideline": { on: true, x: 678, y: 719, scale: 1 },
  "table-3": { on: true, x: 392, y: 718, scale: 1 },
  "d3-whisker-chart": { on: true, x: 23, y: 20, scale: 0.74 },
  "d3-box-grid": { on: true, x: 1030, y: 466, scale: 1.43 },
  "d3-profile-match": { on: true, x: -13, y: 635, scale: 1.43 },
  "d3-detached-match": { on: true, x: 603, y: 151, scale: 0.62 },
  "d3-literature": { on: true, x: 1246, y: 863, scale: 1.07 },
  "d3-guidance": { on: true, x: 479, y: 179, scale: 1 },
};

/** Where the largest orb's middle rests, in turn (sheet pixels), as set in the field composer on Dec 4. */
export const REST_IDS = ["rest-1", "rest-2", "rest-3"] as const;
export const REST_DEFAULT: Record<(typeof REST_IDS)[number], Placement> = {
  "rest-1": { on: true, x: 1275, y: 961, scale: 1 },
  "rest-2": { on: true, x: 704, y: 284, scale: 1 },
  "rest-3": { on: true, x: 348, y: 946, scale: 1 },
};
