"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { getEditing, getPoses, resetPoses, setEditing, setOrbAt, useEditing, usePoses } from "./orb-poses";
import styles from "./pose-composer.module.css";

const NAMES = ["Large", "Middle", "Small"];

/**
 * The rest composer, on the page itself: for each of the three resting states, where each orb rests. Pick a state (the orbs
 * go to it and hold), then drag each orb's circle where it should be. Kept in this browser, and can be copied out.
 */
export default function PoseComposer({ radii, onClose }: { radii: [number, number, number]; onClose: () => void }) {
  const poses = usePoses();
  const editing = useEditing();
  const frameRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const state = Math.max(0, editing);

  // Open on the first state; let the orbs go on again once closed.
  useEffect(() => {
    if (getEditing() < 0) setEditing(0);
    return () => setEditing(-1);
  }, []);

  const drag = (event: ReactPointerEvent, orb: number) => {
    event.preventDefault();
    const frame = frameRef.current?.getBoundingClientRect();
    if (!frame) return;
    const start = poses[state][orb];
    const [x0, y0] = [event.clientX, event.clientY];
    const onMove = (move: PointerEvent) => {
      const x = start.x + (move.clientX - x0) / frame.width;
      const y = start.y + (move.clientY - y0) / frame.height;
      setOrbAt(state, orb, { x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 });
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(getPoses()));
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // The clipboard refused.
    }
  };

  return (
    <div ref={frameRef} className={styles.frame}>
      {poses[state].map((at, orb) => (
        <button
          key={orb}
          type="button"
          className={styles.handle}
          data-orb={orb}
          style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%`, width: radii[orb] * 2, height: radii[orb] * 2 }}
          onPointerDown={(event) => drag(event, orb)}
          aria-label={`${NAMES[orb]} orb, resting state ${state + 1}`}
        >
          <span>{NAMES[orb]}</span>
        </button>
      ))}
      <div className={styles.bar} role="toolbar" aria-label="Rest composer">
        <strong>Resting state</strong>
        {[0, 1, 2].map((k) => (
          <button key={k} type="button" aria-pressed={k === state} onClick={() => setEditing(k)}>
            {k + 1}
          </button>
        ))}
        <span className={styles.gap} />
        <button type="button" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
        <button type="button" onClick={() => resetPoses()}>Reset</button>
        <button type="button" onClick={onClose}>Done</button>
      </div>
    </div>
  );
}
