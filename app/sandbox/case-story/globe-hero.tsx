"use client";

import { useEffect, useRef } from "react";
import ResearchSheet from "../reticle-flat/research-sheet";
import { SHEET } from "../reticle-flat/sheet-size";
import flat from "../reticle-flat/reticle-flat.module.css";
import { mountControls } from "./controls";
import { createGlobes } from "./globes";
import styles from "./case-story.module.css";

const FONTS = ['400 11px "ABC Diatype Mono"', '500 11px "ABC Diatype Mono"', '400 17px "ABC Diatype"', '700 17px "ABC Diatype"'];

/** The blue band under the third statement: three frosted globes wandering over the research, each magnifying what is under it. */
export default function GlobeHero() {
  const stageRef = useRef<HTMLElement>(null);
  const faintRef = useRef<HTMLDivElement>(null);
  const sharpRef = useRef<HTMLDivElement>(null);
  const glassRef = useRef<HTMLCanvasElement>(null);
  const overRef = useRef<HTMLDivElement>(null);
  const askRef = useRef<HTMLAnchorElement>(null);
  const partnersRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current!;
    let live = true;
    const dials = mountControls();
    let globes: ReturnType<typeof createGlobes> | null = null;
    const paint = () => {
      const s = dials.sky.values;
      stage.style.background = `linear-gradient(${s.top}, ${s.bottom})`;
    };
    paint();
    const offSky = dials.sky.subscribe(paint);
    const observer = new ResizeObserver(() => globes?.resize());
    observer.observe(stage);
    Promise.allSettled(FONTS.map((font) => document.fonts.load(font))).then(() => {
      if (!live) return;
      const planes = [...stage.querySelectorAll<HTMLElement>(`.${flat.plane}`)];
      // The fixed menu is looked up each time: it is over the frame wherever the page has scrolled to.
      const menu = () => [...document.querySelectorAll<HTMLElement>("[data-story-nav] > *")];
      globes = createGlobes({
        stage, over: overRef.current!, sharp: sharpRef.current!, faint: faintRef.current!, planes, glass: glassRef.current!,
        keepOff: () => [askRef.current!, partnersRef.current!, ...menu()],
      }, dials);
      stage.dataset.ready = "true";
    });
    return () => {
      live = false;
      globes?.destroy();
      observer.disconnect();
      offSky();
      for (const kit of Object.values(dials)) kit.destroy();
    };
  }, []);

  return (
    <section ref={stageRef} className={`${styles.csGlobes} ${flat.flat}`} data-tone="blue" aria-label="Built with">
      <div ref={faintRef} className={`${flat.floor} ${styles.csFaint}`} aria-hidden="true">
        <div className={flat.plane} style={{ width: SHEET.width, height: SHEET.height }}><ResearchSheet /></div>
      </div>
      <canvas ref={glassRef} className={flat.layer} style={{ width: "100%", height: "100%" }} aria-hidden="true" />
      <div ref={sharpRef} className={flat.floor} aria-hidden="true">
        <div className={flat.plane} style={{ width: SHEET.width, height: SHEET.height }}><ResearchSheet /></div>
      </div>
      <div ref={overRef} className={flat.layer} aria-hidden="true" />
      <a ref={askRef} href="/landing#case" className={styles.csAsk} data-pill="">
        <i aria-hidden="true" />
        <span>Tell us about your case.</span>
      </a>
      <div ref={partnersRef} className={styles.csPartners}>
        <p>Built in collaboration with</p>
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/case-story/openai.png" alt="OpenAI" className={styles.csOpenai} />
          <span className={styles.csStanford} role="img" aria-label="Stanford Medicine">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/case-story/stanford-a.svg" alt="" style={{ left: "28.72%", top: "68.19%", width: "71.28%", height: "29.49%" }} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/case-story/stanford-b.svg" alt="" style={{ left: "28.65%", top: "0", width: "71.35%", height: "54.4%" }} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/case-story/stanford-c.svg" alt="" style={{ left: "0", top: "4.59%", width: "22.42%", height: "95.41%" }} />
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/case-story/mayo.png" alt="Mayo Clinic Platform" className={styles.csMayo} />
        </div>
      </div>
    </section>
  );
}
