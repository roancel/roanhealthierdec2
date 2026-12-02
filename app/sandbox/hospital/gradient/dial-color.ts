import * as T from "three";

export function createDialColorSetter() {
  const pixel = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  // DialKit accepts CSS colors including OKLCH and Display P3. Resolve to the renderer's sRGB gamut.
  return function setColor(target: T.Color, value: string) {
    if (/^#[\da-f]{6}$/i.test(value)) {
      target.set(value);
      return;
    }
    pixel.clearRect(0, 0, 1, 1);
    pixel.fillStyle = value;
    pixel.fillRect(0, 0, 1, 1);
    const [r, g, b] = pixel.getImageData(0, 0, 1, 1).data;
    target.setRGB(r / 255, g / 255, b / 255, T.SRGBColorSpace);
  };
}
