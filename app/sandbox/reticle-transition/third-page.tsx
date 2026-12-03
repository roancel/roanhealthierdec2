"use client";

import { forwardRef, useEffect, useRef } from "react";
import { lineLook } from "./line-look";
import styles from "./third-page.module.css";

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

const STEPS = ["Getting your records ready", "Reading 123 studies and registries", "Checking trials against your labs", "Writing your comparison"];
/** How far it has got: these done, the next one under way. */
const DONE = 2;
/** CA 15-3, U/mL, over the last eight draws: falling. */
const MARKER = [38, 41, 36, 33, 34, 29, 26, 24];
/** The chart, drawn at this size and scaled evenly with it. */
const CHART = { w: 400, h: 72, pad: 6 };

/** The app pulled out into a frame: three cards, still, over the reticle lines as a faint pattern, which come up where the cursor passes. */
const PulledFrame = forwardRef<HTMLDivElement>(function PulledFrame(_, outer) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const frame = frameRef.current!;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let [w, h, raf] = [0, 0, 0];
    const size = () => {
      w = frame.clientWidth;
      h = frame.clientHeight;
      const dpr = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const resize = new ResizeObserver(size);
    resize.observe(frame);
    size();

    /** Where the cursor is over the frame, and when it last moved. */
    let pointer: { x: number; at: number } | null = null;
    const move = (e: PointerEvent) => {
      pointer = { x: e.clientX - frame.getBoundingClientRect().left, at: performance.now() };
    };
    frame.addEventListener("pointermove", move);
    let heat: number[] = [];
    let goal: number[] = [];
    let last = performance.now();

    const start = performance.now();
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      // Only while the frame shows.
      if (!w || frame.style.visibility === "hidden" || parseFloat(frame.style.opacity || "1") < 0.01) return;
      const t = (now - start) / 1000;
      const L = lineLook();
      const unit = innerWidth / 1728;
      const gap = L.spacing * unit;
      const count = Math.floor(w / gap) + 2;
      const n = L.colours.length + 1;
      const fadeTo = L.colours[L.colours.length - 1];
      if (heat.length !== count) [heat, goal] = [new Array(count).fill(0), new Array(count).fill(0)];
      const moving = pointer && now - pointer.at < 120;
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = L.weight;
      const dpr = ctx.getTransform().a;
      for (let i = 0; i < count; i++) {
        const x = Math.round((gap / 2 + i * gap) * dpr) / dpr + 0.5 / dpr;
        const u = x / w;
        // Faint, and lit by the cursor as it passes: rising quickly, fading back slowly.
        goal[i] *= Math.exp(-dt / 0.9);
        if (moving) goal[i] = Math.max(goal[i], Math.exp(-(((x - pointer!.x) / (56 * unit)) ** 2)));
        heat[i] += (goal[i] - heat[i]) * (1 - Math.exp(-dt * 14));
        ctx.globalAlpha = 0.16 + 0.84 * heat[i];
        // Where the ink is on this line: a slow wave across them, moving with time; shading in through the palette above it and out below.
        const mid = h * (0.56 + 0.16 * Math.sin(u * Math.PI * 1.6 + t * 0.35) + 0.05 * Math.sin(u * Math.PI * 5 - t * 0.6));
        const reach = h * 0.34;
        const [top, bottom] = [mid - reach, mid + reach * 0.55];
        const grad = ctx.createLinearGradient(0, top, 0, bottom);
        grad.addColorStop(0, rgba(fadeTo, 0));
        L.colours.slice().reverse().forEach((c, k) => grad.addColorStop(clamp(((k + 1) / n) * 0.62), c));
        grad.addColorStop(0.64, L.ink);
        L.colours.forEach((c, k) => grad.addColorStop(clamp(0.64 + ((k + 1) / n) * 0.34), c));
        grad.addColorStop(1, rgba(fadeTo, 0));
        ctx.strokeStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x, Math.max(0, top));
        ctx.lineTo(x, Math.min(h, bottom));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      frame.removeEventListener("pointermove", move);
    };
  }, []);

  const { w, h, pad } = CHART;
  const [lo, hi] = [Math.min(...MARKER), Math.max(...MARKER)];
  const at = (v: number, i: number) => [pad + (i / (MARKER.length - 1)) * (w - 2 * pad), pad + ((hi - v) / (hi - lo)) * (h - 2 * pad)];
  const points = MARKER.map((v, i) => at(v, i).join(",")).join(" ");
  const [ex, ey] = at(MARKER[MARKER.length - 1], MARKER.length - 1);

  return (
    <div
      ref={(el) => {
        frameRef.current = el;
        if (typeof outer === "function") outer(el);
        else if (outer) outer.current = el;
      }}
      className={styles.tpFrame}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className={styles.tpLines} />
      <div className={styles.tpStack}>
        <div className={`${styles.tpCard} ${styles.tpResearch}`}>
          <p className={styles.tpAsk}>&ldquo;Are these trials better than my current treatment?&rdquo;</p>
          <ol>
            {STEPS.map((label, i) => (
              <li key={label} data-state={i < DONE ? "done" : i === DONE ? "now" : "next"}>
                <i />
                {label}
              </li>
            ))}
          </ol>
          <span className={styles.tpBar}><i style={{ width: `${(DONE / STEPS.length) * 100 + 8}%` }} /></span>
        </div>

        <div className={`${styles.tpCard} ${styles.tpTrial}`}>
          <b>1</b>
          <p>
            ETX-636 in Seattle
            <small>26 miles away • <em>Phase 1b enrolling</em></small>
          </p>
          <span className={styles.tpMatch}>
            <span style={{ ["--match" as string]: "92%" }} />
            <small>92% match</small>
          </span>
        </div>

        <div className={`${styles.tpCard} ${styles.tpMarker}`}>
          <p>CA 15-3 <small>U/mL, last 8 draws</small></p>
          <svg viewBox={`0 0 ${w} ${h}`}>
            <polyline points={points} />
            <circle cx={ex} cy={ey} r="4" />
          </svg>
          <span className={styles.tpValue}>{MARKER[MARKER.length - 1]}<small>↓ falling</small></span>
        </div>
      </div>
    </div>
  );
});

export default PulledFrame;
