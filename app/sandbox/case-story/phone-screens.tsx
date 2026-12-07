"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import s from "./phone-screens.module.css";

/**
 * The phone in how it works: a screen for each step, as built in Figma (1735:45, 2077:482, 1739:158), all three in the second's style.
 * Each time its step comes in, its screen plays as a chat would: the headline streams in a word at a time, then the cards, the question asked,
 * a moment's typing, the reply; the screen scrolls up under the menu as it fills, keeping the newest in view.
 */

/** A run of words: its text, and its colour (blue, or dimmed grey), if not the line's own. */
type Part = [string, ("blue" | "dim")?];

/** Words, each its own span, numbered on from `from` so they stream in one after another. */
function words(parts: Part[], counter: { n: number }) {
  return parts.flatMap(([text, tone], p) =>
    text.split(/(\s+)/).map((word, k) =>
      /^\s*$/.test(word) ? (
        word
      ) : (
        <span key={`${p}-${k}`} data-w="" className={tone ? s[tone] : undefined} style={{ "--i": counter.n++ } as CSSProperties}>
          {word}
        </span>
      ),
    ),
  );
}

function Headline({ parts }: { parts: Part[] }) {
  return (
    <h3 className={s.headline} data-beat="words">
      {words(parts, { n: 0 })}
    </h3>
  );
}

/** Body text, streamed: a paragraph per array. As a reply, three dots type first. */
function Said({ paras, reply }: { paras: Part[][]; reply?: boolean }) {
  const counter = { n: 0 };
  return (
    <div className={s.said} data-beat={reply ? "reply" : "words"}>
      {reply && (
        <span className={s.dots} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      )}
      {paras.map((parts, k) => (
        <p key={k}>{words(parts, counter)}</p>
      ))}
    </div>
  );
}

function Ask({ children }: { children: string }) {
  return (
    <div className={s.ask} data-beat="bubble">
      <p className={s.bubble}>{children}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={s.tail} src="/case-story/chat/tail.svg" alt="" />
    </div>
  );
}

function Pill({ children, light }: { children: string; light?: boolean }) {
  return <span className={`${s.pill} ${light ? s.pillLight : ""}`}>{children}</span>;
}

/** Research under way: each step waiting, then working, then done, in turn, up to where it is left working. */
function Research({ quote, steps, buttons }: { quote: string; steps: { text: string; read?: number }[]; buttons: [string, boolean?][] }) {
  return (
    <div className={`${s.card} ${s.research}`} data-beat="research">
      <div className={s.researchTop}>
        <p className={s.quote} data-row="" style={{ "--i": 0 } as CSSProperties}>
          {quote}
        </p>
        {steps.length > 0 && (
          <ul className={s.steps}>
            {steps.map(({ text, read }, k) => (
              <li key={k} data-step="waiting" data-read={read} data-row="" style={{ "--i": k + 1 } as CSSProperties}>
                <i className={s.stepIcon} aria-hidden="true" />
                <span>
                  {text}
                  {read !== undefined && <small data-count="">0 sources read</small>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className={s.buttons} data-row="" style={{ "--i": steps.length + 1 } as CSSProperties}>
        {buttons.map(([label, light]) => (
          <Pill key={label} light={light}>
            {label}
          </Pill>
        ))}
      </div>
    </div>
  );
}

function Chrome({ children }: { children: ReactNode }) {
  return (
    <>
      <i className={s.island} aria-hidden="true" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={s.status} src="/case-story/chat/status.png" alt="" />
      <div className={s.head} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={s.back} src="/case-story/chat/back.svg" alt="" />
        <span className={s.avatar}>JM</span>
      </div>
      <div className={s.scroller}>
        <div className={s.content} data-content="">
          {children}
        </div>
      </div>
      {/* The chat bar: where each question is typed before it's sent. */}
      <div className={s.bar} aria-hidden="true">
        <span className={s.barAdd} />
        <span className={s.barField}>
          <span data-draft="" />
        </span>
        <span className={s.barSend} />
      </div>
      <i className={s.home} aria-hidden="true" />
    </>
  );
}

const SCREENS: { label: string; body: ReactNode }[] = [
  {
    label: "Janet's blood test results: changes in two genes, ESR1 and PIK3CA, and two trials that target them; Healthier preparing a full research brief.",
    body: (
      <>
        <Headline parts={[["Your blood test results came in today.", "blue"], [" It found changes in two genes, ESR1 and PIK3CA."]]} />
        <Said paras={[[["You should ask your clinician to be screened for", "dim"], [" these trials that target these mutations:"]]]} />
        <div className={s.trials} data-beat="card">
          {[
            ["1", "ETX-636 Trial in Seattle", "26 miles away", "Phase 1b enrolling"],
            ["2", "RGT-490 in Los Angeles", "1200 miles away", "Phase 2 enrolling"],
          ].map(([n, title, away, phase], k) => (
            <div key={n} className={s.trial} data-row="" style={{ "--i": k } as CSSProperties}>
              <span className={s.count}>{n}</span>
              <span className={s.trialCopy}>
                <b>{title}</b>
                <small>
                  {away} • <em>{phase}</em>
                </small>
              </span>
            </div>
          ))}
        </div>
        <Ask>Would these trials be more effective than my current treatment?</Ask>
        <Said reply paras={[[["These two trials target patients with the same ESR1 changes as you.", "dim"]], [["I’m preparing a full research brief for you now:"]]]} />
        <Research
          quote="“Are these trials more effective than my current treatment?”"
          steps={[{ text: "Getting your records ready" }, { text: "Reading studies, guidelines and trial registries", read: 123 }, { text: "Checking what we found against your records" }, { text: "Writing your report" }]}
          buttons={[["Read your research brief"], ["See how it was read", true]]}
        />
      </>
    ),
  },
  {
    label: "Janet's final infusion is in a week, with the key takeaways from her last CT scan; she asks when her next scan is.",
    body: (
      <>
        <Headline parts={[["Janet, your final infusion is in a week.", "blue"], [" Here are the key takeaways from your last CT scan:"]]} />
        <div className={s.card} data-beat="card">
          <div className={s.cardHead} data-row="" style={{ "--i": 0 } as CSSProperties}>
            <b>PET/CT Scan:</b>
            <small>Nov 10</small>
          </div>
          <div className={s.cardBody}>
            <ul className={s.checks}>
              {["Your bone metastases are stable", "no new growth or fractures.", "no new chest or soft tissue complications"].map((text, k) => (
                <li key={k} data-row="" style={{ "--i": k + 1 } as CSSProperties}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/case-story/chat/check.svg" alt="" />
                  {text}
                </li>
              ))}
            </ul>
            <span data-row="" style={{ "--i": 4 } as CSSProperties}>
              <Pill>See your full scan report</Pill>
            </span>
          </div>
        </div>
        <Ask>When is my next CT scan?</Ask>
        <Said reply paras={[[["You’re due for your scan next in 2 weeks.", "dim"]], [["Here is a quick look at your care plan:"]]]} />
      </>
    ),
  },
  {
    label: "New research relevant to Janet's ESR1 mutation: a paper in the New England Journal of Medicine and an FDA approval, with what to ask her clinician.",
    body: (
      <>
        <Headline parts={[["New research relevant to your ESR1 mutation came out.", "blue"]]} />
        <Said paras={[[["You should ask your clinician about", "dim"], [" these new updates:"]]]} />
        <div className={s.papers} data-beat="card">
          {[
            ["Paper • last week", "New England Journal of Medicine", "Camizestrant SERENA-6 Trial →", "Switching to camizestrant when ESR1 appeared in a blood test kept cancer from growing about 7 months longer."],
            ["Approval • 14 days ago", "U.S. FDA", "Imlunestrant Abemaciclib →", "Imlunestrant plus abemaciclib is now approved for ESR1-mutated breast cancer, doubling the time before cancer grew."],
          ].map(([kicker, source, link, finding], k) => (
            <div key={k} className={s.paper} data-row="" style={{ "--i": k } as CSSProperties}>
              <small>{kicker}</small>
              <b>{source}</b>
              <small className={s.link}>{link}</small>
              <p>{finding}</p>
            </div>
          ))}
        </div>
        <Ask>What should I tell my clinician?</Ask>
        <Said reply paras={[[["Here are some questions you should ask your clinician:", "dim"]]]} />
        <Research quote="“Are these trials more effective than my current treatment?”" steps={[]} buttons={[["Share your research update"]]} />
      </>
    ),
  },
];

/** How long each beat takes before the next begins, in ms. */
const WORD = 32;
const TYPING = 950;
const STEP = 750;

export default function PhoneScreens() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current!;
    const screens = [...root.querySelectorAll<HTMLElement>("[data-screen]")];
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let timers: number[] = [];
    let ticker = 0;
    let active = -1;
    let frame = 0;

    const stop = () => {
      for (const t of timers) clearTimeout(t);
      clearInterval(ticker);
      timers = [];
    };

    /** Back to before anything was said. */
    const reset = (screen: HTMLElement) => {
      const content = screen.querySelector<HTMLElement>("[data-content]")!;
      content.style.transition = "none";
      content.style.transform = "";
      void content.offsetHeight;
      content.style.transition = "";
      for (const beat of screen.querySelectorAll<HTMLElement>("[data-beat]")) {
        beat.removeAttribute("data-in");
        beat.removeAttribute("data-typing");
      }
      for (const step of screen.querySelectorAll<HTMLElement>("[data-step]")) step.dataset.step = "waiting";
      for (const count of screen.querySelectorAll<HTMLElement>("[data-count]")) count.textContent = "0 sources read";
      screen.querySelector<HTMLElement>("[data-draft]")!.textContent = "";
    };

    /** All of it there at once, the screen at its top: for those who would rather nothing moved. */
    const settle = (screen: HTMLElement) => {
      for (const beat of screen.querySelectorAll<HTMLElement>("[data-beat]")) beat.setAttribute("data-in", "");
      const steps = [...screen.querySelectorAll<HTMLElement>("[data-step]")];
      steps.forEach((step, k) => (step.dataset.step = k < 2 ? "done" : k === 2 ? "working" : "waiting"));
      for (const count of screen.querySelectorAll<HTMLElement>("[data-count]")) count.textContent = `${count.closest<HTMLElement>("[data-read]")!.dataset.read} sources read`;
    };

    const play = (screen: HTMLElement) => {
      const scroller = screen.querySelector<HTMLElement>(`.${s.scroller}`)!;
      const content = screen.querySelector<HTMLElement>("[data-content]")!;
      const room = parseFloat(getComputedStyle(content).paddingBottom);
      const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
      // Up as far as needed to bring this beat in whole, never back down.
      let lifted = 0;
      const follow = (beat: HTMLElement) => {
        const need = beat.offsetTop + beat.offsetHeight + room - scroller.clientHeight;
        if (need > lifted) {
          lifted = need;
          content.style.transform = `translateY(${-lifted}px)`;
        }
      };
      const show = (beat: HTMLElement) => {
        beat.setAttribute("data-in", "");
        follow(beat);
      };
      let t = 250;
      for (const beat of screen.querySelectorAll<HTMLElement>("[data-beat]")) {
        const kind = beat.dataset.beat;
        const said = beat.querySelectorAll("[data-w]").length;
        const rows = beat.querySelectorAll("[data-row]").length;
        if (kind === "words") {
          at(t, () => show(beat));
          t += said * WORD + 250;
        } else if (kind === "card") {
          at(t, () => show(beat));
          t += 450 + rows * 110;
        } else if (kind === "bubble") {
          // Typed into the chat bar first, a letter at a time, then sent up into the chat.
          const draft = screen.querySelector<HTMLElement>("[data-draft]")!;
          const text = beat.textContent ?? "";
          const per = Math.min(34, 1300 / text.length);
          t += 250;
          for (let n = 1; n <= text.length; n++)
            at(t + n * per, () => {
              draft.textContent = text.slice(0, n);
              draft.parentElement!.scrollLeft = draft.parentElement!.scrollWidth;
            });
          t += text.length * per + 350;
          at(t, () => {
            draft.textContent = "";
            show(beat);
          });
          t += 650;
        } else if (kind === "reply") {
          at(t, () => {
            beat.setAttribute("data-typing", "");
            follow(beat);
          });
          t += TYPING;
          at(t, () => {
            beat.removeAttribute("data-typing");
            beat.setAttribute("data-in", "");
          });
          t += said * WORD + 300;
        } else if (kind === "research") {
          at(t, () => show(beat));
          t += 450 + rows * 110;
          // Each step working, then done, in turn; left working on the third, the fourth still to come.
          const steps = [...beat.querySelectorAll<HTMLElement>("[data-step]")];
          steps.slice(0, 3).forEach((step, k) => {
            at(t, () => (step.dataset.step = "working"));
            const count = step.querySelector<HTMLElement>("[data-count]");
            const long = count ? STEP * 2.4 : STEP;
            if (count) {
              const total = Number(step.dataset.read);
              const begin = t;
              at(t, () => {
                const from = performance.now();
                ticker = window.setInterval(() => {
                  const k = Math.min(1, (performance.now() - from) / (long - 100));
                  count.textContent = `${Math.round(total * (1 - (1 - k) ** 2))} sources read`;
                  if (k >= 1) clearInterval(ticker);
                }, 40);
              });
              void begin;
            }
            t += long;
            if (k < 2) at(t, () => (step.dataset.step = "done"));
          });
        }
      }
    };

    const tick = () => {
      frame = requestAnimationFrame(tick);
      const h = innerHeight;
      const steps = [...document.querySelectorAll<HTMLElement>("[data-how-step]")];
      if (!steps.length) return;
      // The step across the middle of the screen; nothing plays until how it works is most of the way in.
      const mid = h / 2;
      let now = steps.findIndex((step) => {
        const r = step.getBoundingClientRect();
        return r.top <= mid && r.bottom > mid;
      });
      if (now < 0) now = steps[0].getBoundingClientRect().top > mid ? -1 : steps.length - 1;
      // The selector under the phone follows along, its thumb kept on the tab showing (re-measured each frame, so type loading or a resize can't leave it behind).
      const tabs = [...document.querySelectorAll<HTMLElement>("[data-phone-tab]")];
      const on = tabs[Math.max(0, now)];
      const track = on?.parentElement;
      if (on && track) {
        const [x, w] = [`${on.offsetLeft}px`, `${on.offsetWidth}px`];
        if (track.style.getPropertyValue("--x") !== x) track.style.setProperty("--x", x);
        if (track.style.getPropertyValue("--w") !== w) track.style.setProperty("--w", w);
      }
      if (now === active) return;
      active = now;
      tabs.forEach((tab, k) => tab.setAttribute("aria-pressed", String(k === Math.max(0, now))));
      stop();
      screens.forEach((screen, k) => {
        const on = k === Math.max(0, now);
        screen.toggleAttribute("data-on", on);
        if (!on) return;
        reset(screen);
        if (now < 0) return;
        if (calm) settle(screen);
        else play(screen);
      });
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      stop();
    };
  }, []);

  return (
    <div ref={rootRef} className={s.screens}>
      {SCREENS.map(({ label, body }, k) => (
        <div key={k} className={s.screen} data-screen="" role="img" aria-label={`The Healthier app: ${label}`}>
          <Chrome>{body}</Chrome>
        </div>
      ))}
    </div>
  );
}

const TABS = ["Your case", "Your research", "Your guidance"];

/** Under the phone: a screen to each step, the one showing marked; choosing one scrolls to its step. */
export function PhoneTabs() {
  const go = (k: number) => {
    const step = document.querySelectorAll<HTMLElement>("[data-how-step]")[k];
    step?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };
  return (
    <div className={s.tabs} role="group" aria-label="Phone screens">
      <i className={s.thumb} aria-hidden="true" />
      {TABS.map((label, k) => (
        <button key={label} type="button" className={s.tab} data-phone-tab="" aria-pressed={k === 0} onClick={() => go(k)}>
          {label}
        </button>
      ))}
    </div>
  );
}
