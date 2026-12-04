"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { createDialRoot } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import GlobeHero from "./globe-hero";
import { Kerned, kern, typeTo, type Run } from "./kerning";
import styles from "./case-story.module.css";

/** The three things said first, one screen each: the words in blue are the ones that matter. */
const STATEMENTS: { width: number; runs: Run[] }[] = [
  {
    width: 1053,
    runs: [["Ev", -4], ["e", -3], ["r", -1], ["y ", -3], ["d", -5], ["a", -4], ["y", -9], [", ", -3], ["1", -7, true], [",", -8, true], ["856", -6, true], [" new m", -3], ["e", -1], ["d", -5], ["ic", -3], ["a", -5], ["l r", -3], ["e", -2], ["se", -3], ["a", -4], ["r", -3], ["c", -4], ["h p", -3], ["a", -5], ["p", -2], ["e", -3], ["r", -2], ["s ", -3], ["a", -4], ["re p", -3], ["ubl", -4], ["i", -3], ["s", -4], ["h", -3], ["e", -2], ["d", -6], [".", -3]],
  },
  {
    width: 998,
    runs: [["N", -5], ["e", -3], ["w ", -4], ["t", -3], ["r", -2], ["i", -4], ["a", -5], ["ls & t", -4], ["reat", -3], ["me", -4], ["n", -3], ["t", -5], ["s a", -4], ["r", -3], ["e ", -4], ["st", -3], ["ar", -4], ["t", -2], ["ing ", -4], ["eve", -3, true], ["r", -1, true], ["y w", -4, true], ["e", -1, true], ["ek.", -4, true]],
  },
  {
    width: 968.41,
    runs: [["H", -5], ["e", -3], ["a", -5], ["l", -4], ["t", -7], ["hier p", -4], ["u", -3], ["ts ", -4], ["t", -7, true], ["he ", -4, true], ["mos", -3, true], ["t ", -4, true], ["a", -3, true], ["dvan", -4, true], ["c", -3, true], ["e", -2, true], ["d ", -4, true], ["r", -3, true], ["e", -1, true], ["se", -2, true], ["arch", -4, true], [" in ", -4], ["t", -8], ["he world ", -4], ["t", -3], ["o work on your ", -4], ["c", -2], ["a", -3], ["s", -2], ["e", -3], [".", -4]],
  },
];

const HOW_LABEL: Run[] = [["H", -5], ["ow it work", -4], ["s", -5], [":", -4]];

/** How it works, in three steps, beside the one phone. */
const STEPS: { title: Run[]; cards: [string, string, string][] }[] = [
  {
    title: [["t", -2], ["e", -3], ["l", -6], ["l us ", -3], ["a", -5], ["b", -1], ["out\n", -3], ["y", -4], ["o", -3], ["u", -4], ["r ", -3], ["c", -2], ["a", -3], ["se", -2], [".", -3]],
    cards: [
      ["user-follow", "Link your EHR.", "You can sign in through portals like MyChart, or upload files and photos."],
      ["documents", "Understand your case.", "We’ll deliver you a plain language summary of your care timeline, with any relevant callouts."],
    ],
  },
  {
    title: [["Y", -7], ["o", -3], ["u’", -4], ["l", -6], ["l ", -3], ["g", -4], ["et ", -3], ["a", -4], ["n\n", -3], ["i", -4], ["n", -5], ["-", -3], ["de", -4], ["p", -3], ["t", -7], ["h ", -3], ["r", -2], ["e", -4], ["p", -2], ["o", -4], ["rt\nw", -3], ["i", -2], ["t", -7], ["hi", -4], ["n ", -3], ["2", 0], ["4 ho", -3], ["u", -4], ["r", -2], ["s", -4], [".", -3]],
    cards: [
      ["user-follow", "See new options.", "Your whole record is researched against the latest studies, treatments, trials, and guidance."],
      ["documents", "Checked for safety.", "Every report is vetted and checked against your records before it reaches you."],
    ],
  },
  {
    title: [["w", -4], ["e", -3], ["’", -4], ["l", -6], ["l pr", -3], ["o", -4], ["v", -2], ["i", -3], ["d", -4], ["e\n", -3], ["a", -4], ["n", -3], ["sw", -4], ["e", -3], ["r", -2], ["s & ", -3], ["u", -5], ["p", -1], ["d", -4], ["a", -2], ["t", -3], ["e", -2], ["s\nalong the way.", -3]],
    cards: [
      ["user-follow", "Clear guidance.", "We’ll give you plain language questions to ask your clinician, and help you understand your case."],
      ["documents", "Up-to-date research.", "Every week, Healthier updates you with new relevant research, trials, and clinical guidance."],
    ],
  },
];

/** The story, top to bottom, scrolling as one page and snapping to each part: two statements a screen each, the third over the blue band of globes, then how it works in three screens. The menu stays at the top throughout; the way in docks bottom right once the blue band is in. Each part types its words in as it lands. */
export default function CaseStory() {
  const navRef = useRef<HTMLElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const lockRef = useRef<HTMLHeadingElement>(null);
  const firstRef = useRef<HTMLHeadingElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const howRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dialRoot = createDialRoot({ versions: "menu", theme: "light", defaultOpen: false });
    const nav = navRef.current!;
    const root = rootRef.current!;
    // Snapping, for the whole page while this is open.
    const html = document.documentElement;
    html.style.scrollSnapType = "y mandatory";
    const lock = lockRef.current!;
    const first = firstRef.current!;
    const stack = stackRef.current!;
    const how = howRef.current!;
    /** Where the held statements settle, set when the window or the type changes, never as it scrolls. */
    const settle = () => {
      const unit = Math.min(innerWidth / 1512, innerHeight / 982);
      // The first, just above the second, as the next line of one paragraph would be: a line's height from its last baseline to the second's capitals.
      const size = 77.344 * unit;
      const g = document.createElement("canvas").getContext("2d")!;
      g.font = `800 ${size}px Roobert`;
      const cap = g.measureText("H").actualBoundingBoxAscent;
      first.style.setProperty("--push", `${(first.offsetHeight + (72.394 * unit - cap)).toFixed(1)}px`);
    };
    settle();
    const sizes = new ResizeObserver(settle);
    sizes.observe(lock);
    sizes.observe(first);
    addEventListener("resize", settle);
    // Once Roobert is in, each pair of letters kerned as the font sets it, on top of the spacing from Figma.
    Promise.allSettled(["800 77px Roobert", "600 32px Roobert", "500 18px Roobert"].map((font) => document.fonts.load(font))).then(() => kern(root));

    /**
     * Each part: what types in, in order, each from a moment after it lands, at a typist's pace.
     * Headlines type again each time their part lands. The "How it works:" label types once, the first time, and is simply there after. The cards come in once, the first time, and stay.
     */
    type Entry = { el: HTMLElement; begin: number; seconds: number; keep: boolean; label: boolean; done: boolean };
    const parts = [...root.querySelectorAll<HTMLElement>("[data-part]")].map((part) => {
      const typed = [...part.querySelectorAll<HTMLElement>("[data-type]")];
      const cards = [...part.querySelectorAll<HTMLElement>("[data-card]")];
      let at = 0.15;
      const plan: Entry[] = typed.map((el) => {
        const letters = el.querySelectorAll("[data-ch]").length;
        // Big type a touch slower per letter than small.
        const seconds = Math.min(1.3, Math.max(0.35, letters * 0.028));
        const begin = at;
        at = begin + seconds * 0.7;
        const label = "label" in el.dataset;
        // In how it works, all of it types once, the first time, and is simply there after.
        return { el, begin, seconds, keep: !!el.closest("[data-card], [aria-label='How it works']"), label, done: false };
      });
      for (const { el } of plan) typeTo(el, 0);
      for (const card of cards) card.dataset.shown = "false";
      // The cards come in as the title is most of the way typed.
      const cardsAt = plan.length ? plan.at(-1)!.begin + plan.at(-1)!.seconds * 0.6 : 0;
      return { part, plan, cards, cardsAt, gated: part.dataset.gate === "pushed", started: -1, skip: 0 };
    });
    const labels = parts.flatMap((p) => p.plan.filter((e) => e.label));
    const pill = root.querySelector<HTMLElement>("[data-pill]");
    const band = pill?.closest<HTMLElement>("[data-tone]");

    /** When the first statement was pushed up, or -1 while it is in the middle. */
    let pushedAt = -1;
    const PUSH = 600;
    const swaps = [...how.querySelectorAll<HTMLElement>("[data-at]")];
    let step = -1;
    // The big titles there: the one going fades out, the one coming types in, in the same place.
    const titles = [...how.querySelectorAll<HTMLElement>("[data-title]")];
    for (const el of titles) typeTo(el, 0);
    const howPart = parts.find((p) => p.part.contains(titles[0]))!;
    /** When the title that is in starts typing, or -1 until the screen has landed. */
    let titleAt = -1;

    let frame = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const h = innerHeight;
      // The first two statements: once the page is a third of the way to the second snap, the first is pushed up and greyed, together.
      const pushed = -stack.getBoundingClientRect().top > h * 0.3;
      if (pushed !== pushedAt >= 0) {
        pushedAt = pushed ? now : -1;
        first.toggleAttribute("data-pushed", pushed);
      }
      // How it works: which step is in, by the nearest snap.
      const at = Math.max(0, Math.min(STEPS.length - 1, Math.round(-how.getBoundingClientRect().top / h)));
      if (at !== step) {
        step = at;
        for (const el of swaps) el.toggleAttribute("data-on", Number(el.dataset.at) === at);
        typeTo(titles[at], 0);
        // Once the one going has faded.
        if (titleAt >= 0) titleAt = now + 250;
      }
      for (const part of parts) {
        const r = part.part.getBoundingClientRect();
        // Landed: most of it in view. Gone: none of it, so its headline types again next time.
        // The second statement lands only once the first has been pushed into place, and is gone as soon as the first comes back.
        const shown = part.gated ? (pushedAt >= 0 ? (now - pushedAt > PUSH ? h : 0.5) : 0) : Math.min(r.bottom, h) - Math.max(r.top, 0);
        if (part.started < 0 && shown > Math.min(part.gated ? h : r.height, h) * 0.8) {
          part.started = now;
          // With the label already typed, the title starts straight away.
          const label = part.plan.find((e) => e.label);
          const after = label && part.plan[part.plan.indexOf(label) + 1];
          part.skip = label?.done && after ? after.begin - label.begin : 0;
        }
        if (part === howPart && part.started >= 0 && titleAt < 0) {
          // On landing, the title follows the label; straight away if the label is already there.
          const label = part.plan.find((e) => e.label)!;
          titleAt = now + (label.done ? 150 : (label.begin + label.seconds * 0.7) * 1000);
        }
        if (part.started >= 0 && shown <= 0) {
          part.started = -1;
          if (part === howPart) {
            titleAt = -1;
            for (const el of titles) typeTo(el, 0);
          }
          for (const e of part.plan) if (!e.keep || !e.done) typeTo(e.el, 0);
        }
        if (part.started < 0) continue;
        const t = (now - part.started) / 1000 + part.skip;
        for (const e of part.plan) {
          if (e.keep && e.done) continue;
          const k = (t - e.begin) / e.seconds;
          typeTo(e.el, k);
          if (k >= 1 && e.keep) {
            e.done = true;
            // The label, once typed, is there on every screen after.
            if (e.label)
              for (const other of labels) {
                other.done = true;
                typeTo(other.el, 1);
              }
          }
        }
        if (part === howPart) {
          if (titleAt >= 0 && now >= titleAt) {
            const title = titles[step];
            const seconds = Math.min(1.3, Math.max(0.35, title.querySelectorAll("[data-ch]").length * 0.028));
            const k = (now - titleAt) / 1000 / seconds;
            typeTo(title, k);
            // The cards come in once, the first time, as the title is most of the way typed.
            if (k >= 0.6) for (const card of part.cards) card.dataset.shown = "true";
          }
        } else if (t >= part.cardsAt) for (const card of part.cards) card.dataset.shown = "true";
      }

      // The way in: in the blue band as it comes up; once the band has landed, docked bottom right for the rest of the page.
      if (pill && band) pill.toggleAttribute("data-docked", band.getBoundingClientRect().bottom <= h + 1);

      // The menu: light or dark for whatever is under it, and its links in from the third statement on.
      const edge = nav.querySelector("nav")!.getBoundingClientRect().bottom;
      const under = [...root.querySelectorAll<HTMLElement>("[data-tone]")].filter((el) => {
        const r = el.getBoundingClientRect();
        return r.top <= edge && r.bottom > edge;
      }).at(-1);
      nav.dataset.tone = under?.dataset.tone ?? "light";
      nav.dataset.links = String(scrollY > h * 1.5);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      html.style.removeProperty("scroll-snap-type");
      sizes.disconnect();
      removeEventListener("resize", settle);
      dialRoot.destroy();
    };
  }, []);

  return (
    <div ref={rootRef} className={styles.csStory}>
      <header ref={navRef} className={styles.csNav} data-story-nav="" data-tone="light" data-links="false">
        <Link href="/" aria-label="Healthier home" className={styles.csMark} />
        <nav aria-label="Main">
          <a href="/landing">How it works</a>
          <a href="/landing">What you get</a>
          <a href="/landing">FAQ</a>
        </nav>
      </header>

      {/* The first two statements share one held screen, two snaps long: on the second snap the first is pushed up and greyed in one move, then the second types in where the first was. Nothing scrolls past. */}
      <div ref={stackRef} className={styles.csTrack} style={{ height: "200svh" }}>
        <div className={styles.csPin} data-tone="light">
          <div className={styles.csLayer} data-part="">
            <h2 ref={firstRef} className={styles.csStatement} data-type="" style={{ width: `calc(${STATEMENTS[0].width} * var(--u))` }}>
              <Kerned runs={STATEMENTS[0].runs} />
            </h2>
          </div>
          <div className={styles.csLayer} data-part="" data-gate="pushed">
            <h2 className={styles.csStatement} data-type="" style={{ width: `calc(${STATEMENTS[1].width} * var(--u))` }}>
              <Kerned runs={STATEMENTS[1].runs} />
            </h2>
          </div>
        </div>
        {[0, 1].map((i) => <div key={i} className={styles.csStop} style={{ top: `${i * 100}svh` }} />)}
      </div>

      {/* The third statement, first centred like the others; then, as the blue band comes up under it, it settles just above the band and the two share the screen. */}
      <div className={styles.csJoined}>
        <section className={styles.csAbove} data-part="" data-tone="light">
          <h2 ref={lockRef} className={styles.csStatement} data-type="" style={{ width: `calc(${STATEMENTS[2].width} * var(--u))` }}>
            <Kerned runs={STATEMENTS[2].runs} />
          </h2>
        </section>
        <GlobeHero />
      </div>

      {/* How it works: one held screen, three snaps long. The lockup stays put; the title and the cards' words fade from one step to the next. */}
      <div ref={howRef} className={styles.csTrack} style={{ height: `${STEPS.length * 100}svh` }}>
        <section className={`${styles.csPin} ${styles.csHow}`} data-part="" data-tone="blue" aria-label="How it works">
          <p className={styles.csHowLabel} data-type="" data-label=""><Kerned runs={HOW_LABEL} /></p>
          <div className={`${styles.csHowTitles} ${styles.csSwap}`}>
            {STEPS.map(({ title }, i) => (
              <h2 key={i} className={styles.csHowTitle} data-title="" data-at={i}><Kerned runs={title} /></h2>
            ))}
          </div>
          <div className={styles.csCards}>
            {[0, 1].map((c) => (
              <article key={c} className={styles.csCard} data-card="">
                <i className={styles.csIcon} style={{ maskImage: `url(/case-story/${STEPS[0].cards[c][0]}.svg)`, WebkitMaskImage: `url(/case-story/${STEPS[0].cards[c][0]}.svg)` }} aria-hidden="true" />
                <div className={styles.csSwap}>
                  {STEPS.map(({ cards }, i) => <h3 key={i} data-at={i}>{cards[c][1]}</h3>)}
                </div>
                <div className={`${styles.csSwap} ${styles.csBody}`}>
                  {STEPS.map(({ cards }, i) => <p key={i} data-at={i}>{cards[c][2]}</p>)}
                </div>
              </article>
            ))}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.csPhone} src="/case-story/phone.png" alt="The Healthier app: Janet's final infusion is in a week, with her latest scan results and care plan." />
        </section>
        {STEPS.map((_, i) => <div key={i} className={styles.csStop} style={{ top: `${i * 100}svh` }} />)}
      </div>
    </div>
  );
}
