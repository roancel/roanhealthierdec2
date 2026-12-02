/** Redraws the page's [data-ink] elements into a canvas, so the glass can refract them in place. */
export function drawInk(canvas: HTMLCanvasElement, page: HTMLElement, ratio: number) {
  const origin = page.getBoundingClientRect();
  canvas.width = Math.round(origin.width * ratio);
  canvas.height = Math.round(origin.height * ratio);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(ratio, 0, 0, ratio, -origin.left * ratio, -origin.top * ratio);
  for (const element of page.querySelectorAll<HTMLElement>("[data-ink]")) {
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    ctx.globalAlpha = Number(style.opacity);
    if (element.dataset.ink === "image") {
      const image = element as HTMLImageElement;
      if (image.complete && image.naturalWidth) ctx.drawImage(image, box.left, box.top, box.width, box.height);
    } else if (element.dataset.ink === "box") {
      ctx.fillStyle = style.backgroundColor;
      ctx.beginPath();
      ctx.roundRect(box.left, box.top, box.width, box.height, Math.min(parseFloat(style.borderRadius), box.height / 2));
      ctx.fill();
    } else {
      ctx.fillStyle = style.color;
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      ctx.textBaseline = "alphabetic";
      const ascent = ctx.measureText("H").fontBoundingBoxAscent;
      const node = element.firstChild as Text;
      const range = document.createRange();
      // One character at a time, at its laid-out position, keeps the page's own kerning and tracking.
      for (let i = 0; i < node.length; i++) {
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const glyph = range.getBoundingClientRect();
        ctx.fillText(node.data[i], glyph.left, glyph.top + ascent);
      }
    }
  }
}
