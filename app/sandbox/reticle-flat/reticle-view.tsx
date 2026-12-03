"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { createDialRoot } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import { mountControls } from "./controls";
import { entranceFrames } from "./entrance";
import { createLenses } from "./lenses";
import PhoneScreen from "./phone-screen";
import { SHEET } from "./sheet-size";
import styles from "./reticle-flat.module.css";

const FONTS = ['400 17px "ABC Diatype"', '500 40px "ABC Diatype"', '700 17px "ABC Diatype"', '400 11px "ABC Diatype Mono"', '500 11px "ABC Diatype Mono"'];

/** The fade's shape, as a mask: solid at the bottom left of the research, gone by its middle. */
const VEIL_MASK = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1728 1117" preserveAspectRatio="none"><defs><linearGradient id="v" x1="1006.2" y1="823.9" x2="1295.9" y2="534.3" gradientUnits="userSpaceOnUse"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><path d="M1028.2 0L1728 1117H813.8L826.5 179.9Z" fill="url(#v)"/></svg>')})`;

/** Between two colours, by a share. */
function mixHex(a: string, b: string, k: number) {
  const [x, y] = [parseInt(a.slice(1), 16), parseInt(b.slice(1), 16)];
  return "#" + [16, 8, 0].map((s) => Math.round(((x >> s) & 255) * (1 - k) + ((y >> s) & 255) * k).toString(16).padStart(2, "0")).join("");
}

/** The page, with its research hidden but for what each flat reticle shows of it. */
export default function ReticleView({ sheet }: { sheet: ReactNode }) {
  const stageRef = useRef<HTMLElement>(null);
  const underRef = useRef<HTMLDivElement>(null);
  const overRef = useRef<HTMLDivElement>(null);
  const sharpRef = useRef<HTMLDivElement>(null);
  const blurredRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const qrRef = useRef<HTMLDivElement>(null);
  const deviceRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const veilRef = useRef<SVGSVGElement>(null);
  const glassRef = useRef<HTMLCanvasElement>(null);
  const lensesRef = useRef<ReturnType<typeof createLenses>>(null);
  const stepRef = useRef<[number, number]>([-1, 1]);
  const onStep = (step: number, steps: number) => {
    stepRef.current = [step, steps];
    lensesRef.current?.cue(step, steps);
  };

  useEffect(() => {
    const stage = stageRef.current!;
    let live = true;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let running: Animation[] = [];
    /** The research comes in toward the reader, then the reticles, words and phone after it. */
    const play = () => {
      for (const animation of running) animation.cancel();
      running = [];
      if (still.matches || stage.dataset.ready !== "true") return;
      const e = dials.entrance.values;
      const total = e.hold + e.seconds;
      const run = (element: Element, frames: Keyframe[], delay: number, seconds: number, easing: string) => {
        running.push(element.animate(frames, { delay: delay * 1000, duration: seconds * 1000, easing, fill: "backwards" }));
      };
      for (const plane of stage.querySelectorAll(`.${styles.plane}`)) {
        run(plane, entranceFrames(e), 0, total, "linear");
        run(plane, [{ opacity: 0 }, { opacity: 1 }], 0, Math.min(e.fadeIn, total), "ease-out");
      }
      const after = [underRef.current!, glassRef.current!, overRef.current!, deviceRef.current!, screenRef.current!, ...heroRef.current!.children];
      for (const element of after) {
        const opacity = getComputedStyle(element).opacity;
        run(element, [{ opacity: 0 }, { opacity }], e.hold + e.seconds * 0.14, e.seconds * 0.35, "cubic-bezier(0.2, 0.7, 0.2, 1)");
      }
    };
    const dials = mountControls(() => play());
    const dialRoot = createDialRoot({ versions: "menu", theme: "light", defaultOpen: false });
    let lenses: ReturnType<typeof createLenses> | null = null;

    const arrange = () => {
      const p = dials.page.values;
      const d = dials.dark.values;
      const dark = dials.mode.values.dark;
      const g = dials.glass.values;
      const veil = veilRef.current!;
      stage.dataset.theme = dark || g.on ? "dark" : "light";
      // For the page below: the glass is the hero's own; after it the page is light.
      stage.dataset.glass = String(g.on);
      stage.style.background = dark ? d.page : p.page;
      // The page colour, for the fades that hand things back to it.
      stage.style.setProperty("--paper", dark ? d.page : p.page);
      stage.style.removeProperty("--veil");
      if (g.on) {
        // A slate sky: darker above, paler below. The menu's fade takes the colour at the top, the research's the colour low down where it is.
        const at = (k: number) => mixHex(g.skyTop, g.skyBottom, k);
        stage.style.background = `linear-gradient(${at(0)}, ${at(1)})`;
        // Its colour, for the part of the page below to carry on in.
        stage.style.backgroundColor = at(1);
        stage.style.setProperty("--paper", at(0));
        // The fade over the research in the sky itself, in the fade's own shape: one colour would show against the sky.
        stage.style.setProperty("--veil", "transparent");
        Object.assign(veil.style, { background: stage.style.background, maskImage: VEIL_MASK, webkitMaskImage: VEIL_MASK, maskSize: "100% 100%", webkitMaskSize: "100% 100%" });
      } else {
        for (const name of ["background", "mask-image", "-webkit-mask-image", "mask-size", "-webkit-mask-size"]) veil.style.removeProperty(name);
      }
      deviceRef.current!.style.background = g.on ? g.phone : dark ? d.phone : p.phone;
      // The app on the phone goes dark with the page; with the glass the phone stays white.
      deviceRef.current!.dataset.dark = screenRef.current!.dataset.dark = String(dark && !g.on);
      // On the page as a whole, so a phone further down the page is the same size.
      document.documentElement.style.setProperty("--phone", String(p.phoneSize));
      // The app is drawn at the size of the phone it was sketched on.
      screenRef.current!.style.setProperty("--s", String(deviceRef.current!.offsetHeight / 874));
      lenses?.resize();
    };
    const observer = new ResizeObserver(arrange);
    observer.observe(stage);
    const unsubscribes = [dials.mode.subscribe(arrange), dials.glass.subscribe(arrange), dials.page.subscribe(arrange), dials.dark.subscribe(arrange)];
    const unsubscribe = () => unsubscribes.forEach((off) => off());

    Promise.allSettled(FONTS.map((font) => document.fonts.load(font))).then(() => {
      if (!live) return;
      arrange();
      const planes = [...stage.querySelectorAll<HTMLElement>(`.${styles.plane}`)];
      lenses = createLenses({ stage, under: underRef.current!, over: overRef.current!, sharp: sharpRef.current!, blurred: blurredRef.current!, planes, device: deviceRef.current!, hero: heroRef.current!, logos: qrRef.current!, nav: navRef.current!, glass: glassRef.current! }, dials);
      lensesRef.current = lenses;
      lenses.cue(...stepRef.current);
      stage.dataset.ready = "true";
      play();
    });

    return () => {
      live = false;
      for (const animation of running) animation.cancel();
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
      {/* The same research, blurred behind the right of the page: what each lens shows sharp. */}
      <div ref={blurredRef} className={`${styles.floor} ${styles.blurred}`} aria-hidden="true">
        <div className={styles.plane} style={{ width: SHEET.width, height: SHEET.height }}>{sheet}</div>
      </div>
      {/* Figma's fade over it, in page colour: the research falls away toward the bottom left. */}
      <svg ref={veilRef} className={styles.veil} viewBox="0 0 1728 1117" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="research-veil" x1="1006.2" y1="823.9" x2="1295.9" y2="534.3" gradientUnits="userSpaceOnUse">
            <stop stopColor="currentColor" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M1028.2 0L1728 1117H813.8L826.5 179.9Z" fill="url(#research-veil)" />
      </svg>
      {/* The globes, live, under what each one shows. */}
      <canvas ref={glassRef} className={styles.layer} style={{ width: "100%", height: "100%" }} aria-hidden="true" />
      <div ref={sharpRef} className={styles.floor} aria-hidden="true">
        <div className={styles.plane} style={{ width: SHEET.width, height: SHEET.height }}>{sheet}</div>
      </div>
      <div ref={overRef} className={styles.layer} aria-hidden="true" />
      <div ref={deviceRef} className={`${styles.device} ${styles.lifted}`} aria-hidden="true" />
      <PhoneScreen ref={screenRef} onStep={onStep} hold={() => !(lensesRef.current?.settled() ?? true)} />
      <div className={styles.navFade} aria-hidden="true" />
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
          <i className={styles.brandMark} style={{ width: 36.36, height: 21 }} />
        </Link>
        <h1 className={styles.headline}>
          <span className={styles.lead}>The entire world of clinical research.</span>
          <span>Put it to work on your case.</span>
        </h1>
        <p className={styles.note}>Only a few minutes to get started.</p>
        <div className={styles.actions}>
          <a href="/landing#case"><span>Get started</span></a>
          <a href="/landing"><span>Learn more</span></a>
        </div>
      </div>
      {/* The SOC 2 and HIPAA logos are off for now: kept as an empty place, so nothing needs to keep clear of them. */}
      <div ref={qrRef} hidden />
    </main>
  );
}
