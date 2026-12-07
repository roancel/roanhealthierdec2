"use client";

import { useEffect, useRef } from "react";
import ResearchSheet from "../reticle-flat/research-sheet";
import { SHEET } from "../reticle-flat/sheet-size";
import flat from "../reticle-flat/reticle-flat.module.css";
import { mountControls } from "./controls";
import { createGlobes } from "./globes";
import { Kerned, typeTo } from "./kerning";
import styles from "./case-story.module.css";

/** Of the one turn, how much it takes to carry the figure from where it waits to the middle of the frame. */
const GATHER = 0.6 / (0.48 + 0.55 + 1);
/** Seconds for the motion to catch up with the scroll: a quick ease out, as if carried on a little by it. */
const CATCH = 0.16;
/** Held, in screens of scroll, once the band has the whole screen: from the peek to fully on how it works is about two scrolls. */
const HELD = 0.55;
/** Seconds the globes take to come spinning in, the first time the band is seen. */
const ENTER = 2.4;
/** When the first logo starts in, and how far apart the three come, in seconds. */
const LOGOS_AT = 0.5;
const LOGO_GAP = 0.45;
/** In screens, from the peek until how it works has landed: the band rising, held, then scrolling away under how it works. The one turn spans all of it. */
const SPAN = 0.48 + HELD + 1;

const FONTS = ['400 11px "ABC Diatype Mono"', '500 11px "ABC Diatype Mono"', '400 17px "ABC Diatype"', '700 17px "ABC Diatype"'];

/**
 * The blue band under the third statement: three frosted globes wandering over the research, each magnifying what is under it.
 * First a peek: the band in the bottom half of the screen. Scrolling on, it rises to fill the screen as the globes gather into a spiral, big, middle, small;
 * then the spiral turns once, whole, about the middle, each globe passing through every size, never touching. All of it as the page scrolls freely, held for nearly two screens, from the peek into how it works. The partners and the way in step aside meanwhile.
 */
export default function GlobeHero() {
  const trackRef = useRef<HTMLDivElement>(null);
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
    // The sky runs top to bottom of what shows: the band at the peek, the whole screen once it is in.
    const paint = () => {
      const s = dials.sky.values;
      stage.style.background = `linear-gradient(${s.top}, ${s.bottom} calc(var(--reach, 52) * 1%), ${s.bottom})`;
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
        stage, field: () => stage.clientHeight * 0.52, over: overRef.current!, sharp: sharpRef.current!, faint: faintRef.current!, planes, glass: glassRef.current!,
        keepOff: () => [askRef.current, partnersRef.current!, ...menu()].filter((el): el is HTMLElement => !!el),
      }, dials);
      stage.dataset.ready = "true";
    });
    // From the scroll: how far past the peek, and so how far the band has risen. The one turn goes with it, from the peek all the way into how it works, and catches up a moment after, easing out.
    const track = trackRef.current!;
    const partners = partnersRef.current!;
    let frame = 0;
    let through = 0;
    let enterAt = -1;

    /**
     * Once, the first time the band lands at the peek: "Built in collaboration with" fades in, then the three logos fade in one by one, left to right.
     * Once they are in, the way in shows as a circle locked to the bottom right corner, and stretches out into its pill as its words type in.
     */
    // The way in is commented out for now (Caliper): everything it did is skipped while it is away.
    const ask = askRef.current;
    const askWords = ask?.querySelector<HTMLElement>("[data-ask]") ?? null;
    const credit = partners.querySelector<HTMLElement>("p")!;
    const logos = [...partners.querySelectorAll<HTMLElement>("[data-logo]")];
    const pace = (el: HTMLElement) => Math.min(1.3, Math.max(0.35, el.querySelectorAll("[data-ch]").length * 0.028));
    if (askWords) typeTo(askWords, 0);
    let introAt = -1;
    let edges: number[] = [];
    let blank: boolean[] = [];
    let pad = 0;
    let lead = 0;
    let round = 0;
    const intro = (now: number, past: number) => {
      if (introAt < 0) {
        if (track.getBoundingClientRect().top > innerHeight * 0.48 + 4) return;
        introAt = now;
      }
      if (introAt === now && ask && askWords) {
        // At its full width, where each letter ends, and the room after the last; then closed to a circle.
        ask.style.width = "";
        // Measured on screen while it is still scaled down out of sight, so taken back to its own size.
        const box = ask.getBoundingClientRect();
        const shrunk = box.width / ask.offsetWidth || 1;
        const letters = [...askWords.querySelectorAll<HTMLElement>("[data-ch]")];
        edges = letters.map((ch) => (ch.getBoundingClientRect().right - box.left) / shrunk);
        blank = letters.map((ch) => !ch.textContent!.trim());
        pad = ask.offsetWidth - (edges.at(-1) ?? 0);
        lead = parseFloat(getComputedStyle(ask).paddingLeft);
        round = ask.offsetHeight;
        ask.style.width = `${round}px`;
      }
      const t = (now - introAt) / 1000;
      // The line fades in; then each logo, one at a time, left to right; then the way in, a circle that stretches out into its pill as its words type in.
      credit.toggleAttribute("data-in", t > 0.1);
      logos.forEach((logo, k) => logo.toggleAttribute("data-in", t > LOGOS_AT + k * LOGO_GAP));
      if (!ask || !askWords) return;
      const after = LOGOS_AT + (logos.length - 1) * LOGO_GAP + 0.5;
      const typed = (t - after - 0.55) / (pace(askWords) * 1.3);
      const stage = t < after ? "hidden" : typed <= 0 ? "dot" : "open";
      if (ask.dataset.intro !== stage) ask.dataset.intro = stage;
      typeTo(askWords, typed);
      if (stage === "open") {
        // Fitted to the words so far, the same room either side of them: to the last letter typed (not a space just typed after it).
        let n = Number(askWords.dataset.typed ?? 0);
        while (n > 0 && blank[n - 1]) n--;
        const words = n ? edges[n - 1] - lead : 0;
        const fit = lead + words + pad;
        // While still narrower than the circle, the words sit in its middle.
        const left = fit < round ? (round - words) / 2 : lead;
        const width = `${Math.max(round, fit).toFixed(1)}px`;
        if (ask.style.width !== width) ask.style.width = width;
        const padding = left === lead ? "" : `${left.toFixed(1)}px`;
        if (ask.style.paddingLeft !== padding) ask.style.paddingLeft = padding;
        // Once all typed, sized by its words again, not by what was measured: so however the window is scaled after, the room either side stays even.
        if (n === edges.length) {
          ask.style.width = "";
          ask.style.paddingLeft = "";
        }
      }
      void past;
    };
    let last = performance.now();
    const follow = (now: number) => {
      frame = requestAnimationFrame(follow);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const h = innerHeight;
      const past = Math.max(0, h * 0.48 - track.getBoundingClientRect().top) / h;
      const risen = Math.min(1, past / 0.48);
      stage.style.setProperty("--reach", (52 + 48 * risen).toFixed(2));
      // The turn spans the whole of the one scroll, from the peek on into how it works.
      const along = Math.min(1, past / SPAN);
      through += (along - through) * (1 - Math.exp(-dt / CATCH));
      if (Math.abs(along - through) < 1e-4) through = along;
      // The first time the band comes into view, the globes come spinning in from off the frame.
      if (enterAt < 0 && track.getBoundingClientRect().top < h) enterAt = now;
      const coming = enterAt < 0 ? 0 : Math.min(1, (now - enterAt) / 1000 / ENTER);
      globes?.pose(through / GATHER, through, coming);
      partners.toggleAttribute("data-away", past > 0.02);
      intro(now, past);
    };
    frame = requestAnimationFrame(follow);
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      globes?.destroy();
      observer.disconnect();
      offSky();
      for (const kit of Object.values(dials)) kit.destroy();
    };
  }, []);

  return (
    <div ref={trackRef} className={styles.csTrack} style={{ height: `${100 + HELD * 100}svh` }}>
    <section ref={stageRef} className={`${styles.csGlobes} ${flat.flat}`} data-tone="light" aria-label="Built with">
      <div ref={faintRef} className={`${flat.floor} ${styles.csFaint}`} aria-hidden="true">
        <div className={flat.plane} style={{ width: SHEET.width, height: SHEET.height }}><ResearchSheet /></div>
      </div>
      <canvas ref={glassRef} className={flat.layer} style={{ width: "100%", height: "100%" }} aria-hidden="true" />
      <div ref={sharpRef} className={flat.floor} aria-hidden="true">
        <div className={flat.plane} style={{ width: SHEET.width, height: SHEET.height }}><ResearchSheet /></div>
      </div>
      <div ref={overRef} className={flat.layer} aria-hidden="true" />
      {/* For now, a still over the live globes in their place (placeholder): the glass globes on grey. The menu dark over it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/case-story/how/orbs.jpg" alt="" className={styles.csLensStill} aria-hidden="true" />
      {/* The way in, commented out for now (Caliper).
      <a ref={askRef} href="/landing#case" className={styles.csAsk} data-pill="" data-intro="hidden" aria-label="Tell us about your case.">
        <span data-ask=""><Kerned runs={[["Tell us about your case.", -1]]} /></span>
      </a>
      */}
      {/* The logos all white, as drawn: each pixel white, its brightness its strength. Their own, not a blend, so it holds however they are layered or faded. */}
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <filter id="cs-white" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.2126 0.7152 0.0722 0 0" result="lit" />
          <feComposite in="lit" in2="SourceAlpha" operator="in" />
        </filter>
      </svg>
      <div ref={partnersRef} className={styles.csPartners}>
        <p><Kerned runs={[["Built in collaboration with", 0]]} /></p>
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/case-story/openai.png" alt="OpenAI" className={styles.csOpenai} data-logo="" />
          <span className={styles.csStanford} role="img" aria-label="Stanford Medicine" data-logo="">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/case-story/stanford-a.svg" alt="" style={{ left: "28.72%", top: "68.19%", width: "71.28%", height: "29.49%" }} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/case-story/stanford-b.svg" alt="" style={{ left: "28.65%", top: "0", width: "71.35%", height: "54.4%" }} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/case-story/stanford-c.svg" alt="" style={{ left: "0", top: "4.59%", width: "22.42%", height: "95.41%" }} />
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/case-story/mayo.png" alt="Mayo Clinic Platform" className={styles.csMayo} data-logo="" />
        </div>
      </div>
    </section>
    {/* The peek, the band filling the bottom half of the screen. */}
    <div className={styles.csStop} data-peek="" style={{ height: "52svh", scrollSnapAlign: "end" }} />
    </div>
  );
}
