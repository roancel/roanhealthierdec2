import { useEffect, useLayoutEffect, useRef, useState, type Ref } from "react";
import styles from "./reticle-orbs.module.css";

/** What it does to answer, one thing after another: what it says while at it, and what it found. Figures are placeholders. */
const STEPS = [
  { label: "Reading your records", doing: (n: number) => `Page ${n.toLocaleString("en-US")} of 2,481`, of: 2481, found: "2,481 pages, 2012 to now", seconds: 4.4 },
  { label: "Finding what makes your myeloma high-risk", doing: (n: number) => `Report ${n} of 38`, of: 38, found: "2 high-risk markers, in 3 reports", seconds: 4.4 },
  { label: "Searching trial registries", doing: (n: number) => `${n} trials so far`, of: 312, found: "312 trials, 41 still enrolling", seconds: 4.4 },
  { label: "Reading the studies that matter", doing: (n: number) => `Study ${n} of 46`, of: 46, found: "46 studies read in full", seconds: 4.4 },
  { label: "Reading treatment guidelines", doing: (n: number) => `Guideline ${n} of 3`, of: 3, found: "3 guidelines, all current", seconds: 4.4 },
  { label: "Checking each option against your labs", doing: () => "Kidneys, blood counts, heart", of: 1, found: "Your labs fit 2 options", seconds: 4.4 },
  { label: "Weighing the side effects for you", doing: () => "Against your history", of: 1, found: "Your heart history matters most", seconds: 4.4 },
  { label: "Writing your answer", doing: (n: number) => `Citing ${n} sources`, of: 23, found: "23 sources cited", seconds: 4.4 },
];
const TOTAL = STEPS.reduce((sum, step) => sum + step.seconds, 0);
/** The questions asked, one after another, each with what the chat is called and the start of its answer. Placeholders. */
const QUESTIONS = [
  { asked: "Which CAR-T option suits my high-risk myeloma best?", title: "CAR-T options", answer: "Two approved CAR-T options fit your case. With your heart history, one is likely the safer start." },
  { asked: "Am I eligible for any trials near me?", title: "Trials near you", answer: "Three enrolling trials within 40 miles fit your records. One is taking patients this month." },
  { asked: "What should I ask Dr. Okafor on Thursday?", title: "Your appointment", answer: "Three questions matter most this week, starting with your latest kidney results." },
];
/** Before the research starts; the answer on its own; the next question being typed; and sent. */
const [BEFORE, SHOW, TYPE, SEND] = [1.2, 3.2, 2.6, 0.5];
const CYCLE = BEFORE + TOTAL + SHOW + TYPE + SEND;

/** How far the trace moves up to make room for the answer. */
const ANSWER_ROOM = 172;

const ease = (u: number) => 1 - (1 - u) ** 2;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** The phone answering one question, as a chat: the question sent, and the research it does for it, checked off as it goes. Drawn at 402 by 874 and scaled to fit. */
/** The longest it waits on the page at the end of a step, in seconds, whatever happens there. */
const MOST_HELD = 6;

export default function PhoneScreen({ ref, onStep, hold }: { ref: Ref<HTMLDivElement>; onStep?: (step: number, steps: number) => void; /** True while what is on the page has yet to catch up: each step waits for it before the next. */ hold?: () => boolean }) {
  const [t, setT] = useState(0);
  const holdRef = useRef(hold);
  useEffect(() => {
    holdRef.current = hold;
  });
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
setT(BEFORE + TOTAL + 1);
      return;
    }
    // Its own clock, which stops at the end of each step of the research until the page has caught up.
    let [now, last, held] = [0, performance.now(), 0];
    const id = setInterval(() => {
      const at = performance.now();
      const dt = Math.min(0.25, (at - last) / 1000);
      last = at;
      let next = now + dt;
      const cycle = Math.floor(now / CYCLE);
      const into = now - cycle * CYCLE - BEFORE;
      if (into >= 0 && into < TOTAL) {
        let end = 0;
        for (const step of STEPS) if ((end += step.seconds) > into) break;
        const boundary = cycle * CYCLE + BEFORE + end;
        if (next >= boundary && held < MOST_HELD && holdRef.current?.()) {
          held += dt;
          next = Math.min(next, boundary - 0.001);
        } else if (next >= boundary) held = 0;
      }
      now = Math.max(now, next);
      setT(now);
    }, 50);
    return () => clearInterval(id);
  }, []);

  // The trace starts under the question and, once it is longer than there is room for, keeps its newest in view.
  const traceRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(0);
  useLayoutEffect(() => {
    const box = traceRef.current;
    const list = box?.firstElementChild as HTMLElement | null;
    if (box && list) setScrolled(Math.max(0, list.offsetHeight - box.clientHeight));
  });

  // One question after another: each asked, researched, answered, and the next typed in.
  const cycle = Math.floor(t / CYCLE);
  const within = t - cycle * CYCLE;
  const question = QUESTIONS[cycle % QUESTIONS.length];
  const next = QUESTIONS[(cycle + 1) % QUESTIONS.length].asked;
  const typing = within - (BEFORE + TOTAL + SHOW);
  const typed = typing > 0 ? next.slice(0, Math.round(next.length * Math.min(1, typing / TYPE))) : "";
  const into = within - BEFORE;

  let at = 0;
  let left = into;
  while (at < STEPS.length && left >= STEPS[at].seconds) left -= STEPS[at++].seconds;
  const answered = at >= STEPS.length;
  const thinking = Math.max(0, Math.min(into, TOTAL));
  // Tells the orbs on the page behind where it has got to: each step sends them after something new.
  const step = into < 0 ? -1 : at;
  useEffect(() => onStep?.(step, STEPS.length), [step, onStep]);

  return (
    <div ref={ref} className={`${styles.device} ${styles.screen}`} aria-label="The Healthier app, answering a question" role="img">
      <div className={styles.app}>
        <div className={styles.status}>
          <span>5:19</span>
          <i className={styles.island} />
          <span className={styles.signal}>
            <svg viewBox="0 0 18 12" width="18" height="12"><path d="M1 9h3v3H1zM6 6.5h3V12H6zM11 4h3v8h-3zM16 1h2v11h-2z" /></svg>
            <svg viewBox="0 0 16 12" width="16" height="12"><path d="M8 2.2c2.3 0 4.4.9 6 2.4l1.2-1.3A10.4 10.4 0 0 0 8 .4 10.4 10.4 0 0 0 .8 3.3L2 4.6a8.7 8.7 0 0 1 6-2.4Zm0 3.6c1.4 0 2.6.5 3.6 1.4l1.2-1.3A7 7 0 0 0 8 4a7 7 0 0 0-4.8 1.9l1.2 1.3c1-.9 2.2-1.4 3.6-1.4Zm0 3.6c.5 0 1 .2 1.3.5L8 11.4 6.7 9.9c.3-.3.8-.5 1.3-.5Z" /></svg>
            <i className={styles.battery} />
          </span>
        </div>

        <div className={styles.chatTop}>
          <span className={styles.round}>
            <svg viewBox="0 0 24 24" width="22" height="22"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
          <span className={styles.chatTitle}>{question.title}</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logos/healthier-mark-blue.svg" width="38" height="22" alt="" />
        </div>

        <p key={cycle} className={styles.sent} data-in={into > -0.9 || undefined}>{question.asked}</p>

        <div className={styles.thinking} data-in={into > -0.3 || undefined}>
          <span className={styles.pulse} data-done={answered || undefined} />
          <span>{answered ? "Researched" : "Researching your question"}</span>
          <span className={styles.timer}>{clock(thinking * 7.5)}</span>
        </div>

        <div ref={traceRef} className={styles.trace} data-answered={answered || undefined} data-scrolled={scrolled > 0 || answered || undefined}>
        <ol style={{ transform: `translateY(${-scrolled - (answered ? ANSWER_ROOM : 0)}px)` }}>
          {STEPS.map((step, i) => {
            if (i > at || into < 0) return null;
            const done = i < at;
            const n = Math.max(1, Math.round(step.of * ease(Math.min(1, left / (step.seconds * 0.85)))));
            return (
              <li key={`${cycle}-${step.label}`} data-done={done || undefined}>
                <i />
                <span>
                  {step.label}
                  <small>{done ? step.found : step.doing(n)}</small>
                </span>
              </li>
            );
          })}
        </ol>
        </div>

        <div className={styles.answer} data-in={answered || undefined}>
          <p>{question.answer}</p>
          <span>Read the full answer</span>
        </div>

        <div className={styles.composer} data-typing={typed || undefined} data-sending={typing > TYPE || undefined}>
          <span>{typed ? <>{typed}<b className={styles.caret} /></> : "Ask a follow-up"}</span>
          <i>

            <svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 18.5v-13M6.5 11 12 5.5l5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </i>
        </div>
        <i className={styles.home} />
      </div>
    </div>
  );
}
