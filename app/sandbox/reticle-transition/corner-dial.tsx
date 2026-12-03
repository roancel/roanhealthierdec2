"use client";

import { useEffect, useRef } from "react";
import hero from "../reticle-flat/reticle-flat.module.css";
import styles from "./next-phone.module.css";

/** Room around the phone the ornament may draw in. */
const M = 140;

/** An ornament wrapped round the outside of the phone's bottom left corner: a run of dial ticks
 *  following the corner's curve, a blue needle sweeping up it and back, and a little metadata. */
export default function CornerDial() {
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const box = ref.current!;
    const canvas = canvasRef.current!;
    const g = canvas.getContext("2d")!;
    let W = 0, H = 0, dpr = 1, frame = 0;
    const fit = () => {
      W = box.offsetWidth;
      H = box.offsetHeight;
      dpr = devicePixelRatio || 1;
      canvas.width = (W + 2 * M) * dpr;
      canvas.height = (H + 2 * M) * dpr;
    };
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    fit();

    const start = performance.now();
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (!W) return;
      const dark = box.parentElement?.querySelector<HTMLElement>("[data-phone]")?.dataset.dark === "true";
      const ink = dark ? "255 255 255" : "0 0 0";
      const BLUE = getComputedStyle(document.documentElement).getPropertyValue("--brand").trim() || "#b96d00";
      const u = H / 768;
      const R = parseFloat(getComputedStyle(box).borderTopLeftRadius) || 53 * u;
      const gap = 18 * u;
      const run = 150 * u; // how far the ticks run on along each straight side
      const r = R + gap;
      const cx = R, cy = H - R;
      const arc = (Math.PI / 2) * r;
      const total = run + arc + run;
      /** A point on the path, from the bottom side's right end, round the corner, up the left side; with its outward normal. */
      const at = (s: number) => {
        if (s <= run) return { x: R + run - s, y: H + gap, nx: 0, ny: 1 };
        if (s <= run + arc) {
          const a = Math.PI / 2 + (s - run) / r;
          return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a) };
        }
        return { x: -gap, y: cy - (s - run - arc), nx: -1, ny: 0 };
      };

      // The needle: up the path and back, easing in and out, resting a moment at either end.
      const t = (now - start) / 1000;
      const period = 7;
      const p = (t % period) / period;
      const leg = p < 0.5 ? p * 2 : 2 - p * 2;
      const hold = Math.min(1, Math.max(0, (leg - 0.08) / 0.84));
      const ease = hold * hold * (3 - 2 * hold);
      const lo = run * 0.35, hi = total - run * 0.2;
      const needle = lo + (hi - lo) * ease;
      // A small wobble, as a reading settles.
      const reading = needle + Math.sin(t * 5.3) * 2 * u * (1 - Math.abs(leg - 0.5) * 2);

      g.setTransform(dpr, 0, 0, dpr, dpr * M, dpr * M);
      g.clearRect(-M, -M, W + 2 * M, H + 2 * M);
      g.lineCap = "butt";

      // Ticks, fading out at both ends, reaching out near the needle.
      const step = 5 * u;
      for (let s = 0; s <= total; s += step) {
        const q = at(s);
        const fade = Math.min(1, s / (run * 0.6), (total - s) / (run * 0.6));
        const near = Math.exp(-(((s - reading) / (22 * u)) ** 2));
        const major = Math.round(s / step) % 6 === 0;
        const len = (major ? 13 : 7) * u + near * 12 * u;
        g.strokeStyle = `rgb(${ink} / ${(0.3 + 0.45 * near + (major ? 0.15 : 0)) * fade})`;
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(q.x, q.y);
        g.lineTo(q.x + q.nx * len, q.y + q.ny * len);
        g.stroke();
      }

      // The needle itself, in blue, crossing the run.
      const n = at(reading);
      g.strokeStyle = BLUE;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(n.x - n.nx * 6 * u, n.y - n.ny * 6 * u);
      g.lineTo(n.x + n.nx * 30 * u, n.y + n.ny * 30 * u);
      g.stroke();
      g.fillStyle = BLUE;
      g.beginPath();
      g.arc(n.x + n.nx * 30 * u, n.y + n.ny * 30 * u, 2 * u, 0, Math.PI * 2);
      g.fill();

      // Metadata: a live reading by the needle, and fixed notes at either end of the run.
      const size = Math.max(9, 11 * u);
      g.font = `500 ${size}px "ABC Diatype Mono", ui-monospace, monospace`;
      (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${size * 0.04}px`;
      const value = (0.18 + 0.8 * ((reading - lo) / (hi - lo))).toFixed(2);
      const lx = n.x + n.nx * 38 * u, ly = n.y + n.ny * 38 * u;
      g.textBaseline = "middle";
      g.textAlign = n.nx < -0.5 ? "right" : n.ny > 0.5 ? "center" : "right";
      g.fillStyle = BLUE;
      g.fillText(`ESR1 ${value}`, lx, ly + (n.ny > 0.5 ? 6 * u : 0));

      g.fillStyle = `rgb(${ink} / 0.7)`;
      g.textAlign = "right";
      const top = at(total);
      g.fillText("PIK3CA", top.x - 20 * u, top.y + 4 * u);
      g.fillStyle = `rgb(${ink} / 0.45)`;
      g.fillText("FIG. 2", top.x - 20 * u, top.y + 4 * u + size * 1.5);
      g.textAlign = "left";
      const end = at(0);
      g.fillStyle = `rgb(${ink} / 0.7)`;
      g.fillText("2 TRIALS MATCHED", end.x + 14 * u, end.y + 4 * u);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={ref} className={`${hero.device} ${styles.npDial}`} aria-hidden="true">
      <canvas ref={canvasRef} style={{ left: -M, top: -M, width: `calc(100% + ${2 * M}px)`, height: `calc(100% + ${2 * M}px)` }} />
    </div>
  );
}
