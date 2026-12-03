"use client";

import { useEffect, useRef } from "react";
import hero from "../reticle-flat/reticle-flat.module.css";
import styles from "./next-phone.module.css";

/** Room around the phone the dial may draw in. */
const M = 260;
const TICKS = 120;
/** Where the needle rests, clockwise from the top: toward the words, on the right. */
const REST = 98;
/** What it is thinking, then what it found: the newest at the bottom, older ones stepping up and fading. */
const LINES: [string, string][] = [
  ["Reading results...", "Blood panel read."],
  ["Finding markers...", "2 markers found."],
  ["Searching trials...", "41 trials found."],
  ["Checking reach...", "2 within reach."],
  ["Comparing care...", "Care compared."],
  ["Writing brief...", "Brief ready."],
];
const LIVE = 2.6;
const DONE = 1.4;

/** A dial wrapped round the phone's bottom right corner, under the phone, with its thinking traced beside it. */
export default function CornerDial() {
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wordsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = ref.current!;
    const canvas = canvasRef.current!;
    const words = wordsRef.current!;
    const g = canvas.getContext("2d")!;
    let W = 0, H = 0, dpr = 1, frame = 0, shown = "";
    const fit = () => {
      W = box.offsetWidth;
      H = box.offsetHeight;
      dpr = Math.min(2, devicePixelRatio || 1);
      canvas.width = (W + 2 * M) * dpr;
      canvas.height = (H + 2 * M) * dpr;
    };
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    fit();

    const rgb = (color: string) => {
      const n = parseInt(color.replace("#", ""), 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const start = performance.now();

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (!W) return;
      const dark = box.parentElement?.querySelector<HTMLElement>("[data-phone]")?.dataset.dark === "true";
      const brand = getComputedStyle(document.documentElement).getPropertyValue("--brand").trim() || "#1a85ff";
      const u = H / 768;
      const t = (now - start) / 1000;

      // Which line it is on, and whether it is still thinking.
      const cycle = LIVE + DONE;
      const step = Math.floor(t / cycle);
      const into = t - step * cycle;
      const live = into < LIVE;
      // Thinking, the needle wanders either side of where it rests; once found, it settles back.
      const wander = live ? Math.sin(into * 2.1 + step) * 34 + Math.sin(into * 5.3 + step * 2) * 9 : 0;
      const settle = live ? Math.min(1, into / 0.5) : Math.max(0, 1 - (into - LIVE) / 0.45);
      const needle = ((REST + wander * settle * settle * (3 - 2 * settle)) * Math.PI) / 180;

      // The dial: round the corner, a little inside it, so the phone covers its top left.
      const cx = W - 28 * u, cy = H - 40 * u;
      const r = 150 * u;
      g.setTransform(dpr, 0, 0, dpr, dpr * M, dpr * M);
      g.clearRect(-M, -M, W + 2 * M, H + 2 * M);
      const ink = dark ? [255, 255, 255] : [0, 0, 0];
      const accent = rgb(brand);
      g.lineCap = "butt";
      for (let i = 0; i < TICKS; i++) {
        const a = (i / TICKS) * Math.PI * 2;
        let d = Math.abs(a - needle) % (Math.PI * 2);
        d = Math.min(d, Math.PI * 2 - d);
        const near = Math.exp(-((d / ((8 * Math.PI) / 180)) ** 2));
        const major = i % 10 === 0;
        const inner = r - (major ? 12 : 7) * u - near * 12 * u;
        const [sx, sy] = [Math.sin(a), -Math.cos(a)];
        const color = ink.map((c, n) => Math.round(c + (accent[n] - c) * near * near));
        g.strokeStyle = `rgb(${color.join(" ")} / ${0.32 + 0.5 * near + (major ? 0.1 : 0)})`;
        g.lineWidth = near > 0.6 ? 1.5 : 1;
        g.beginPath();
        g.moveTo(cx + sx * inner, cy + sy * inner);
        g.lineTo(cx + sx * r, cy + sy * r);
        g.stroke();
      }
      // The needle, from near the middle out past the ticks.
      const [nx, ny] = [Math.sin(needle), -Math.cos(needle)];
      g.strokeStyle = brand;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(cx + nx * (r - 40 * u), cy + ny * (r - 40 * u));
      g.lineTo(cx + nx * (r + 8 * u), cy + ny * (r + 8 * u));
      g.stroke();

      // The words, beside where the needle rests.
      const size = Math.max(12, 13 * u);
      words.style.fontSize = `${size}px`;
      words.style.setProperty("--step-x", "0px");
      words.style.setProperty("--step-y", `${size * 1.75}px`);
      words.style.setProperty("--accent", brand);
      words.style.setProperty("--words", dark ? "#f2f2f0" : "#000");
      const rest = (REST * Math.PI) / 180;
      words.style.left = `${cx + Math.sin(rest) * (r + 26 * u)}px`;
      words.style.top = `${cy - Math.cos(rest) * (r + 26 * u) - size * 0.35}px`;
      const key = `${step}:${live}`;
      if (key !== shown) {
        shown = key;
        words.replaceChildren(...[0, 1, 2].filter((age) => step - age >= 0).map((age) => {
          const p = document.createElement("p");
          const [thinking, found] = LINES[(step - age) % LINES.length];
          p.textContent = (age === 0 && live ? thinking : found).toUpperCase();
          p.dataset.age = String(age);
          if (age === 0 && live) p.dataset.live = "true";
          return p;
        }));
      }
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
      <div ref={wordsRef} className={hero.words} />
    </div>
  );
}
