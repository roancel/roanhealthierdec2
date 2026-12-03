"use client";

import { useEffect, useRef, useState } from "react";

export type StepSequence = { active: number; time: number; still: boolean };

/**
 * Plays a row of step cards one after another: the active card's time runs to its duration,
 * then the next card starts. Hovering a card jumps to it and replays it while hovered; leaving
 * continues the sequence from there. Time only advances while the row is on screen, the tab is
 * visible and the page's Pause motion control is off; it restarts at card 1 each time the row
 * scrolls into view. With reduced motion, `still` is true and illustrations show a final frame.
 */
export function useStepSequence(durations: readonly number[], hovered: number | null) {
  const ref = useRef<HTMLDivElement>(null);
  const hoveredRef = useRef(hovered);
  const [sequence, setSequence] = useState<StepSequence>({ active: 0, time: 0, still: false });

  useEffect(() => {
    hoveredRef.current = hovered;
  }, [hovered]);

  useEffect(() => {
    const node = ref.current;
    if (!node || durations.length === 0) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let active = 0;
    let time = 0;
    let last = performance.now();

    const observer = new IntersectionObserver(
      ([entry]) => {
        const wasVisible = visible;
        visible = entry.isIntersecting;
        if (visible && !wasVisible) {
          active = 0;
          time = 0;
          setSequence({ active, time, still: reduced.matches });
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(node);

    const interval = window.setInterval(() => {
      const now = performance.now();
      const delta = now - last;
      last = now;
      if (reduced.matches) {
        setSequence((current) => (current.still ? current : { active: 0, time: 0, still: true }));
        return;
      }
      if (!visible || document.hidden || node.closest('[data-motion="paused"]')) return;
      const hoveredIndex = hoveredRef.current;
      if (hoveredIndex !== null && hoveredIndex !== active) {
        active = hoveredIndex;
        time = 0;
      }
      time += delta;
      if (time >= durations[active]) {
        time = 0;
        if (hoveredIndex === null) active = (active + 1) % durations.length;
      }
      setSequence({ active, time, still: false });
    }, 40);

    return () => {
      window.clearInterval(interval);
      observer.disconnect();
    };
  }, [durations]);

  return [ref, sequence] as const;
}
