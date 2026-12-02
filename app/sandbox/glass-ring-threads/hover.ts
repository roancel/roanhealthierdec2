import * as THREE from "three";

export interface HoverSettings {
  tilt: number;
  easeIn: number;
  easeOut: number;
}

/** A circle as it stands on the page, in CSS pixels from the page's center, y up. */
export interface Circle {
  x: number;
  y: number;
  radius: number;
  depth: number;
  shown: boolean;
  /** How far it has appeared, 0 to 1. */
  presence: number;
}

/** Follows the pointer over circles that move on their own, so it is asked every frame. */
export function createHover(page: HTMLElement, count: number) {
  /** How strongly each circle is hovered, 0 to 1. */
  const amounts = new Array<number>(count).fill(0);
  /** Where the ring leans toward, in degrees. */
  const lean = new THREE.Vector2();
  const goal = new THREE.Vector2();
  let pointer: { x: number; y: number } | null = null;
  let current = -1;
  const move = (event: PointerEvent) => {
    const link = (event.target as Element).closest("a");
    pointer = event.pointerType === "touch" || link ? null : { x: event.clientX, y: event.clientY };
  };
  const leave = () => {
    pointer = null;
  };
  page.addEventListener("pointermove", move);
  page.addEventListener("pointerleave", leave);

  function update(dt: number, circles: Circle[], s: HoverSettings) {
    let hit = -1;
    if (pointer) {
      const box = page.getBoundingClientRect();
      const x = pointer.x - box.left - box.width / 2;
      const y = box.top + box.height / 2 - pointer.y;
      circles.forEach((circle, i) => {
        // A little extra reach for the one already hovered, so its own movement cannot shake it loose.
        const reach = circle.radius * (i === current ? 1.06 : 1);
        if (!circle.shown || Math.hypot(x - circle.x, y - circle.y) > reach) return;
        if (hit < 0 || circle.depth > circles[hit].depth) hit = i;
      });
    }
    current = hit;
    // Seconds are to within a few percent of the goal.
    const ease = (seconds: number) => 1 - Math.exp((-dt * 3.5) / seconds);
    let active = false;
    for (let i = 0; i < amounts.length; i++) {
      const target = i === hit ? 1 : 0;
      amounts[i] += (target - amounts[i]) * ease(target ? s.easeIn : s.easeOut);
      if (Math.abs(amounts[i] - target) < 1e-3) amounts[i] = target;
      else active = true;
    }
    goal.set(0, 0);
    if (hit >= 0) goal.set(circles[hit].x, circles[hit].y).setLength(s.tilt);
    lean.lerp(goal, ease(hit >= 0 ? s.easeIn : s.easeOut));
    if (lean.distanceTo(goal) < 1e-3) lean.copy(goal);
    else active = true;
    return active;
  }

  return {
    amounts,
    /** The circle under the pointer, or -1. */
    get current() {
      return current;
    },
    lean,
    update,
    destroy() {
      page.removeEventListener("pointermove", move);
      page.removeEventListener("pointerleave", leave);
    },
  };
}
