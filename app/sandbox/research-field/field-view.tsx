"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { createDialRoot } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import { mountFieldControls } from "./field-controls";
import { cameraTransform } from "./camera";
import { entranceFrames } from "./entrance";
import { FADE_STOPS } from "./look";
import { createOrbs } from "./orbs";
import { SHEET } from "./sheet-size";
import styles from "./research-field.module.css";

/** The window the sheet is drawn for; it bleeds past the edges a little. */
const WINDOW = { width: 1740, height: 1080 };
const FONTS = ['400 17px "ABC Diatype"', '500 40px "ABC Diatype"', '700 17px "ABC Diatype"', '400 11px "ABC Diatype Mono"', '500 11px "ABC Diatype Mono"'];

export default function FieldView({ sheet }: { sheet: ReactNode }) {
  const stageRef = useRef<HTMLElement>(null);
  const floorRef = useRef<HTMLDivElement>(null);
  const planeRef = useRef<HTMLDivElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const notesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current!;
    const plane = planeRef.current!;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let running: Animation[] = [];
    let live = true;
    let ready = false;

    const play = () => {
      if (!ready) return;
      for (const animation of running) animation.cancel();
      running = [];
      stage.dataset.ready = "true";
      orbs?.enter(still.matches ? 0 : entrance.values.hold + entrance.values.seconds * 0.22);
      if (still.matches) return;
      const e = entrance.values;
      const ms = 1000;
      const total = e.hold + e.seconds;
      const run = (element: Element, frames: Keyframe[], delay: number, seconds: number, easing: string) => {
        running.push(element.animate(frames, { delay: delay * ms, duration: seconds * ms, easing, fill: "backwards" }));
      };

      run(plane, entranceFrames(e), 0, total, "linear");
      run(plane, [{ opacity: 0 }, { opacity: colors.values.opacity }], 0, Math.min(e.fadeIn, total), "ease-out");
      run(fadeRef.current!, [{ opacity: 0 }, { opacity: 1 }], e.hold + e.seconds * 0.04, e.seconds * 0.3, "ease-in-out");
      Array.from(heroRef.current!.children).forEach((child) => {
        const opacity = getComputedStyle(child).opacity;
        run(child, [{ opacity: 0 }, { opacity }], e.hold + e.seconds * 0.14, e.seconds * 0.35, "cubic-bezier(0.2, 0.7, 0.2, 1)");
      });
    };

    const dials = mountFieldControls(() => play());
    const { entrance, fade, colors, camera, orbs: orbDials, icons, reticles, layout } = dials;
    // After the panels: a root that sees the first one arrive alone opens itself.
    const dialRoot = createDialRoot({ versions: "menu", theme: "light", defaultOpen: false });

    let clearing = { rx: 1, ry: 1, from: 0 };
    let orbs: ReturnType<typeof createOrbs> = null;
    const arrange = () => {
      const { clientWidth: w, clientHeight: h } = stage;
      if (!w || !h) return;
      plane.style.zoom = String(Math.max(w / WINDOW.width, h / WINDOW.height) * layout.values.size);
      const f = fade.values;
      const c = colors.values;
      plane.style.opacity = String(c.opacity);
      for (const [name, value] of [["--text", c.text], ["--diagram", c.diagramInk], ["--accent", c.accent], ["--second", c.secondAccent], ["--tint", `${c.tint * 100}%`], ["--quiet", `${c.quietText * 100}%`]]) plane.style.setProperty(name, value);
      stage.style.perspective = `${camera.values.distance}px`;
      floorRef.current!.style.transform = cameraTransform(camera.values);
      const reach = Math.max(f.reach, f.clear + 0.01);
      // Never so narrow that type runs under the headline.
      const rx = Math.max(w * reach, 300);
      const from = Math.max(w * f.clear, 190) / rx;
      const ry = Math.max(h * reach * f.roundness * 1.25, 300);
      const at = (t: number) => `${((from + (1 - from) * t) * 100).toFixed(2)}%`;
      const stops = FADE_STOPS;
      clearing = { rx, ry, from };
      orbs?.resize();
      fadeRef.current!.style.background = `radial-gradient(${rx}px ${ry}px at 50% 50%, #fff 0%, ${stops.map(([t, a]) => `rgb(255 255 255 / ${a}) ${at(t)}`).join(", ")})`;
    };
    const observer = new ResizeObserver(arrange);
    observer.observe(stage);
    const subscriptions = [fade.subscribe(arrange), layout.subscribe(arrange), camera.subscribe(arrange), colors.subscribe(() => {
      arrange();
      orbs?.print();
    })];
    Promise.allSettled(FONTS.map((font) => document.fonts.load(font))).then(() => {
      if (!live) return;
      ready = true;
      arrange();
      orbs = createOrbs({ stage, plane, canvas: canvasRef.current!, notes: notesRef.current!, hero: heroRef.current!, veil: fadeRef.current! }, dials, () => clearing);
      // The scene draws the sheet; without one, the page shows its own.
      floorRef.current!.style.visibility = orbs ? "hidden" : "";
      orbs?.print();
      play();
    });

    return () => {
      live = false;
      for (const animation of running) animation.cancel();
      orbs?.destroy();
      observer.disconnect();
      for (const unsubscribe of subscriptions) unsubscribe();
      for (const kit of [entrance, fade, colors, camera, orbDials, icons, reticles, layout]) kit.destroy();
      dialRoot.destroy();
    };
  }, []);

  return (
    <main ref={stageRef} className={styles.stage}>
      <div ref={floorRef} className={styles.floor} aria-hidden="true">
        <div ref={planeRef} className={styles.plane} style={{ width: SHEET.width, height: SHEET.height }}>{sheet}</div>
      </div>
      <div ref={fadeRef} className={styles.fade} />
      <canvas ref={canvasRef} className={styles.orbs} aria-hidden="true" />
      <div ref={notesRef} className={styles.thoughts} aria-hidden="true" />
      <div ref={heroRef} className={styles.hero}>
        <Link href="/" aria-label="Healthier home" className={styles.mark}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logos/healthier-glass-ring-mark.svg" width="36.36" height="21" alt="" />
        </Link>
        <h1 className={styles.headline}>
          <span>The entire world of clinical research.</span>
          <span>Put it to work on your case.</span>
        </h1>
        <p className={styles.note}>Just a few minutes to get started.</p>
        <div className={styles.actions}>
          <a href="/landing#case"><span>Get started</span></a>
          <a href="/landing"><span>Learn more</span></a>
        </div>
      </div>
    </main>
  );
}
