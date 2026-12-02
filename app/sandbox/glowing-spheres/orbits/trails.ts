import * as THREE from "three";
import { AGENT_TRACES } from "../glowing-scene";

/** The original thoughts, shared out between the two Spheros as one running stream each. */
export const TRAILS = [0, 1].map((index) => {
  const specs = AGENT_TRACES.filter((_, i) => i % 2 === index);
  return { id: specs[0].id, thoughts: specs[0].bursts.flatMap((_, i) => specs.flatMap((spec) => spec.bursts[i] ?? [])) };
});

const THINKING = "Thinking…";
const MAX_VISIBLE = 2;
/** Two showing, plus spares still rising out of sight. */
export const CHIP_COUNT = MAX_VISIBLE + 2;
const SLOWEST = 1.5;
const FASTEST = 0.42;

/** Streams one Sphero's thoughts at the pace it is moving, or holds a single card while it stops to think. */
export function createTrail(stack: HTMLElement, thoughts: string[], color: string) {
  // Newest first. The last chip is always the one longest gone, ready for reuse.
  const chips = Array.from(stack.children) as HTMLElement[];
  stack.style.setProperty("--trace-bg-chip", color);
  const anchor = new THREE.Vector3();
  const rowHeight = () => (chips[0].offsetHeight || 22) + 5;
  let next = 0;
  let progress = 0.7;
  let holding = false;
  let cleared = true;

  /** Bring a card in at the bottom. Everything above moves up a row, and only `keep` cards stay. */
  function push(text: string, keep: number) {
    const chip = chips.pop()!;
    chips.unshift(chip);
    chip.dataset.phase = "hidden";
    chip.dataset.age = "0";
    chip.textContent = text;
    chip.style.setProperty("--slot-y", "0px");
    // Apply the starting position before it animates.
    void chip.offsetWidth;
    chip.dataset.phase = "visible";
    const row = rowHeight();
    chips.slice(1).forEach((other, i) => {
      if (other.dataset.phase === "hidden") return;
      other.dataset.age = String(i + 1);
      other.style.setProperty("--slot-y", `${-(i + 1) * row}px`);
      if (i + 1 >= keep) other.dataset.phase = "exiting";
    });
    cleared = false;
  }

  return {
    /** `pace` runs from 0 at a standstill to 1 at full dash. */
    update(dt: number, pace: number, thinking: boolean, shown: boolean) {
      if (!shown) {
        if (!cleared) for (const chip of chips) chip.dataset.phase = "hidden";
        cleared = true;
        holding = false;
        return;
      }
      if (thinking) {
        if (!holding) push(THINKING, 1);
        holding = true;
        progress = 0.85;
        return;
      }
      holding = false;
      // The faster it goes, the more quickly thoughts arrive and pass.
      progress += dt / THREE.MathUtils.lerp(SLOWEST, FASTEST, Math.sqrt(THREE.MathUtils.clamp(pace, 0, 1)));
      if (progress < 1) return;
      progress -= 1;
      push(thoughts[next % thoughts.length], MAX_VISIBLE);
      next += 1;
    },
    /** Keep the stack just above a Sphero's head, inside the canvas and below `top`. */
    place(head: THREE.Mesh, camera: THREE.Camera, width: number, height: number, top: number) {
      anchor.copy(head.position);
      anchor.y += head.scale.y + 0.14;
      anchor.project(camera);
      const chipWidth = Math.max(...chips.slice(0, MAX_VISIBLE).map(({ offsetWidth }) => offsetWidth));
      const x = (anchor.x * 0.5 + 0.5) * width - 24;
      const y = (-anchor.y * 0.5 + 0.5) * height;
      const left = Math.max(12, Math.min(width - chipWidth - 12, x));
      stack.style.transform = `translate(${left}px, ${Math.max(top + MAX_VISIBLE * rowHeight(), y)}px)`;
    },
  };
}
