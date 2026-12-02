export const cloudStudies = [
  { id: "photo", title: "Photographed sky", description: "A real afternoon sky captured above a citrus orchard." },
  { id: "baked", title: "Baked cumulus", description: "Sculpted cloud banks lit and rendered once into a panorama." },
  { id: "procedural", title: "Procedural daylight", description: "Atmospheric scattering and layers of noise drawn by a Three.js shader." },
  { id: "volumetric", title: "Live volumetric clouds", description: "Light and shadow sampled through a three-dimensional cloud field." },
] as const;

export type CloudStudyId = typeof cloudStudies[number]["id"];
