import { composeRecord } from "./metadata";
import type { Circle } from "./hover";

export interface TypeSettings {
  showType: boolean;
  size: number;
  offset: number;
  share: number;
  charactersPerSecond: number;
  fade: number;
  opacity: number;
}

const TRACKING = 0.04;
const FAMILY = '"ABC Diatype Mono", ui-monospace, Menlo, monospace';
const TURN = Math.PI * 2;

interface Snake {
  text: string;
  /** Letters typed so far, with a fraction; negative while waiting to begin. */
  head: number;
  start: number;
  /** A canvas the size of the circle, redrawn only as letters come and go; the browser just moves it. */
  layer: HTMLCanvasElement;
  printed: number;
  wiped: number;
  /** How the layer was laid out; zero cells means it has to be laid out anew. */
  radius: number;
  cells: number;
  length: number;
  shown: boolean;
}

/** Types metadata around each circle without end: a letter is struck in front as one fades from the back. */
export function createTypeRings(container: HTMLElement, count: number) {
  const snakes: Snake[] = Array.from({ length: count }, (_, i) => {
    const layer = document.createElement("canvas");
    layer.style.cssText = "position:absolute;left:0;top:0;display:none;transform-origin:0 0;will-change:transform";
    container.append(layer);
    return { text: composeRecord(i), head: 0, start: 0, layer, printed: 0, wiped: 0, radius: 1, cells: 0, length: 0, shown: false };
  });
  const ruler = document.createElement("canvas").getContext("2d")!;
  let ratio = 1;

  function restart() {
    snakes.forEach((snake, i) => {
      // Each begins a little later and, by the golden angle, somewhere else.
      Object.assign(snake, { head: -5 * i, start: i * 2.39996, cells: 0 });
    });
  }
  restart();

  /** Lays every circle out again where it is, without starting its line over. */
  function relayout() {
    for (const snake of snakes) snake.cells = 0;
  }

  function resize(density: number) {
    ratio = density;
    relayout();
  }

  function draw(dt: number, circles: Circle[], s: TypeSettings, width: number, height: number) {
    const font = `500 ${s.size}px ${FAMILY}`;
    ruler.font = font;
    const advance = ruler.measureText("M").width + s.size * TRACKING;
    container.style.opacity = String(s.opacity);
    circles.forEach((circle, i) => {
      const snake = snakes[i];
      const { layer } = snake;
      const ready = s.showType && circle.presence >= 0.9;
      if (ready) snake.head += dt * s.charactersPerSecond;
      const radius = circle.radius + s.offset;
      const reach = radius + s.size;
      const x = width / 2 + circle.x;
      const y = height / 2 - circle.y;
      const seen = ready && snake.head >= 0 && x > -reach && y > -reach && x < width + reach && y < height + reach;
      if (seen !== snake.shown) {
        snake.shown = seen;
        layer.style.display = seen ? "block" : "none";
      }
      if (!seen) return;
      const print = layer.getContext("2d")!;
      if (!snake.cells) {
        snake.radius = radius;
        // A whole number of letters to a lap, so each lap lands on the same places.
        snake.cells = Math.floor((TURN * radius) / advance);
        snake.length = Math.max(1, Math.min(snake.cells - 2, Math.round(snake.cells * s.share)));
        // Also clears what was there; whatever should be showing is set again below.
        layer.width = layer.height = Math.ceil((radius + s.size * 2) * 2 * ratio);
        layer.style.width = layer.style.height = `${layer.width / ratio}px`;
        print.font = font;
        print.textAlign = "center";
        print.textBaseline = "alphabetic";
        print.fillStyle = "#000";
        snake.printed = snake.wiped = Math.max(0, Math.floor(snake.head - snake.length));
      }
      const middle = layer.width / 2;
      const step = TURN / snake.cells;
      /** Turns the layer's context to stand on the rim where a letter belongs. */
      const stand = (n: number) => {
        const [c, d] = [Math.cos(n * step) * ratio, Math.sin(n * step) * ratio];
        print.setTransform(c, d, -d, c, middle + d * snake.radius, middle - c * snake.radius);
      };
      const set = (n: number, alpha: number) => {
        stand(n);
        print.globalAlpha = alpha;
        print.fillText(snake.text[n % snake.text.length], 0, s.size * 0.35);
      };
      const wipe = (n: number) => {
        stand(n);
        print.clearRect(-advance / 2, -s.size, advance, s.size * 2);
      };
      // The line only changes when a letter is struck, so nothing is drawn in between.
      if (snake.printed <= snake.head) {
        for (; snake.printed <= snake.head; snake.printed++) set(snake.printed, 1);
        const tail = snake.printed - snake.length;
        for (; snake.wiped < tail; snake.wiped++) wipe(snake.wiped);
        const fade = Math.max(1, Math.min(s.fade, snake.length));
        for (let n = Math.max(0, tail); n < tail + fade; n++) {
          wipe(n);
          set(n, (n - tail + 1) / (fade + 1));
        }
      }
      // Tilting brings circles nearer and farther; the type keeps its place on the rim.
      const half = middle / ratio;
      layer.style.transform = `translate3d(${x}px,${y}px,0) rotate(${snake.start}rad) scale(${radius / snake.radius}) translate(${-half}px,${-half}px)`;
    });
  }

  function destroy() {
    for (const { layer } of snakes) layer.remove();
  }

  return { draw, resize, restart, relayout, destroy };
}
