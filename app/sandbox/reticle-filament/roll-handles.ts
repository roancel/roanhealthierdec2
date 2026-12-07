/**
 * Two handles on the page for where the orb rolls between (Roll › between): A, where it starts, and B, where it ends.
 * Drag one and the point follows the pointer (Roll › fromX/fromY or toX/toY); let go and it moves to where the orb will in fact rest
 * (with snapBand, the nearest place the strip crosses it). Hidden with the tools, and when the orb is not rolling between two points.
 */
type Spot = { x: number; y: number };

export function createRollHandles(stage: HTMLElement, rest: (which: number) => Spot, set: (which: number, at: Spot) => void) {
  const handles = ["A", "B"].map((label, which) => {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = label;
    el.setAttribute("aria-label", which === 0 ? "Where the orb starts: drag to move" : "Where the orb ends: drag to move");
    Object.assign(el.style, {
      position: "absolute",
      left: "0",
      top: "0",
      zIndex: "60",
      width: "26px",
      height: "26px",
      margin: "-13px 0 0 -13px",
      borderRadius: "50%",
      border: "1.5px solid #fff",
      background: "#ff4d1a",
      color: "#fff",
      font: "600 11px/1 system-ui, sans-serif",
      boxShadow: "0 1px 4px rgb(0 0 0 / 35%)",
      cursor: "grab",
      touchAction: "none",
      padding: "0",
    } satisfies Partial<CSSStyleDeclaration>);
    stage.appendChild(el);
    const state = { el, dragging: false };
    el.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      el.setPointerCapture(event.pointerId);
      state.dragging = true;
      el.style.cursor = "grabbing";
    });
    el.addEventListener("pointermove", (event) => {
      if (!state.dragging) return;
      const box = stage.getBoundingClientRect();
      const at = { x: event.clientX - box.left, y: event.clientY - box.top };
      place(el, at);
      set(which, at);
    });
    const drop = () => {
      state.dragging = false;
      el.style.cursor = "grab";
    };
    el.addEventListener("pointerup", drop);
    el.addEventListener("pointercancel", drop);
    return state;
  });

  function place(el: HTMLElement, at: Spot) {
    el.style.transform = `translate(${at.x}px, ${at.y}px)`;
  }

  return {
    /** Each frame: shown or not, and where the orb will rest (unless being dragged). */
    update(shown: boolean) {
      handles.forEach((h, which) => {
        h.el.style.display = shown ? "" : "none";
        if (shown && !h.dragging) place(h.el, rest(which));
      });
    },
    destroy() {
      for (const h of handles) h.el.remove();
    },
  };
}
