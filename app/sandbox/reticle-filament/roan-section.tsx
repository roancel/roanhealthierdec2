"use client";

import { useEffect, useRef } from "react";
import { mountTransitionControls, PALETTES, type TransitionDials } from "../reticle-transition/controls";
import hero from "../reticle-flat/reticle-flat.module.css";
import NextPhone from "../reticle-transition/next-phone";
import CornerDial from "../reticle-transition/corner-dial";
import PulledFrame from "../reticle-transition/third-page";
import { shared } from "../reticle-transition/line-look";
import styles from "../reticle-transition/line-transition.module.css";
import own from "./roan-section.module.css";

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
/** From straight through to gathering and settling, by k. */
const eased = (t: number, k: number) => {
  t = clamp(t);
  const s = t * t * t * (t * (t * 6 - 15) + 10);
  return t + (s - t) * k;
};
/** A colour, hex or rgb(), at this opacity. */
const rgba = (colour: string, a: number) => {
  if (colour.startsWith("#")) {
    const n = parseInt(colour.slice(1, 7), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  const [r, g, b] = colour.match(/[\d.]+/g) ?? ["255", "255", "255"];
  return `rgba(${r},${g},${b},${a})`;
};

/** The page it sits on, as the hero above has it: its colour, and whether it is dark. */
let look = { paper: "#ffffff", dark: false };
/** Screens of scroll, once the next section is in, over which it moves on to the one after: words, menu and phone into the frame. */
const SWAP = 1.3;
/** Seconds the change from one tab to the next takes. */
const CHANGE = 0.45;
const smooth = (x: number) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};

/** How far behind a line is, across the page: the middle when a is positive, the edges when not. */
const lag = (a: number, u: number) => (a >= 0 ? a * (1 - u * u) : -a * u * u);

/** Draws the lines for where the scroll has got to: p is in screens, from when the slide first shows at the bottom. Returns how far the next section has come into view. */
function draw(ctx: CanvasRenderingContext2D, w: number, h: number, p: number, d: TransitionDials) {
  const L = d.lines.values;
  const M = d.motion.values;
  const unit = w / 1728;
  ctx.clearRect(0, 0, w, h);

  // On a dark page it runs the other way: from the light ink down through the palette into the dark.
  const chosen = L.palette === "Custom" ? [L.first, L.second, L.third, L.fourth] : (PALETTES[L.palette as string] ?? PALETTES["Healthier blue"]);
  const colours = look.dark ? [...chosen].reverse() : chosen;
  const fadeTo = colours[colours.length - 1];
  const ink = look.dark ? L.darkInk : L.ink;
  // One band of colour, never longer than cover, sweeping down the lines from the page above and off the bottom.
  const sweep = eased(p / M.length, M.ease);
  const soft = M.soft * unit;
  const cover = M.cover;
  const travel = 1 + cover + Math.abs(M.arc) + soft / h + 0.05;
  const G = Math.min(M.gradient, cover);
  const bump = 4 * sweep * (1 - sweep);

  const gap = L.spacing * unit;
  const count = Math.max(2, Math.floor((w - 32 * unit) / gap) + 1);
  const left = (w - (count - 1) * gap) / 2;
  const heads: number[] = [];
  const tails: number[] = [];
  for (let i = 0; i < count; i++) {
    const x = left + i * gap;
    const u = (x / w) * 2 - 1;
    const ripple = M.wave * Math.sin(Math.PI * 2 * M.waves * (x / w) - p * 2) * bump;
    const head = sweep * travel - lag(M.arc, u) + ripple;
    heads.push(head * h);
    tails.push(Math.max(0, head - cover) * h);
  }

  // The next section shows above the colour, softly; below it the page stays white.
  for (let i = 0; i < count; i++) {
    const x = left + i * gap - gap / 2 - 0.5;
    const top = tails[i] - soft;
    if (top >= h) continue;
    if (soft > 0 && tails[i] > 0) {
      const fade = ctx.createLinearGradient(0, top, 0, tails[i]);
      fade.addColorStop(0, rgba(look.paper, 0));
      fade.addColorStop(1, look.paper);
      ctx.fillStyle = fade;
      ctx.fillRect(x, top, gap + 1, tails[i] - top);
    }
    ctx.fillStyle = look.paper;
    ctx.fillRect(x, Math.max(0, tails[i]), gap + 1, h);
  }

  // Each line, all one width: ink in the band, shading out through the palette to nothing at its foot, and in from nothing at its top once it lets go of the page above.
  const dpr = ctx.getTransform().a;
  const n = colours.length + 1;
  ctx.lineWidth = L.weight;
  for (let i = 0; i < count; i++) {
    const head = heads[i];
    const tail = tails[i];
    if (head <= tail || head <= 0 || tail >= h) continue;
    const x = Math.round((left + i * gap) * dpr) / dpr + 0.5 / dpr;
    const seg = head - tail;
    let gh = G * h;
    let gt = G * 0.6 * h * clamp(tail / (0.08 * h));
    if (gh + gt > seg) {
      const k = seg / (gh + gt);
      gh *= k;
      gt *= k;
    }
    const at = (px: number) => clamp(px / seg);
    const grad = ctx.createLinearGradient(0, tail, 0, head);
    if (gt > 0.5) {
      grad.addColorStop(0, rgba(fadeTo, 0));
      for (let c = colours.length - 1; c >= 0; c--) grad.addColorStop(at((gt * (n - 1 - c)) / n), colours[c]);
      grad.addColorStop(at(gt), ink);
    } else grad.addColorStop(0, ink);
    grad.addColorStop(at(seg - gh), ink);
    colours.forEach((colour, c) => grad.addColorStop(at(seg - (gh * (n - 1 - c)) / n), colour));
    grad.addColorStop(1, rgba(fadeTo, 0));
    ctx.strokeStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x, Math.max(0, tail));
    ctx.lineTo(x, Math.min(h, head));
    ctx.stroke();
  }
  return clamp((tails[Math.floor(count / 2)] / h) * 2);
}

/** The reticle lines as a slide: a band of colour sweeps down them from the page above, and the next part of the site shows behind it. */
/** lines: the cascading lines that sweep down into the next section (on by default); off, the next section is simply there, pinned as soon as it arrives. */
/**
 * Our copy of Roan's line transition (app/sandbox/reticle-transition, on main), as the first section
 * under the orb hero: three tabs and three headlines (each two-toned, the part that matters in black),
 * no subheading; the phone on the first, the frame on the other two.
 */
const HEADLINES = [
  { quiet: "Healthier", loud: "decodes every test and report", after: "across every system." },
  { quiet: "Healthier does the most advanced research,", loud: "surfacing new trials, treatments, and tests.", after: "" },
  { quiet: "Healthier gives you", loud: "guidance to work with your care team.", after: "" },
];
const STEPS = HEADLINES.length - 1;

export default function RoanSection({ lines = true }: { lines?: boolean } = {}) {
  const trackRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nextRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const headsRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const track = trackRef.current!;
    const pin = pinRef.current!;
    const canvas = canvasRef.current!;
    const next = nextRef.current!;
    const ctx = canvas.getContext("2d")!;
    const dials = mountTransitionControls();
    shared.dials = dials;
    let [w, h, shown, frame, dirty] = [0, 0, -1, 0, true];
    /** Screens of scroll the lines take to sweep down; with no lines, just the one that brings the section up. */
    const length = () => (lines ? dials.motion.values.length : 1);

    const size = () => {
      w = pin.clientWidth;
      h = pin.clientHeight;
      const dpr = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pin.style.setProperty("--u", String(Math.min(w / 1728, h / 1117)));
      track.style.height = `${(length() + SWAP * STEPS) * 100}svh`;
      // Where the scroll settles: with this section all in, and on each tab after.
      [...track.querySelectorAll<HTMLElement>(`.${styles.txSnap}`)].forEach((snap, k) => (snap.style.top = `${(length() + SWAP * k + (k ? 0 : 0.02) - 1) * 100}svh`));
      dirty = true;
    };
    /** On to the section after, by q from 0 to 1: the menu's highlight slides to the next tab, the headline changes, and the phone opens out into the frame. */
    let lastQ = -1;
    /** Which tab it is on, and how far it has got changing to it. */
    let [state, moved, lastTick] = [0, 0, performance.now()];
    const swap = (q: number) => {
      if (Math.abs(q - lastQ) < 0.0005) return;
      lastQ = q;
      const tabs = tabsRef.current!;
      tabs.style.setProperty("--q", q.toFixed(4));
      [...tabs.querySelectorAll("span")].forEach((tab, k) => tab.style.setProperty("--on", String(Math.max(0, 1 - Math.abs(q - k)))));
      // A quick crossfade between headlines, in place: no movement.
      ([...headsRef.current!.children] as HTMLElement[]).forEach((head, k) => (head.style.opacity = String(Math.max(0, 1 - smooth(Math.abs(q - k) / 0.45)))));
      // The phone goes quickly; then, once it has, the frame comes in.
      const phones = phoneRef.current!;
      phones.style.opacity = String(1 - smooth(q / 0.3));
      phones.style.visibility = q >= 0.3 ? "hidden" : "";
      const frame = frameRef.current!;
      frame.style.opacity = String(smooth((Math.min(q, 1) - 0.3) / 0.5));
      frame.style.visibility = q <= 0.3 ? "hidden" : "";
      frame.style.pointerEvents = q > 0.9 ? "" : "none";
    };
    const target = () => (innerHeight - track.getBoundingClientRect().top) / innerHeight;
    const tick = () => {
      const stage = document.querySelector<HTMLElement>("main[data-theme]");
      const dark = stage?.dataset.theme === "dark";
      const paper = stage ? getComputedStyle(stage).backgroundColor : "#ffffff";
      if (dark !== look.dark || paper !== look.paper) {
        look = { paper, dark };
        shared.dark = dark;
        pin.style.background = track.style.background = paper;
        pin.dataset.dark = dark ? "true" : "";
        const phone = next.querySelector<HTMLElement>("[data-phone]");
        if (phone) phone.dataset.dark = String(dark);
        dirty = true;
      }
      const goal = target();
      const follow = dials.motion.values.follow;
      const step = shown < 0 ? goal : shown + (goal - shown) * follow;
      if (dirty || Math.abs(step - shown) > 0.0003) {
        shown = Math.abs(goal - step) < 0.0003 ? goal : step;
        dirty = false;
        const reveal = lines ? draw(ctx, w, h, shown, dials) : 1;
        next.style.opacity = String(reveal);
        next.style.setProperty("--rise", `${(1 - reveal) * 40}px`);
      }
      // Not a scrub: past halfway through its stretch of scroll it goes on to the next tab, and back before halfway, in its own time.
      const now = performance.now();
      const dt = Math.max(0, Math.min(0.05, (now - lastTick) / 1000));
      lastTick = now;
      const into = goal - length();
      // On to each next tab past halfway through its stretch of scroll, back before halfway.
      for (let k = 1; k <= STEPS; k++) {
        if (into > SWAP * (k - 0.45) && state < k) state = k;
        if (into < SWAP * (k - 0.55) && state >= k) state = k - 1;
      }
      moved = clamp(moved + Math.sign(state - moved) * Math.min(Math.abs(state - moved), dt / CHANGE), 0, STEPS);
      swap(Math.floor(moved) + smooth(moved - Math.floor(moved)));
      frame = requestAnimationFrame(tick);
    };

    const observer = new ResizeObserver(size);
    observer.observe(pin);
    const unsubscribe = [dials.lines.subscribe(() => (dirty = true)), dials.motion.subscribe(size)];
    size();
    // The page settles on either tab rather than between them.
    const root = document.documentElement;
    const snapBefore = root.style.scrollSnapType;
    root.style.scrollSnapType = "y proximity";
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      root.style.scrollSnapType = snapBefore;
      observer.disconnect();
      unsubscribe.forEach((off) => off());
      dials.lines.destroy();
      dials.motion.destroy();
    };
  }, [lines]);

  return (
    <section ref={trackRef} className={styles.txTrack} style={{ height: "300svh" }}>
      {HEADLINES.map((h) => (
        <i key={h.loud} className={styles.txSnap} aria-hidden="true" />
      ))}
      <div ref={pinRef} className={styles.txPin}>
        <div ref={nextRef} className={`${styles.txNext} ${hero.flat}`}>
          <div ref={tabsRef} className={`${styles.txTabs} ${own.onColumn}`}>
            <i className={styles.txSlide} />
            <span><b>X</b>Guidance</span>
            <span><b>X</b>Your case</span>
            <span><b>X</b>Your case</span>
          </div>
          <div className={`${styles.txCopy} ${own.onColumn} ${own.copy}`}>
            <div ref={headsRef} className={styles.txHeads}>
              {HEADLINES.map((h) => (
                <h2 key={h.loud} className={own.head}>
                  <span className={own.quiet}>{h.quiet}</span> {h.loud}
                  {h.after && <span className={own.quiet}> {h.after}</span>}
                </h2>
              ))}
            </div>
            <ul>
              <li><b>X</b><span>Knows your context.<small>Something about it. And so on and so forth.</small></span></li>
              <li><b>X</b><span>Trial comparison.<small>Something about it. And so on and so forth.</small></span></li>
            </ul>
          </div>
          <div ref={phoneRef} className={styles.txPhones}>
            <CornerDial />
            <NextPhone />
          </div>
          <PulledFrame ref={frameRef} />
        </div>
        <canvas ref={canvasRef} className={styles.txLines} aria-hidden="true" hidden={!lines} />
      </div>
    </section>
  );
}
