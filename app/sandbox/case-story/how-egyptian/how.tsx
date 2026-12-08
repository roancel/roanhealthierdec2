"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import Link from "next/link";
import PhoneScreens, { PhoneTabs } from "../phone-screens";
import { Kerned as KernedTuned, kern, typeTo, type Run } from "../kerning";
import cs from "../case-story.module.css";
import s from "./how.module.css";

/** The headlines' tracking was set for Circular's ExtraBlack; in English Egyptian, they're set as drawn, their pair kerning still added back. */
const Kerned = ({ runs }: { runs: Run[] }) => <KernedTuned runs={runs.map(([text, , mark]) => [text, 0, mark] as Run)} />;

/** px at 133 as in Figma, in percent of the size. */
const at133 = (px: number) => (px / 133) * 100;
const T8 = at133(-10.64);
const T6 = at133(-7.98);
const T5 = at133(-6.65);
const T7 = at133(-9.31);
const T9 = at133(-11.97);
const T4 = at133(-5.32);

/**
 * The hero's two headlines, ExtraBlack 133 at 0.8, the lead in the grey and the rest in black.
 * Both exactly as kerned in Figma (2099:1531, 2110:9956), their lines as set there.
 */
const HERO: Run[][] = [
  // As kerned in Figma (2099:1531), its lines as set there: -8% throughout, some letters at their own (Figma's export gives those in px at 16, so -0.48 is -3%: measured, it sets the lines 1154, 1177 and 1255 wide, as Figma's own render).
  [
    ["T", -3, true], ["h", -7, true], ["e wo", -8, true], ["r", -6, true], ["ld ", -8, true], ["o", -7, true], ["f ", -8, true],
    ["m", -7, true], ["e", -6, true], ["d", -9, true], ["i", -7, true], ["c", -6, true], ["al\n", -8, true],
    ["r", -6, true], ["ese", -7, true], ["a", -8, true], ["r", -6, true], ["c", -8, true], ["h", -8, true], [" ", -8], ["i", -7], ["s ", -8],
    ["ad", -7], ["va", -8], ["n", -7], ["c", -8], ["i", -9], ["n", -7], ["g\n", -8],
    ["f", -6], ["a", -8], ["s", -6], ["t", -7], ["er ", -8], ["t", -8], ["h", -8], ["a", -9], ["n e", -8], ["ve", -8], ["r ", -8], ["b", -6], ["e", -7], ["f", -6], ["o", -8], ["r", -6], ["e.", -8],
  ],
  [
    ["H", T8, true], ["e", T6, true], ["a", T8, true], ["l", T5, true], ["t", T7, true], ["h", T9, true], ["ier ", T7, true],
    ["p", T7], ["u", T5], ["t", T6], ["s t", T7], ["h", T6], ["e wo", T7], ["r", T6], ["ld\n", T7],
    ["o", T6], ["f ", T7], ["f", T6], ["r", T5], ["o", T7], ["n", T6], ["tier m", T7], ["e", T5], ["d", T9], ["ic", T7], ["i", T9], ["ne to\n", T7],
    ["wo", T7], ["r", T6], ["k on ", T7], ["y", T8], ["o", T7], ["u", T9], ["r ", T7], ["c", T4], ["a", T7], ["s", T6], ["e.", T7],
  ],
];

/** Alice's headline, as kerned in Figma, its second half in the dim brown (2110:10443). */
const ALICE_HEAD: Run[] = [
  ["H", -8, true], ["e", -6, true], ["a", -8, true], ["l", -6, true], ["t", -7, true], ["h", -8, true], ["ie", -7, true], ["r\n", -8, true],
  ["he", -7, true], ["l", -9, true], ["p", -6, true], ["e", -5, true], ["d ", -8, true], ["A", -5, true], ["l", -8, true], ["i", -7, true], ["c", -6, true], ["e\n", -8, true],
  ["q", -8, "dim"], ["u", -7, "dim"], ["al", -8, "dim"], ["i", -6, "dim"], ["f", -1, "dim"], ["y ", -7, "dim"], ["f", -6, "dim"], ["or\n", -7, "dim"],
  ["a c", -7, "dim"], ["lin", -8, "dim"], ["i", -7, "dim"], ["c", -5, "dim"], ["al t", -7, "dim"], ["r", -5, "dim"], ["ial.", -7, "dim"],
];

/** Her story, its own screen after hers, laid out as in Figma (2110:10549). */
const ALICE_STORY = [
  "Alice was only a few days from her first chemotherapy infusion.",
  "Then she used Healthier, which surfaced a new trial with an urgent message to explore the option.",
  "Had Healthier not notified her, the coming chemotherapy infusion would have disqualified her.",
  "Alice was screened and accepted.",
];

/** Alice's case, a screen each, snapping one at a time: her headline and photo (Figma 2110:10327, 2110:10443), then her story (2110:10549). */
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

function AliceCase() {
  // Her headline held through two screens' scroll, lit a part at a time: Healthier helped Alice, then qualify for a clinical trial. (Caliper).
  const ref = useHeldStep(2);
  // Her story held through four, a part coming in with each: the newest, at the foot, in white, those before it fainter (Caliper).
  const storyRef = useHeldStep(ALICE_STORY.length);
  return (
    <>
      <section ref={ref} className={`${s.alice} ${s.aliceHeld}`} aria-label="A case study" data-under="blue" data-step="0">
        <i className={s.aliceStop} style={{ top: 0 }} aria-hidden="true" />
        <i className={s.aliceStop} style={{ top: "100svh" }} aria-hidden="true" />
        <div className={s.aliceStage}>
          <h2 className={s.aliceHead}>
            <Kerned runs={ALICE_HEAD} />
          </h2>
          <div className={s.alicePhoto}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/case-story/how/alice.jpg" alt="Alice" />
          </div>
        </div>
      </section>
      <section ref={storyRef} className={`${s.alice} ${s.aliceHeld} ${s.aliceStory}`} style={{ height: `${ALICE_STORY.length * 100}svh` }} aria-label="Alice's story" data-under="blue" data-step="0">
        {ALICE_STORY.map((_, k) => (
          <i key={k} className={s.aliceStop} style={{ top: `${k * 100}svh` }} aria-hidden="true" />
        ))}
        <div className={s.aliceStage}>
          <div className={s.aliceParts}>
            {ALICE_STORY.map((text, k) => (
              <p key={k} data-part={k}>
                {text}
              </p>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

/** "How it works:", in grey, its letter spacing as set in Figma (2084:8300): px at 133, given here in percent of the size. */
const LABEL: Run[] = [["How ", -8], ["i", -6], ["t w", -8], ["o", -7], ["rks", -6], [":", -6]];

/** Over the second and third steps' headlines too, as in Figma (2110:10282, 2110:10320): the same, without the colon. */
const LABEL_ON: Run[] = LABEL.slice(0, -1);

/**
 * Each step's headline under the label. The first as kerned in Figma; the other two at the headline's own -7%.
 * "\n" is a line break as set there.
 */
const TITLES: Run[][] = [
  [["T", -12], ["e", -7], ["l", -9], ["l ", -7], ["u", -7], ["s ", -7], ["a", -8], ["b", -5], ["o", -7], ["u", -6], ["t\ny", -7], ["o", -7], ["u", -9], ["r ", -7], ["c", -5], ["as", -7], ["e", -8], [".", -7]],
  // As kerned in Figma (2110:10282), its lines as set there; "receive" spelled right, its letters spaced as they stood.
  [
    ["Y", -12], ["o", -7], ["u", -11], ["’", -8], ["l", -10], ["l ", -7], ["r", -6], ["e", -5], ["c", -7], ["e", -8], ["i", -7], ["v", -7], ["e", -8], ["\n", -7],
    ["a", -9], ["n ", -7], ["i", -10], ["n", -9], ["-", -7], ["de", -8], ["p", -6], ["t", -8], ["h\n", -7],
    ["r", -6], ["e", -8], ["p", -6], ["o", -8], ["r", -3], ["t ", -7], ["i", -10], ["n ", -7], ["2", -6], ["4", -7], ["h", -9], ["r", -5], ["s.", -7],
  ],
  // As kerned in Figma (2110:10320).
  [
    ["G", -7], ["et", -6], [" ", -7], ["a", -9], ["ns", -7], ["we", -8], ["r", -6], ["s\n", -7],
    ["a", -9], ["nd ", -7], ["u", -9], ["p", -6], ["dates\n", -7],
    ["a", -9], ["lon", -8], ["g ", -7], ["t", -8], ["he w", -7], ["a", -9], ["y", -14], [".", -7],
  ],
];

/** The two cards under each headline: their heading and what's said under it. Icons as drawn for the first step, kept for all three. */
const CARDS: [string, string][][] = [
  [
    ["Link your EHR.", "You can sign in through portals like MyChart, or upload files and photos."],
    ["Understand your case.", "We’ll deliver you a plain language summary of your care timeline, with any relevant callouts."],
  ],
  [
    // Checked for safety first, then the options (Caliper).
    ["Checked for safety.", "Every report is vetted and checked against your records before it reaches you."],
    ["See new options.", "Your whole record is researched against the latest studies, treatments, trials, and guidance."],
  ],
  [
    ["Clear guidance.", "We’ll give you plain language questions to ask your clinician, and help you understand your case."],
    ["Up-to-date research.", "Every week, Healthier updates you with new relevant research, trials, and clinical guidance."],
  ],
];

/** Each card's icon as exported from Figma (at its own size), and the space under its heading, as set there: 126 in the first, 124 in the second. */
const CARD_AT = [
  { icon: "/case-story/how/user-follow.svg", width: 31.6145, gap: 126 },
  { icon: "/case-story/how/document-multiple.svg", width: 32, gap: 124 },
];

/**
 * How it works, a screen per step on the left, snapping, each its headline and two cards; the phone held in the blue on the right, its chat moving on with the step.
 * As in Figma (2084:8208), but for the headline, which sits under the menu rather than at the top.
 */
export default function HowItWorks() {
  const rootRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    html.style.scrollSnapType = "y mandatory";
    // Once the head's faces are in, each pair of letters kerned as the font sets it, on top of the spacing from Figma.
    Promise.allSettled(['900 133px "HIE Head"', '700 28px "Circular XX"'].map((font) => document.fonts.load(font, "How:’"))).then(() => kern(rootRef.current!));
    return () => {
      html.style.removeProperty("scroll-snap-type");
    };
  }, []);

  // The menu: white over the blue, as on the case story (Caliper). What's under its line says which: the statements and the steps are light, the globes and the case study blue,
  // the report light at its pale top and blue once its gradient has deepened. Its right end, white over the blue half behind the phone, only beside the steps.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const root = rootRef.current!;
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const edge = nav.querySelector("nav")!.getBoundingClientRect().bottom;
      const under = [...root.querySelectorAll<HTMLElement>("[data-under]")].find((el) => {
        const r = el.getBoundingClientRect();
        return r.top <= edge && r.bottom > edge;
      });
      let tone = under?.dataset.under ?? "light";
      if (tone === "gradient") {
        const r = under!.getBoundingClientRect();
        tone = (edge - r.top) / r.height > 0.5 ? "blue" : "light";
      }
      if (nav.dataset.tone !== tone) nav.dataset.tone = tone;
      const end = under?.dataset.end ?? "";
      if (nav.dataset.end !== end) nav.dataset.end = end;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  // The two statements type in as each lands, at the case story's pace, a moment after it's mostly in view; scrolled right away, each types again next time (Caliper).
  useEffect(() => {
    const parts = [...rootRef.current!.querySelectorAll<HTMLElement>("[data-statement]")].map((section) => {
      const el = section.querySelector<HTMLElement>("[data-type]")!;
      typeTo(el, 0);
      const seconds = Math.min(1.3, Math.max(0.35, el.querySelectorAll("[data-ch]").length * 0.028));
      return { section, el, seconds, started: -1 };
    });
    let frame = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const h = innerHeight;
      for (const part of parts) {
        const r = part.section.getBoundingClientRect();
        const shown = Math.min(r.bottom, h) - Math.max(r.top, 0);
        if (part.started < 0 && shown > h * 0.8) part.started = now;
        if (part.started >= 0 && shown <= 0) {
          part.started = -1;
          typeTo(part.el, 0);
        }
        if (part.started >= 0) typeTo(part.el, ((now - part.started) / 1000 - 0.15) / part.seconds);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div ref={rootRef} className={`${cs.csStory} ${s.how}`}>
      {/* The menu now, as in Figma (2110:9979): a hamburger, then the mark, in a pale square top right, 32 from the top and the right, held there over every section.
          Drawn as exported; the hamburger a button (it opens nothing yet), the mark the way home. */}
      <div className={s.navMark}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/case-story/how/nav.svg" alt="" width={97.3822} height={50} />
        <button type="button" aria-label="Menu" className={s.navMenu} />
        <Link href="/" aria-label="Healthier home" className={s.navHome} />
      </div>
      {/* The menu, gone for now (Caliper): everything that sat under it up in the corner, 32 from the top as from the left.
      <header ref={navRef} className={cs.csNav} data-tone="light" data-links="true" data-end="">
        <div className={cs.csNavBlur} aria-hidden="true"><i /><i /><i /><i /></div>
        <Link href="/" aria-label="Healthier home" className={cs.csMark} />
        <nav aria-label="Main">
          <a href="/landing">How it works</a>
          <a href="/landing">What you get</a>
          <a href="/landing">FAQ</a>
        </nav>
        <div className={cs.csNavEnd}>
          <a href="/landing">Log in</a>
          <a href="/landing#case" className={cs.csStart}>Get started</a>
        </div>
      </header>
      */}

      {/* Above how it works, as on the case story: its two statements, a screen each, simply there; then the band of globes, a still for now (placeholders). */}
      {HERO.map((runs, i) => (
        <section key={i} className={s.statement} data-statement="" data-under="light">
          <h2 className={s.hero} data-type="">
            <Kerned runs={runs} />
          </h2>
        </section>
      ))}
      <section className={s.orbs} aria-label="Healthier researches your case" data-under="light">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/case-story/how/orbs.jpg" alt="" />
        {/* Top left, as in Figma (2110:10055): who it's built with, the line over the three logos (ours, the real ones, as on the case story). */}
        <div className={s.partners}>
          <p>Built in collaboration with top institutions:</p>
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/case-story/how/openai-tight.png" alt="OpenAI" className={s.openai} />
            <span className={s.stanford} role="img" aria-label="Stanford Medicine">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/case-story/stanford-a.svg" alt="" style={{ left: "28.72%", top: "68.19%", width: "71.28%", height: "29.49%" }} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/case-story/stanford-b.svg" alt="" style={{ left: "28.65%", top: "0", width: "71.35%", height: "54.4%" }} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/case-story/stanford-c.svg" alt="" style={{ left: "0", top: "4.59%", width: "22.42%", height: "95.41%" }} />
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/case-story/mayo.png" alt="Mayo Clinic Platform" className={s.mayo} />
          </div>
          {/* The logos all white, as drawn: each pixel white, its brightness its strength. */}
          <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
            <filter id="how-white" colorInterpolationFilters="sRGB">
              <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.2126 0.7152 0.0722 0 0" result="lit" />
              <feComposite in="lit" in2="SourceAlpha" operator="in" />
            </filter>
          </svg>
        </div>
      </section>

      <main className={s.grid} aria-label="How it works" data-under="light" data-end="blue">
        <div className={s.steps}>
          {TITLES.map((title, i) => (
            <section key={i} className={s.step} data-how-step="">
              {/* "How it works" over every step's headline, as in Figma: with its colon on the first. */}
              <h2 className={s.head}>
                <span className={s.label}>
                  <Kerned runs={i === 0 ? LABEL : LABEL_ON} />
                </span>
                <br />
                <Kerned runs={title} />
              </h2>
              <div className={s.cards}>
                {CARDS[i].map(([heading, body], c) => (
                  <article key={c} className={s.card} style={{ "--gap": CARD_AT[c].gap } as CSSProperties}>
                    <div className={s.cardTop}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={CARD_AT[c].icon} alt="" width={CARD_AT[c].width} height={32} className={s.icon} style={{ "--w": CARD_AT[c].width } as CSSProperties} />
                      <h3>{heading}</h3>
                    </div>
                    <p>{body}</p>
                    {/* Its part of the phone's chapter, filling as it plays: a stroke along its foot, edge to edge (Caliper). */}
                    <i className={s.progress} aria-hidden="true">
                      <i data-progress={`${i}-${c}`} />
                    </i>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className={s.panelCol}>
          <div className={s.panel}>
            <div className={s.phone}>
              <PhoneScreens />
            </div>
            {/* The steps' selector, small, under the phone (Caliper). */}
            <div className={s.tabs}>
              <PhoneTabs />
            </div>
          </div>
        </div>
      </main>


      {/* Alice's case, as in Figma (2110:10327, then 10364, 10376, 10389): a screen held while it's scrolled through, her photo on the right. */}
      <AliceCase />
    </div>
  );
}
