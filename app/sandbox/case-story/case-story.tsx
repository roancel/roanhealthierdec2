"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import Link from "next/link";
import { createDialRoot } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import GlobeHero from "./globe-hero";
import PhoneScreens, { PhoneTabs } from "./phone-screens";
import { Kerned, kern, typeTo, type Run } from "./kerning";
import styles from "./case-story.module.css";

/** The two things said first, one screen each, three lines each in a balanced rag (short, long, middling): the words that matter in black, the rest in blue. -4% throughout for now, to be kerned more closely. */
export const STATEMENTS: { width: number; runs: Run[] }[] = [
  {
    width: 1404,
    runs: [["The world of medical\nresearch is", -4], [" advancing faster\nnow than ever before.", -4, true]],
  },
  {
    width: 1404,
    runs: [["Healthier puts ", -4], ["the most\nadvanced research in the world\n", -4, true], ["to work on your case.", -4]],
  },
];

/** "How it works:", kerned as in Figma (2077:478): letter spacing in percent of the type size. */
const HOW_LABEL: Run[] = [["H", -5], ["o", -4], ["w ", -7], ["i", -4], ["t ", -7], ["wo", -4], ["r", -3], ["k", -2], ["s", -3], [":", -4]];

/** The two points' icons, and how wide each is, as drawn. */
const POINT_AT = [
  { icon: "user-follow", height: 26.317, width: 407.614, bodyWidth: 360 },
  { icon: "documents", height: 26, width: 465, bodyWidth: 417 },
];
/** Letter spacing given in px at 98, as a percent of the type size. */
const at98 = (px: number) => (px / 98) * 100;

/** How it works, in three steps, each a screen of its own beside the one phone. The first as set in Figma; the other two in its type, their own words. */
const STEPS: { title: Run[][]; points: [string | Run[], string][] }[] = [
  {
    title: [
      [["T", -7], ["e", -3], ["l", -4], ["l ", -3], ["u", -5], ["s ", -3], ["a", -4], ["b", -3], ["o", -4], ["ut", -3]],
      [["you", -4], ["r c", -3], ["a", -5], ["se", -4], [".", -3]],
    ],
    points: [
      [[["Link your ", -3], ["E", (-1.12 / 26) * 100], ["H", (-1.44 / 26) * 100], ["R.", -3]], "You can sign in through portals like MyChart, or upload files and photos."],
      ["Understand your case.", "We’ll deliver you a plain language summary of your care timeline, with any relevant callouts."],
    ],
  },
  {
    title: [
      // As set in Figma (2077:602), its spacing given there in px at 98.
      [["Y", at98(-0.8)], ["o", at98(-0.64)], ["u’", at98(-0.8)], ["l", at98(-0.64)], ["l", at98(0.64)], [" ", at98(-0.64)], ["ge", at98(-0.8)], ["t ", at98(-0.64)], ["a", at98(-0.8)], ["n", -7]],
      [["in depth repo", -4], ["r", at98(-0.48)], ["t", -4]],
      [["within 24 hours", -4]],
    ],
    points: [
      ["See new options.", "Your whole record is researched against the latest studies, treatments, trials, and guidance."],
      ["Checked for safety.", "Every report is vetted and checked against your records before it reaches you."],
    ],
  },
  {
    title: [
      [["We’ll guide you", -4]],
      [["at any point", -4]],
      [["in your case.", -4]],
    ],
    points: [
      ["Clear guidance.", "We’ll give you plain language questions to ask your clinician, and help you understand your case."],
      ["Up-to-date research.", "Every week, Healthier updates you with new relevant research, trials, and clinical guidance."],
    ],
  },
];

/** The story, top to bottom, scrolling as one page and snapping to each part: two statements stacking on one held screen, the second then over the blue band of globes, which takes the screen and spins; then how it works on another held screen. The menu stays at the top throughout; the way in docks bottom right once the blue band is in. Each part types its words in as it lands. */
export default function CaseStory() {
  const navRef = useRef<HTMLElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const lockRef = useRef<HTMLHeadingElement>(null);
  const firstRef = useRef<HTMLHeadingElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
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
    const pin = pinRef.current!;
    const how = howRef.current!;
    /** Where the held statements settle, set when the window or the type changes, never as it scrolls. */
    /** How far each of the first two goes up to make room for the next, set on resize. */
    let pushes = [0];
    /** Which statement is in: 0, 1 or 2; and when each came in, or -1. */
    let stage = -1;
    const stageAt = [0, -1];
    const settle = () => {
      const unit = Math.min(innerWidth / 1512, innerHeight / 982);
      // The first, just above the second, as the next line of one paragraph would be: a line's height from its last baseline to the second's capitals.
      const size = 77.344 * unit;
      const g = document.createElement("canvas").getContext("2d")!;
      g.font = `800 ${size}px "Circular XX"`;
      const cap = g.measureText("H").actualBoundingBoxAscent;
      // Between statements, nearly two lines: from one's last baseline to the next's first, 1.9 times the line height.
      const gap = 1.9 * 72.394 * unit - cap;
      pushes = [first.offsetHeight + gap];
      stage = -1;
    };
    settle();
    const sizes = new ResizeObserver(settle);
    sizes.observe(lock);
    sizes.observe(first);
    addEventListener("resize", settle);
    // Once Circular XX is in, each pair of letters kerned as the font sets it, on top of the spacing from Figma.
    Promise.allSettled(['900 121px "Circular XX"', '700 26px "Circular XX"', '500 18px "Circular XX"'].map((font) => document.fonts.load(font))).then(() => kern(root));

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
      return { part, plan, cards, cardsAt, gate: Number(part.dataset.gate ?? 0), started: -1, skip: 0 };
    });
    const labels = parts.flatMap((p) => p.plan.filter((e) => e.label));
    const pill = root.querySelector<HTMLElement>("[data-pill]");
    const peek = root.querySelector<HTMLElement>("[data-peek]");

    const PUSH = 600;
    /** Seen, by how far back: the one in; the one just said, greyed above it; and the one before that, pushed on up and gone. Never more than two at once. */
    const GREY = [1, 0.2, 0];
    let lastY = scrollY;

    // Scrolling on while a headline types: it is simply all there, so rushing through never means waiting on it.
    // Only for what was already typing a moment before, so the scroll that brings a headline in (and its trailing momentum) doesn't skip it.
    let rushAt = -1;
    const rush = (e: Event) => {
      if (e instanceof WheelEvent && Math.abs(e.deltaY) < 10) return;
      if (e instanceof KeyboardEvent && !["ArrowDown", "ArrowUp", "PageDown", "PageUp", " ", "Home", "End"].includes(e.key)) return;
      rushAt = performance.now();
    };
    const RUSH = ["wheel", "touchmove", "keydown"] as const;
    for (const type of RUSH) addEventListener(type, rush, { passive: true });
    let frame = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const h = innerHeight;
      if (Math.abs(scrollY - lastY) > 0.5) lastY = scrollY;
      // The statements: once the page is a third of the way to the next snap, what was said is pushed up and greyed, together, and anything older pushed on up and faded out.
      const into = -stack.getBoundingClientRect().top;
      const next = into > h * 0.3 ? 1 : 0;
      if (next !== stage) {
        for (let k = 1; k <= 1; k++) if ((k <= next) !== (stageAt[k] >= 0)) stageAt[k] = k <= next ? now : -1;
        stage = next;
        [first].forEach((el, k) => {
          const back = Math.max(0, stage - k);
          const up = pushes.slice(k, k + back).reduce((a, b) => a + b, 0);
          el.style.transform = up ? `translateY(${-up.toFixed(1)}px)` : "";
          el.style.opacity = String(GREY[back]);
          el.toggleAttribute("data-pushed", back > 0);
        });
      }
      // Once the page leaves the second for the band, the first goes, quickly.
      pin.toggleAttribute("data-gone", into > h * 1.04);
      if (rushAt >= 0) {
        for (const part of parts) if (part.started >= 0 && rushAt - part.started > 400) part.skip += 1000;
        rushAt = -1;
      }
      for (const part of parts) {
        const r = part.part.getBoundingClientRect();
        // Landed: most of it in view. Gone: none of it, so its headline types again next time.
        // The second lands only once the first has been pushed into place, and is gone as soon as it comes back.
        const shown = part.gate ? (stageAt[part.gate] >= 0 ? (now - stageAt[part.gate] > PUSH ? h : 0.5) : 0) : Math.min(r.bottom, h) - Math.max(r.top, 0);
        if (part.started < 0 && shown > Math.min(part.gate ? h : r.height, h) * 0.8) {
          part.started = now;
          // With the label already typed, the title starts straight away.
          const label = part.plan.find((e) => e.label);
          const after = label && part.plan[part.plan.indexOf(label) + 1];
          part.skip = label?.done && after ? after.begin - label.begin : 0;
        }
        if (part.started >= 0 && shown <= 0) {
          part.started = -1;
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
        if (t >= part.cardsAt) for (const card of part.cards) card.dataset.shown = "true";
      }

      // The way in: in the blue band as it comes up; once the band has landed, docked bottom right for the rest of the page.
      // It steps aside while the globes spin, and is back for how it works.
      // Between the peek and how it works, the page scrolls freely, a few scrolls' worth, only drawn gently to either end; snapping firmly before it.
      // From the moment how it works comes into view it scrolls as an ordinary page, no snapping at all: only the phone stays put.
      if (peek) {
        const [below, top] = [peek.getBoundingClientRect().bottom, how.getBoundingClientRect().top];
        const snap = top < h - 2 ? "none" : below < h + 2 ? "y proximity" : "y mandatory";
        if (html.style.scrollSnapType !== snap) html.style.scrollSnapType = snap;
      }
      if (pill && peek) {
        const below = peek.getBoundingClientRect().bottom;
        pill.toggleAttribute("data-docked", below <= h + 1);
        pill.toggleAttribute("data-away", below < h - 24 && how.getBoundingClientRect().top > h * 0.5);
      }

      // The menu: light or dark for whatever is under it, and its links in from the second statement on.
      const edge = nav.querySelector("nav")!.getBoundingClientRect().bottom;
      // Only the page's own tones: the research drawn in the band (hidden from readers) marks its own colours with data-tone too.
      const under = [...root.querySelectorAll<HTMLElement>("[data-tone='light'], [data-tone='blue']")].filter((el) => {
        if (el === nav || el.closest("[aria-hidden='true']")) return false;
        const r = el.getBoundingClientRect();
        return r.top <= edge && r.bottom > edge;
      }).at(-1);
      nav.dataset.tone = under?.dataset.tone ?? "light";
      // Its right end (Log in, Get started) on its own: white over the blue half behind the phone.
      const howBox = howRef.current!.getBoundingClientRect();
      nav.dataset.end = howBox.top <= edge && howBox.bottom > edge ? "blue" : "";
      nav.dataset.links = String(into > h * 0.5);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      html.style.removeProperty("scroll-snap-type");
      sizes.disconnect();
      removeEventListener("resize", settle);
      for (const type of RUSH) removeEventListener(type, rush);
      dialRoot.destroy();
    };
  }, []);

  return (
    <div ref={rootRef} className={styles.csStory}>
      <header ref={navRef} className={styles.csNav} data-story-nav="" data-tone="light" data-links="false">
        {/* Over how it works, a blur under the menu's left side, strongest at the top and gone by its foot (Caliper). */}
        <div className={styles.csNavBlur} aria-hidden="true"><i /><i /><i /><i /></div>
        <Link href="/" aria-label="Healthier home" className={styles.csMark} />
        <nav aria-label="Main">
          <a href="/landing">How it works</a>
          <a href="/landing">What you get</a>
          <a href="/landing">FAQ</a>
        </nav>
        <div className={styles.csNavEnd}>
          <a href="/landing">Log in</a>
          <a href="/landing#case" className={styles.csStart}>Get started</a>
        </div>
      </header>

      {/* The two statements on one held screen, two snaps long. The snap pushes the first up and greys it, and the second types in where it was.
          The second is on its own layer, sticky, so the blue band coming up under it pushes it up; the first fades as that starts. */}
      <div ref={stackRef} className={styles.csTrack} data-tone="light" style={{ height: "200svh" }}>
        <div ref={pinRef} className={styles.csPin} data-tone="light">
          <div className={styles.csLayer} data-part="">
            <h2 ref={firstRef} className={styles.csStatement} data-type="" style={{ width: `calc(${STATEMENTS[0].width} * var(--u))` }}>
              <Kerned runs={STATEMENTS[0].runs} />
            </h2>
          </div>
        </div>
        <div className={styles.csThirdLayer} data-part="" data-gate="1">
          <h2 ref={lockRef} className={`${styles.csStatement} ${styles.csThird}`} data-type="" style={{ width: `calc(${STATEMENTS[1].width} * var(--u))` }}>
            <Kerned runs={STATEMENTS[1].runs} />
          </h2>
        </div>
        {[0, 1].map((i) => <div key={i} className={styles.csStop} style={{ top: `${i * 100}svh` }} />)}
      </div>

      <GlobeHero />

      {/* How it works: a screen per step on the left, scrolling as an ordinary page; the phone held on the right throughout. As drawn in Figma (2077:478).
          Its headlines are simply there, not typed in; the points come in as each screen lands. */}
      <div ref={howRef} className={styles.csHow} data-tone="light" role="region" aria-label="How it works">
        <div className={styles.csHowSteps}>
          {STEPS.map(({ title, points }, i) => (
            <section key={i} className={styles.csHowStep} data-part="" data-how-step="">
              {/* The headline and its two points, one lockup, centred on the step's screen (Caliper). */}
              <div className={styles.csHowGroup}>
              <h2 className={styles.csHowLockup}>
                {i === 0 && (
                  <span className={`${styles.csHowLine} ${styles.csHowLabel}`}>
                    <Kerned runs={HOW_LABEL} />
                  </span>
                )}
                {title.map((line, k) => (
                  <span key={k} className={styles.csHowLine}>
                    <Kerned runs={line} />
                  </span>
                ))}
              </h2>
              <div className={styles.csHowPoints}>
              {points.map(([heading, body], c) => {
                const at = POINT_AT[c];
                return (
                  <article key={c} className={styles.csHowPoint} data-card="" style={{ "--card": c, "--w": at.width, "--body": at.bodyWidth } as CSSProperties}>
                    <i className={styles.csHowIcon} style={{ "--icon": `url(/case-story/${at.icon}.svg)`, "--h": at.height } as CSSProperties} aria-hidden="true" />
                    <div className={styles.csHowText}>
                      <h3 style={{ "--n": 1 } as CSSProperties}>{typeof heading === "string" ? heading : <Kerned runs={heading} />}</h3>
                      <p style={{ "--n": 2 } as CSSProperties}>{body}</p>
                    </div>
                  </article>
                );
              })}
              </div>
              </div>
            </section>
          ))}
        </div>
        <div className={styles.csHowPhoneCol}>
          <div className={styles.csHowStage}>
            <div className={styles.csHowPhone}>
              <PhoneScreens />
            </div>
            <div className={styles.csHowTabs}>
              <PhoneTabs />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
