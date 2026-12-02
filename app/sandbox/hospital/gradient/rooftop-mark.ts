import * as T from "three";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import { defaults, plusPair } from "../../two-hospital-plus-logos/plus-pair";

export function rooftopMark() {
  const { left, right, rightX, height } = plusPair(defaults);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg">
    <path d="${left.path}"/><path d="${right.path}" transform="translate(${rightX} 0)"/>
  </svg>`;
  const shapes = new SVGLoader().parse(svg).paths.flatMap(path => SVGLoader.createShapes(path));
  const geometry = new T.ExtrudeGeometry(shapes, {
    depth: 18, bevelEnabled: true, bevelSize: 0.55, bevelThickness: 0.55, bevelSegments: 4, curveSegments: 12,
  });
  // SVG y runs downward. Stand the mark upright with its two feet on the roof.
  const scale = 3.2 / height;
  geometry.rotateX(Math.PI).scale(scale, scale, scale).center();
  geometry.computeBoundingBox();
  geometry.translate(0, -geometry.boundingBox!.min.y, 0);
  geometry.name = "Healthier rooftop mark";
  return geometry;
}
