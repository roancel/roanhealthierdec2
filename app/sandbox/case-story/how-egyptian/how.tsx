"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import PhoneScreens from "../phone-screens";
import cs from "../case-story.module.css";
import s from "./how.module.css";

/** How it works: a headline and a line under it for each chapter of the phone, shown in turn as the phone plays on (Figma 2133:403, its three phones made one). */
const STEPS = [
  ["Start by telling us about your case.", "Either by connecting your health record or uploading documents."],
  ["Receive an in-depth report in 24 hours.", "Your whole record is researched against the latest studies, treatments, trials, and guidance."],
  ["We’ll guide and update you across your care.", "Get plain language questions to ask your clinician, and updates as new research, trials, and guidance is released."],
] as const;

/** Each headline's width and its line's, as set in Figma: the second and third headlines wider than the column, so each sits on one line. */
const STEP_AT = [
  { head: 562, line: 562 },
  { head: 628, line: 448 },
  { head: 810, line: 562 },
];

const STATS = ["Trained on 21,350,340 research papers", "230,392 potential trials surfaced"];

/** Robert's case, as in Figma's render of 2133:344. */
const ROBERT = [
  "Checked Robert’s case across 4.136 active clinical trials",
  "Discovered ETX-636 trial that specifically targets ERS-110 mutations.",
  "Healthier caught this possibility only 4 days into treatment window.",
];

/** What happens to her records, in the dark (Figma 2128:1715). */
const PRIVATE = [
  "Your records and passwords are always encrypted.",
  "Your information is never shared with humans or AI.",
  "We cannot modify or delete your records.",
];

/** A screen held through so many screens' scroll, snapping to each: which of them it's at, as data-step on the section. */
function useHeldStep(count: number) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const section = ref.current!;
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const step = String(Math.min(count - 1, Math.max(0, Math.round(-section.getBoundingClientRect().top / innerHeight))));
      if (section.dataset.step !== step) section.dataset.step = step;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [count]);
  return ref;
}

/**
 * An orb as Figma's privacy orbs are: taken to its luminosity over what's behind, and blurred progressively, sharp from one point to fully blurred (21.2) at another.
 * There's no progressive blur in CSS, so it's two copies, a sharp one and a blurred one, crossfaded along that line; each copy in a box 32 larger all round, so the blur's halo isn't cut.
 * The line, from Figma's start and end offsets, as a gradient's angle and the two stops along it, in that larger box.
 */
function ProgressiveOrb({ className, src, angle, from, to }: { className: string; src: string; angle: number; from: number; to: number }) {
  const line = { "--angle": `${angle}deg`, "--from": `${from}%`, "--to": `${to}%` } as CSSProperties;
  return (
    <div className={`${s.blendOrb} ${className}`} style={line} aria-hidden="true">
      <div className={s.orbSharp}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" />
      </div>
      <div className={s.orbBlurred}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" />
      </div>
    </div>
  );
}

/** A dot over a line, as the stats and Robert's points are set. */
function Point({ children }: { children: string }) {
  return (
    <li className={s.point}>
      <i className={s.dotSmall} aria-hidden="true" />
      <p>{children}</p>
    </li>
  );
}

/** Three pairs of grey dots, over and under the quote. */
function Dashes() {
  return (
    <span className={s.dashes} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

/**
 * The site, as laid out in Figma (Healthier, 2131:331), every word in English Egyptian: the promise, the platform among its orbs, how it works with one phone held
 * while its three headlines change, Robert's case, and his words. A screen to each, snapping.
 */
export default function HowItWorks() {
  const stepsRef = useHeldStep(STEPS.length);

  useEffect(() => {
    const html = document.documentElement;
    html.style.scrollSnapType = "y mandatory";
    return () => {
      html.style.removeProperty("scroll-snap-type");
    };
  }, []);

  return (
    <div className={`${cs.csStory} ${s.site}`}>
      {/* The promise: the mark at the top, a small orb, the line in the middle, and who it was built with at the foot. */}
      <section className={`${s.screen} ${s.hero}`} aria-label="Healthier">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={s.mark} src="/case-story/site/mark.svg" alt="Healthier" />
        {/* The small orb over the line, out for now (Caliper).
        <img className={s.heroOrb} src="/case-story/site/orb-a.png" alt="" />
        */}
        <h1 className={s.heroLine}>Put the whole world of frontier medicine to work on your case.</h1>
        <div className={s.partners}>
          <p>Built in collaboration with frontier clinical researchers.</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/case-story/site/partners.svg" alt="Mayo Clinic, OpenAI, Stanford Medicine" />
        </div>
      </section>

      {/* The platform: in the blue-grey, among three orbs, what it is and what it has done. */}
      <section className={`${s.screen} ${s.platform}`} aria-label="The platform">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={`${s.orb} ${s.orbRight}`} src="/case-story/site/orb-b.png" alt="" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={`${s.orb} ${s.orbLow}`} src="/case-story/site/orb-a.png" alt="" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={`${s.orb} ${s.orbLeft}`} src="/case-story/site/orb-c.png" alt="" />
        <div className={s.statement}>
          <i className={s.dot} aria-hidden="true" />
          <h2>The single most advanced clinical research platform made for patients.</h2>
        </div>
        <ul className={`${s.points} ${s.platformPoints}`}>
          {STATS.map((text) => (
            <Point key={text}>{text}</Point>
          ))}
        </ul>
      </section>

      {/* How it works: held through three screens' scroll, a step to each ([data-how-step], which the phone follows); its headline changing, the phone the same throughout. */}
      <section ref={stepsRef} className={s.steps} aria-label="How it works" data-step="0">
        {STEPS.map((_, k) => (
          <i key={k} className={s.stop} style={{ top: `${k * 100}svh` }} data-how-step="" aria-hidden="true" />
        ))}
        <div className={s.stage}>
          <div className={s.heads}>
            {STEPS.map(([head, line], k) => (
              <div key={k} className={s.stepHead} data-at={k}>
                <h2 style={{ width: `calc(${STEP_AT[k].head} * var(--u))` }}>{head}</h2>
                <p style={{ width: `calc(${STEP_AT[k].line} * var(--u))` }}>{line}</p>
              </div>
            ))}
          </div>
          <div className={s.phone}>
            <PhoneScreens />
          </div>
        </div>
      </section>

      {/* Robert's case: his photo on the left, what Healthier did on the right. */}
      <section className={`${s.screen} ${s.robert}`} aria-label="A case study">
        <div className={s.robertPhoto}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/case-story/site/robert.jpg" alt="Robert" />
        </div>
        <div className={s.robertCase}>
          <div className={s.statement}>
            <i className={s.dot} aria-hidden="true" />
            <h2>Healthier helped Robert find a clinical trial during his battle with melanoma.</h2>
          </div>
          <ul className={`${s.points} ${s.robertPoints}`}>
            {ROBERT.map((text) => (
              <Point key={text}>{text}</Point>
            ))}
          </ul>
        </div>
      </section>

      {/* His words. */}
      <section className={`${s.screen} ${s.quote}`} aria-label="In his words">
        <div className={s.quoteBox}>
          <Dashes />
          <figure>
            <blockquote>
              Without Healthier, I would never have sought out that trial.
              <br />
              And that moment was a breakthrough in my case.
            </blockquote>
            <figcaption>Robert M. Burlington, Vermont.</figcaption>
          </figure>
          <Dashes />
        </div>
      </section>

      {/* Their records: in black, among the orbs, blurred and grey, what's kept and never done (Figma 2128:1715). */}
      <section className={`${s.screen} ${s.privacy}`} aria-label="Your records">
        <ProgressiveOrb className={s.privacyRight} src="/case-story/site/orb-b.png" angle={166.99} from={49.05} to={77.45} />
        <ProgressiveOrb className={s.privacyLow} src="/case-story/site/orb-a.png" angle={124.58} from={28.21} to={66.35} />
        <ProgressiveOrb className={s.privacyLeft} src="/case-story/site/orb-c.png" angle={112.99} from={49.24} to={74.96} />
        <div className={s.statement}>
          <i className={s.dot} aria-hidden="true" />
          <h2>Your health records always stay yours.</h2>
        </div>
        <ul className={`${s.points} ${s.privacyPoints}`}>
          {PRIVATE.map((text) => (
            <Point key={text}>{text}</Point>
          ))}
        </ul>
      </section>

      {/* The ask: tell us about your case, a white button with its arrow, and the mark at the foot (Figma 2128:1765). */}
      <section className={`${s.screen} ${s.ask}`} aria-label="Get started">
        <div className={s.askLine}>
          <Dashes />
          <h2>Tell us about your case.</h2>
        </div>
        <a className={s.askButton} href="/landing#case" aria-label="Tell us about your case">
          <span aria-hidden="true">➔</span>
        </a>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={s.markFoot} src="/case-story/site/mark.svg" alt="Healthier" />
      </section>
    </div>
  );
}
