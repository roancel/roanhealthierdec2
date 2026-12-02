import * as T from "three";
import type { DialConfig } from "dialkit/vanilla";
import { createSettingsKit } from "../../settings-kit";
import { capsuleOutline } from "./footprint";

const controls = {
  "floor transparency (%)": [95, 0, 100, 1],
  "floor blur (%)": [34, 0, 100, 1],
  "edge glow (%)": [100, 0, 300, 1],
  "window seam glow (%)": [100, 0, 300, 1],
} satisfies DialConfig;

const defaultEmission = 2.4;

function projectionLine(name: string) {
  const material = new T.MeshStandardMaterial({
    name, color: "#ffffff", emissive: "#ffffff", emissiveIntensity: defaultEmission, toneMapped: false,
  });
  material.userData.fixture = true;
  material.userData.glowColor = new T.Color(1, 1, 1);
  return material;
}

function setGlow(material: T.MeshStandardMaterial, percent: number) {
  const gain = percent / 100;
  material.emissiveIntensity = defaultEmission * gain;
  material.userData.glowColor.setScalar(gain);
}

// Rough transmission samples successively softer mip levels of the scene behind the plate.
export function projectedGlass() {
  const plate = new T.MeshPhysicalMaterial({
    name: "Frosted floor glass",
    color: "#f4fcff",
    transmission: controls["floor transparency (%)"][0] / 100,
    roughness: controls["floor blur (%)"][0] / 100,
    ior: 1.45,
    thickness: 0.38,
    specularIntensity: 0.45,
    emissive: "#e6f5ff",
    emissiveIntensity: 0.065,
  });
  // A milkier finish keeps small furniture silhouettes visible against the sky.
  const interior = plate.clone();
  interior.name = "Frosted interior glass";
  interior.color.set("#ffffff");
  interior.transmission = 0.59;
  interior.roughness = 0.44;
  interior.thickness = 0.22;

  const edge = projectionLine("Floor edge");
  const seam = projectionLine("Window seam");
  function connectControls(invalidate: () => void) {
    const kit = createSettingsKit("Projected glass", controls, "hospital-projected-glass", true);
    kit.subscribe(values => {
      plate.transmission = values["floor transparency (%)"] / 100;
      plate.roughness = values["floor blur (%)"] / 100;
      setGlow(edge, values["edge glow (%)"]);
      setGlow(seam, values["window seam glow (%)"]);
      invalidate();
    });
    return kit;
  }
  return { plate, interior, edge, seam, connectControls };
}

// A narrow luminous band follows the crown of each rounded glass edge.
export function projectedRim(left: number, right: number, back: number, front: number) {
  const outline = capsuleOutline(left - 0.006, right + 0.006, back - 0.006, front + 0.006);
  const inside = capsuleOutline(left + 0.035, right - 0.035, back + 0.035, front - 0.035);
  outline.holes.push(new T.Path(inside.getPoints(32).reverse()));
  return new T.ExtrudeGeometry(outline, { depth: 0.055, bevelEnabled: false, curveSegments: 32 }).rotateX(-Math.PI / 2);
}
