"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { createDialRoot } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import { mountControls } from "./controls";
import { createLenses } from "./lenses";
import Compliance from "./compliance";
import PhoneScreen from "./phone-screen";
import { SHEET } from "./sheet-size";
import styles from "./reticle-flat.module.css";

const FONTS = ['400 17px "ABC Diatype"', '500 40px "ABC Diatype"', '700 17px "ABC Diatype"', '400 11px "ABC Diatype Mono"', '500 11px "ABC Diatype Mono"'];

/** The page, with its research hidden but for what each flat reticle shows of it. */
export default function ReticleView({ sheet }: { sheet: ReactNode }) {
  const stageRef = useRef<HTMLElement>(null);
  const underRef = useRef<HTMLDivElement>(null);
  const overRef = useRef<HTMLDivElement>(null);
  const sharpRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const qrRef = useRef<HTMLDivElement>(null);
  const deviceRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const lensesRef = useRef<ReturnType<typeof createLenses>>(null);
  const stepRef = useRef<[number, number]>([-1, 1]);
  const onStep = (step: number, steps: number) => {
    stepRef.current = [step, steps];
    lensesRef.current?.cue(step, steps);
  };

  useEffect(() => {
    const stage = stageRef.current!;
    let live = true;
    const dials = mountControls();
    const dialRoot = createDialRoot({ versions: "menu", theme: "light", defaultOpen: false });
    let lenses: ReturnType<typeof createLenses> | null = null;

    const arrange = () => {
      const p = dials.page.values;
      const d = dials.dark.values;
      stage.dataset.theme = p.dark ? "dark" : "light";
      stage.style.background = p.dark ? d.page : p.page;
      deviceRef.current!.style.background = p.dark ? d.phone : p.phone;
      deviceRef.current!.style.setProperty("--phone", String(p.phoneSize));
      screenRef.current!.style.setProperty("--phone", String(p.phoneSize));
      // The app is drawn at the size of the phone it was sketched on.
      screenRef.current!.style.setProperty("--s", String(deviceRef.current!.offsetHeight / 874));
      lenses?.resize();
    };
    const observer = new ResizeObserver(arrange);
    observer.observe(stage);
    const unsubscribes = [dials.page.subscribe(arrange), dials.dark.subscribe(arrange)];
    const unsubscribe = () => unsubscribes.forEach((off) => off());

    Promise.allSettled(FONTS.map((font) => document.fonts.load(font))).then(() => {
      if (!live) return;
      arrange();
      const planes = [...stage.querySelectorAll<HTMLElement>(`.${styles.plane}`)];
      lenses = createLenses({ stage, under: underRef.current!, over: overRef.current!, sharp: sharpRef.current!, planes, device: deviceRef.current!, hero: heroRef.current!, logos: qrRef.current!, nav: navRef.current! }, dials);
      lensesRef.current = lenses;
      lenses.cue(...stepRef.current);
      stage.dataset.ready = "true";
    });

    return () => {
      live = false;
      lenses?.destroy();
      lensesRef.current = null;
      observer.disconnect();
      unsubscribe();
      for (const kit of Object.values(dials)) kit.destroy();
      dialRoot.destroy();
    };
  }, []);

  return (
    <main ref={stageRef} className={`${styles.stage} ${styles.flat}`} data-theme="light">
      <div ref={underRef} className={styles.layer} aria-hidden="true" />
      <div ref={sharpRef} className={styles.floor} aria-hidden="true">
        <div className={styles.plane} style={{ width: SHEET.width, height: SHEET.height }}>{sheet}</div>
      </div>
      <div ref={overRef} className={styles.layer} aria-hidden="true" />
      <div ref={deviceRef} className={`${styles.device} ${styles.lifted}`} aria-hidden="true" />
      <PhoneScreen ref={screenRef} onStep={onStep} hold={() => !(lensesRef.current?.settled() ?? true)} />
      <header ref={navRef} className={styles.top}>
        <Link href="/" className={styles.name}><span>Healthier</span></Link>
        <nav aria-label="Main">
          <a href="/landing"><span>How it works</span></a>
          <a href="/landing"><span>What you get</span></a>
          <a href="/landing"><span>FAQ</span></a>
          <a href="/landing#case" data-strong="true"><span>Sign Up</span></a>
        </nav>
      </header>
      <div ref={heroRef} className={styles.hero}>
        <Link href="/" aria-label="Healthier home" className={styles.mark}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logos/healthier-mark-blue.svg" width="36.36" height="21" alt="" />
        </Link>
        <h1 className={styles.headline}>
          <span>The entire world of clinical research,</span>
          <span>Put to work on your case.</span>
        </h1>
        <p className={styles.note}>Healthier <span>finds the latest answers about your case, relevant clinical trials, and surfaces questions for your upcoming appointments.</span></p>
        <div className={styles.actions}>
          <a href="/landing#case"><span>Get started</span></a>
          <a href="/landing"><span>Learn more</span></a>
        </div>
      </div>
      <Compliance ref={qrRef} />
    </main>
  );
}
