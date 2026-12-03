"use client";

import { useEffect, useRef } from "react";
import hero from "../reticle-flat/reticle-flat.module.css";
import styles from "./next-phone.module.css";

const TICKS = 120;
/** What it is thinking, then what it found. */
const LINES: [string, string][] = [
  ["Reading results...", "Blood panel read."],
  ["Finding markers...", "2 markers found."],
  ["Searching trials...", "41 trials found."],
  ["Checking reach...", "2 within reach."],
  ["Comparing care...", "Care compared."],
  ["Writing brief...", "Brief ready."],
];
/** Where the needle goes for each, clockwise from the top in degrees: up and down the right of the dial. */
const AIMS = [96, 122, 84, 132, 104, 76];
const LIVE = 2.6;
const DONE = 1.2;
/** Lines shown: the one being worked on, and those before it stepping up and greying out. */
const KEEP = 3;
const SHADES = [1, 0.5, 0.3, 0];

interface Trace {
  el: HTMLParagraphElement;
  step: number;
  /** How many lines are newer than it, eased toward as each new one arrives. */
  age: number;
  target: number;
}

/** A dial wrapped round the phone's bottom right corner, under the phone. Its needle points at what it is working on, written just outside it; what it has done steps up round the dial and greys out. */
export default function CornerDial() {
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wordsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = ref.current!;
    const canvas = canvasRef.current!;
    const words = wordsRef.current!;
    const g = canvas.getContext("2d")!;
    let W = 0, H = 0, dpr = 1, frame = 0, drawn = "";
    /** The dial, in the phone's own lengths: its middle a little inside the corner. */
    const geometry = () => {
      const u = H / 768;
      const r = 150 * u;
      return { u, r, cx: W - 28 * u, cy: H - 40 * u, half: r + 24 * u };
    };
    const fit = () => {
      W = box.offsetWidth;
      H = box.offsetHeight;
      dpr = Math.min(2, devicePixelRatio || 1);
      const { cx, cy, half } = geometry();
      // Only as big as the dial: a square round it.
      Object.assign(canvas.style, { left: `${cx - half}px`, top: `${cy - half}px`, width: `${half * 2}px`, height: `${half * 2}px` });
      canvas.width = canvas.height = Math.round(half * 2 * dpr);
      drawn = "";
    };
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    fit();

    const rgb = (color: string) => {
      const n = parseInt(color.replace("#", ""), 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const smooth = (x: number) => {
      const t = Math.min(1, Math.max(0, x));
      return t * t * (3 - 2 * t);
    };

    const traces: Trace[] = [];
    let step = -1;
    let live = false;
    /** Where the needle points, in degrees, eased toward where it is going: never a jump. */
    let needle = AIMS[0];
    let clock = 0;
    let last = performance.now();
    // Page two shows by fading in, and the phone goes again as the frame opens: while either is hidden, nothing moves.
    const holder = box.parentElement;
    const next = holder?.parentElement;

    const say = (trace: Trace, working: boolean) => {
      const [thinking, found] = LINES[trace.step % LINES.length];
      trace.el.textContent = (working ? thinking : found).toUpperCase();
      if (working) trace.el.dataset.live = "true";
      else delete trace.el.dataset.live;
    };

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      if (!W || !H) fit();
      if (!W || !H || parseFloat(next?.style.opacity || "1") < 0.02 || parseFloat(holder?.style.opacity || "1") < 0.02) return;
      clock += dt;
      const dark = box.parentElement?.querySelector<HTMLElement>("[data-phone]")?.dataset.dark === "true";
      const brand = getComputedStyle(document.documentElement).getPropertyValue("--brand").trim() || "#1a85ff";
      const { u, r, cx, cy, half } = geometry();

      // Which line it is on, and whether it is still working on it.
      const cycle = LIVE + DONE;
      const now_ = Math.floor(clock / cycle);
      const into = clock - now_ * cycle;
      const working = into < LIVE;
      if (now_ !== step) {
        // Something new: the last one is done and steps up; the new one starts where the needle is.
        for (const t of traces) {
          t.target += 1;
          say(t, false);
        }
        step = now_;
        const el = document.createElement("p");
        // Unseen until it has its place round the dial.
        el.style.opacity = "0";
        words.append(el);
        const trace = { el, step, age: 0, target: 0 };
        say(trace, true);
        traces.push(trace);
        live = true;
      } else if (live && !working) {
        // Found: it says so, and greys a little, until the next one pushes it up.
        say(traces[traces.length - 1], false);
        live = false;
      }

      // The needle makes for this one's place, wavering a little while it works, and settles there once done.
      const waver = Math.sin(clock * 2.3) * 4 * smooth(into / 0.6) * smooth((LIVE - into) / 0.6);
      const aim = AIMS[step % AIMS.length] + waver;
      needle += (aim - needle) * (1 - Math.exp(-dt * 3.2));
      if (!Number.isFinite(needle)) needle = AIMS[0];
      const a = (needle * Math.PI) / 180;

      // The ticks.
      const key = `${needle.toFixed(3)}|${dark}|${brand}|${W}`;
      if (key !== drawn) {
        drawn = key;
        g.setTransform(dpr, 0, 0, dpr, dpr * (half - cx), dpr * (half - cy));
        g.clearRect(cx - half, cy - half, half * 2, half * 2);
        const ink = dark ? [255, 255, 255] : [0, 0, 0];
        const accent = rgb(brand);
        g.lineCap = "butt";
        g.lineWidth = 1;
        for (let i = 0; i < TICKS; i++) {
          const at = (i / TICKS) * Math.PI * 2;
          let d = Math.abs(at - a) % (Math.PI * 2);
          d = Math.min(d, Math.PI * 2 - d);
          const near = Math.exp(-((d / ((8 * Math.PI) / 180)) ** 2));
          const lit = Math.exp(-((d / ((1.6 * Math.PI) / 180)) ** 2));
          const major = i % 10 === 0;
          const inner = r - (major ? 12 : 7) * u - near * 12 * u - lit * 5 * u;
          const [sx, sy] = [Math.sin(at), -Math.cos(at)];
          const color = ink.map((c, n) => Math.round(c + (accent[n] - c) * lit));
          g.strokeStyle = `rgb(${color.join(" ")} / ${Math.max(lit, 0.3 + 0.5 * near + (major ? 0.1 : 0))})`;
          g.beginPath();
          g.moveTo(cx + sx * inner, cy + sy * inner);
          g.lineTo(cx + sx * r, cy + sy * r);
          g.stroke();
        }
        // The needle, in the accent, pointing straight at what it is working on.
        const [nx, ny] = [Math.sin(a), -Math.cos(a)];
        g.strokeStyle = brand;
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(cx + nx * (r - 34 * u), cy + ny * (r - 34 * u));
        g.lineTo(cx + nx * (r + 8 * u), cy + ny * (r + 8 * u));
        g.stroke();
      }

      // The words, round the outside of the dial: the newest at the needle, each older one a line further up round it.
      const size = Math.max(12, 13 * u);
      const out = r + 18 * u;
      const lineStep = ((size * 1.75) / out) * (180 / Math.PI);
      words.style.fontSize = `${size}px`;
      words.style.setProperty("--accent", brand);
      words.style.color = dark ? "#f2f2f0" : "#000";
      for (let k = traces.length - 1; k >= 0; k--) {
        const t = traces[k];
        t.age += (t.target - t.age) * (1 - Math.exp(-dt * 6));
        const deg = needle - t.age * lineStep;
        const rad = (deg * Math.PI) / 180;
        const x = cx + Math.sin(rad) * out;
        const y = cy - Math.cos(rad) * out;
        const i = Math.min(SHADES.length - 1, Math.floor(t.age));
        const f = t.age - Math.floor(t.age);
        const shade = SHADES[i] + (SHADES[Math.min(SHADES.length - 1, i + 1)] - SHADES[i]) * f;
        // Shown only once it has a real place: never left in the corner.
        if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
        t.el.style.transform = `translate(${x.toFixed(1)}px, ${(y - size * 0.5).toFixed(1)}px)`;
        t.el.style.opacity = shade.toFixed(3);
        if (t.target >= KEEP && t.age > KEEP - 0.02) {
          t.el.remove();
          traces.splice(k, 1);
        }
      }
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      // Its words go with it: left behind, they would sit stuck in the corner, one over another.
      words.replaceChildren();
    };
  }, []);

  return (
    <div ref={ref} className={`${hero.device} ${styles.npDial}`} aria-hidden="true">
      <canvas ref={canvasRef} />
      <div ref={wordsRef} className={styles.npTraces} />
    </div>
  );
}
