"use client";

import { useEffect, useRef, type CSSProperties } from "react";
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
    // "New trials and treatments start every week." The kerning of the words kept from the Figma set; "and" and "start" at the tracking round them.
    runs: [["N", -5], ["e", -3], ["w ", -4], ["t", -3], ["r", -2], ["i", -4], ["a", -5], ["ls and t", -4], ["reat", -3], ["me", -4], ["n", -3], ["t", -5], ["s ", -4], ["st", -3], ["ar", -4], ["t ", -2], ["eve", -3, true], ["r", -1, true], ["y w", -4, true], ["e", -1, true], ["ek.", -4, true]],
  },
  {
    // Wide enough to break after "world of", so "case." is never left alone.
    width: 1000,
    // "Healthier puts that world of research to work on your case." Healthier in blue. The kerning of the words kept from the Figma set; "that" and "of" at the tracking round them.
    runs: [["H", -5, true], ["e", -3, true], ["a", -5, true], ["l", -4, true], ["t", -7, true], ["hier", -4, true], [" p", -4], ["u", -3], ["ts ", -4], ["t", -8], ["hat world of ", -4], ["r", -3], ["e", -1], ["se", -2], ["arch ", -4], ["t", -3], ["o work on your ", -4], ["c", -2], ["a", -3], ["s", -2], ["e", -3], [".", -4]],
  },
];

const HOW_LABEL: Run[] = [["H", -5], ["ow it work", -4], ["s", -5], [":", -4]];

/** How it works, in three steps, beside the one phone. */
const STEPS: { title: Run[]; cards: [string, string, string][] }[] = [
  {
    title: [["T", -2], ["e", -3], ["l", -6], ["l us ", -3], ["a", -5], ["b", -1], ["out\n", -3], ["y", -4], ["o", -3], ["u", -4], ["r ", -3], ["c", -2], ["a", -3], ["se", -2], [".", -3]],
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
    title: [["W", -4], ["e", -3], ["’", -4], ["l", -6], ["l pr", -3], ["o", -4], ["v", -2], ["i", -3], ["d", -4], ["e\n", -3], ["a", -4], ["n", -3], ["sw", -4], ["e", -3], ["r", -2], ["s & ", -3], ["u", -5], ["p", -1], ["d", -4], ["a", -2], ["t", -3], ["e", -2], ["s\nalong the way.", -3]],
    cards: [
      ["user-follow", "Clear guidance.", "We’ll give you plain language questions to ask your clinician, and help you understand your case."],
      ["documents", "Up-to-date research.", "Every week, Healthier updates you with new relevant research, trials, and clinical guidance."],
    ],
  },
];

/** The story, top to bottom, scrolling as one page and snapping to each part: three statements stacking on one held screen, the third then over the blue band of globes, which takes the screen and spins; then how it works on another held screen. The menu stays at the top throughout; the way in docks bottom right once the blue band is in. Each part types its words in as it lands. */
export default function CaseStory() {
  const navRef = useRef<HTMLElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const lockRef = useRef<HTMLHeadingElement>(null);
  const firstRef = useRef<HTMLHeadingElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const secondRef = useRef<HTMLHeadingElement>(null);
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
    const second = secondRef.current!;
    const how = howRef.current!;
    /** Where the held statements settle, set when the window or the type changes, never as it scrolls. */
    /** How far each of the first two goes up to make room for the next, set on resize. */
    let pushes = [0, 0];
    /** Which statement is in: 0, 1 or 2; and when each came in, or -1. */
    let stage = -1;
    const stageAt = [0, -1, -1];
    const settle = () => {
      const unit = Math.min(innerWidth / 1512, innerHeight / 982);
      // The first, just above the second, as the next line of one paragraph would be: a line's height from its last baseline to the second's capitals.
      const size = 77.344 * unit;
      const g = document.createElement("canvas").getContext("2d")!;
      g.font = `800 ${size}px Roobert`;
      const cap = g.measureText("H").actualBoundingBoxAscent;
      // Between statements, nearly two lines: from one's last baseline to the next's first, 1.9 times the line height.
      const gap = 1.9 * 72.394 * unit - cap;
      pushes = [first.offsetHeight + gap, second.offsetHeight + gap];
      stage = -1;
    };
    settle();
    const sizes = new ResizeObserver(settle);
    sizes.observe(lock);
    sizes.observe(first);
    sizes.observe(second);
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
      return { part, plan, cards, cardsAt, gate: Number(part.dataset.gate ?? 0), started: -1, skip: 0 };
    });
    const labels = parts.flatMap((p) => p.plan.filter((e) => e.label));
    const pill = root.querySelector<HTMLElement>("[data-pill]");
    const peek = root.querySelector<HTMLElement>("[data-peek]");

    const PUSH = 600;
    /** Seen, by how far back: the one in; the one just said, greyed above it; and the one before that, pushed on up and gone. Never more than two at once. */
    const GREY = [1, 0.2, 0];
    const swaps = [...how.querySelectorAll<HTMLElement>("[data-at]")];
    let step = -1;
    // The step the scroll is nearest, and since when: a step is only taken once the scroll has stayed by it a moment, so passing by one, or a snap overshooting and coming back, never starts the wrong title typing.
    let near = -1;
    let nearSince = 0;
    // The big titles there: the one going fades out, the one coming types in, in the same place.
    const titles = [...how.querySelectorAll<HTMLElement>("[data-title]")];
    for (const el of titles) typeTo(el, 0);
    const howPart = parts.find((p) => p.part.contains(titles[0]))!;
    /** When the title that is in starts typing, or -1 until the screen has landed. */
    let titleAt = -1;

    // How it works snaps from step to step; a scroll that started free and ends part way between two steps is carried on to the next step the way it was going.
    let lastY = scrollY;
    let down = true;
    const settleHow = () => {
      const top = how.getBoundingClientRect().top;
      const into = -top / innerHeight;
      if (into <= 0.002 || into >= STEPS.length - 1 + 0.002) return;
      const to = down ? Math.ceil(into - 0.002) : Math.floor(into + 0.002);
      const off = (into - to) * innerHeight;
      if (Math.abs(off) > 2) scrollBy({ top: -off, behavior: "smooth" });
    };
    addEventListener("scrollend", settleHow);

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
      if (Math.abs(scrollY - lastY) > 0.5) {
        down = scrollY > lastY;
        lastY = scrollY;
      }
      // The statements: once the page is a third of the way to the next snap, what was said is pushed up and greyed, together, and anything older pushed on up and faded out.
      const into = -stack.getBoundingClientRect().top;
      const next = into > h * 1.3 ? 2 : into > h * 0.3 ? 1 : 0;
      if (next !== stage) {
        for (let k = 1; k <= 2; k++) if ((k <= next) !== (stageAt[k] >= 0)) stageAt[k] = k <= next ? now : -1;
        stage = next;
        [first, second].forEach((el, k) => {
          const back = Math.max(0, stage - k);
          const up = pushes.slice(k, k + back).reduce((a, b) => a + b, 0);
          el.style.transform = up ? `translateY(${-up.toFixed(1)}px)` : "";
          el.style.opacity = String(GREY[back]);
          el.toggleAttribute("data-pushed", back > 0);
        });
      }
      // Once the page leaves the third for the band, the first two go, quickly.
      pin.toggleAttribute("data-gone", into > h * 2.04);
      // How it works: which step is in, by the nearest snap.
      const at = Math.max(0, Math.min(STEPS.length - 1, Math.round(-how.getBoundingClientRect().top / h)));
      if (at !== near) [near, nearSince] = [at, now];
      if (at !== step && (step < 0 || now - nearSince > 140)) {
        step = at;
        for (const el of swaps) el.toggleAttribute("data-on", Number(el.dataset.at) === at);
        typeTo(titles[at], 0);
        // Once the one going has faded.
        if (titleAt >= 0) titleAt = now + 250;
      }
      if (rushAt >= 0) {
        for (const part of parts) if (part.started >= 0 && rushAt - part.started > 400) part.skip += 1000;
        // Typed through: started long enough ago to be done. (Never below zero, which would read as not yet landed and start it over.)
        if (titleAt >= 0 && rushAt - titleAt > 400) titleAt = Math.max(0, now - 10000);
        rushAt = -1;
      }
      for (const part of parts) {
        const r = part.part.getBoundingClientRect();
        // Landed: most of it in view. Gone: none of it, so its headline types again next time.
        // The second and third land only once what was said has been pushed into place, and are gone as soon as it comes back.
        const shown = part.gate ? (stageAt[part.gate] >= 0 ? (now - stageAt[part.gate] > PUSH ? h : 0.5) : 0) : Math.min(r.bottom, h) - Math.max(r.top, 0);
        if (part.started < 0 && shown > Math.min(part.gate ? h : r.height, h) * 0.8) {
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
      // It steps aside while the globes spin, and is back for how it works.
      // Between the peek and how it works, the page scrolls freely, a few scrolls' worth, only drawn gently to either end; snapping firmly elsewhere.
      // Free from the peek itself and from how it works itself, so the first scroll from either into it is free too.
      if (peek) {
        const [below, top] = [peek.getBoundingClientRect().bottom, how.getBoundingClientRect().top];
        const free = below < h + 2 && top > -2;
        const snap = free ? "y proximity" : "y mandatory";
        if (html.style.scrollSnapType !== snap) html.style.scrollSnapType = snap;
      }
      if (pill && peek) {
        const below = peek.getBoundingClientRect().bottom;
        pill.toggleAttribute("data-docked", below <= h + 1);
        pill.toggleAttribute("data-away", below < h - 24 && how.getBoundingClientRect().top > h * 0.5);
      }

      // The menu: light or dark for whatever is under it, and its links in from the third statement on.
      const edge = nav.querySelector("nav")!.getBoundingClientRect().bottom;
      // Only the page's own tones: the research drawn in the band (hidden from readers) marks its own colours with data-tone too.
      const under = [...root.querySelectorAll<HTMLElement>("[data-tone='light'], [data-tone='blue']")].filter((el) => {
        if (el === nav || el.closest("[aria-hidden='true']")) return false;
        const r = el.getBoundingClientRect();
        return r.top <= edge && r.bottom > edge;
      }).at(-1);
      nav.dataset.tone = under?.dataset.tone ?? "light";
      nav.dataset.links = String(into > h * 1.5);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      html.style.removeProperty("scroll-snap-type");
      sizes.disconnect();
      removeEventListener("resize", settle);
      removeEventListener("scrollend", settleHow);
      for (const type of RUSH) removeEventListener(type, rush);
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

      {/* The three statements on one held screen, three snaps long. Each snap pushes what was said up and greys it, all in one move, and the next types in where it was.
          The third is on its own layer, sticky, so the blue band coming up under it pushes it up; the first two fade as that starts. */}
      <div ref={stackRef} className={styles.csTrack} data-tone="light" style={{ height: "300svh" }}>
        <div ref={pinRef} className={styles.csPin} data-tone="light">
          <div className={styles.csLayer} data-part="">
            <h2 ref={firstRef} className={styles.csStatement} data-type="" style={{ width: `calc(${STATEMENTS[0].width} * var(--u))` }}>
              <Kerned runs={STATEMENTS[0].runs} />
            </h2>
          </div>
          <div className={styles.csLayer} data-part="" data-gate="1">
            <h2 ref={secondRef} className={styles.csStatement} data-type="" style={{ width: `calc(${STATEMENTS[1].width} * var(--u))` }}>
              <Kerned runs={STATEMENTS[1].runs} />
            </h2>
          </div>
        </div>
        <div className={styles.csThirdLayer} data-part="" data-gate="2">
          <h2 ref={lockRef} className={`${styles.csStatement} ${styles.csThird}`} data-type="" style={{ width: `calc(${STATEMENTS[2].width} * var(--u))` }}>
            <Kerned runs={STATEMENTS[2].runs} />
          </h2>
        </div>
        {[0, 1, 2].map((i) => <div key={i} className={styles.csStop} style={{ top: `${i * 100}svh` }} />)}
      </div>

      <GlobeHero />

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
              <article key={c} className={styles.csCard} data-card="" style={{ "--card": c } as CSSProperties}>
                <i className={styles.csIcon} style={{ maskImage: `url(/case-story/${STEPS[0].cards[c][0]}.svg)`, WebkitMaskImage: `url(/case-story/${STEPS[0].cards[c][0]}.svg)` }} aria-hidden="true" />
                <div className={styles.csSwap} style={{ "--n": 1 } as CSSProperties}>
                  {STEPS.map(({ cards }, i) => <h3 key={i} data-at={i}>{cards[c][1]}</h3>)}
                </div>
                <div className={`${styles.csSwap} ${styles.csBody}`} style={{ "--n": 2 } as CSSProperties}>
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
