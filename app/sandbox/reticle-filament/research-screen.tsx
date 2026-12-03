import { useEffect, useLayoutEffect, useRef, useState, type Ref } from "react";
import base from "./reticle-orbs.module.css";
import styles from "./conversation.module.css";
import own from "./research-screen.module.css";

/**
 * The phone's Research view, after the designer's mock: new research on her ESR1 mutation (a paper
 * and an approval, found while the orbs search), she asks what to tell her clinician, and one card
 * at the bottom holds the questions to ask and the button to share the update. Drawn at 402 by 874,
 * on the conversation's header, type and chat bar, and scrolled to keep the newest in view.
 */
const SCRIPT = [
  { id: "intro", seconds: 2.4, step: -1 },
  { id: "r0", seconds: 1.8, step: 0 },
  { id: "r1", seconds: 1.8, step: 1 },
  { id: "r2", seconds: 1.8, step: 2 },
  { id: "found", seconds: 3.6, step: 3 },
  { id: "ask", seconds: 3, step: -1 },
  { id: "questions", seconds: 6, step: -1 },
] as const;
type Part = (typeof SCRIPT)[number]["id"];
const SEARCHES = 3;
const SEARCHING = ["Scanning this week’s publications", "Reading the new ESR1 papers", "Checking new approvals"];
const UPDATES = [
  { kind: "Paper", when: "last week", source: "New England Journal of Medicine", topic: "Camizestrant SERENA-6 Trial", body: "Switching to camizestrant when ESR1 appeared in a blood test kept cancer from growing about 7 months longer." },
  { kind: "Approval", when: "14 days ago", source: "U.S. FDA", topic: "Imlunestrant Abemaciclib", body: "Imlunestrant plus abemaciclib is now approved for ESR1-mutated breast cancer, doubling the time before cancer grew." },
];
const QUESTIONS = ["Should we check my blood for ESR1 regularly?", "Is imlunestrant with abemaciclib right for me?"];
const CHAT_TOP = 874 - 31 - 54;
const index = (id: Part) => SCRIPT.findIndex((s) => s.id === id);

export default function ResearchUpdateScreen({ ref, onStep, onDone }: { ref: Ref<HTMLDivElement>; onStep?: (step: number, steps: number) => void; onDone?: () => void }) {
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });
  const [at, setAt] = useState({ part: 0, t: 0, round: 0 });
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const frame = requestAnimationFrame(() => setAt({ part: SCRIPT.length - 1, t: 99, round: 0 }));
      return () => cancelAnimationFrame(frame);
    }
    let [part, t, round, last] = [0, 0, 0, performance.now()];
    const id = setInterval(() => {
      const now = performance.now();
      t += Math.min(0.25, (now - last) / 1000);
      last = now;
      if (t >= SCRIPT[part].seconds) {
        t = 0;
        part += 1;
        if (part >= SCRIPT.length) {
          [part, round] = [0, round + 1];
          // Played through once: the next view may take its turn.
          doneRef.current?.();
        }
      }
      setAt({ part, t, round });
    }, 50);
    return () => clearInterval(id);
  }, []);

  const step = SCRIPT[at.part].step;
  useEffect(() => onStep?.(step, SEARCHES), [step, onStep]);

  const past = (id: Part, after = 0) => at.part > index(id) || (at.part === index(id) && at.t >= after);
  const searching = at.part >= index("r0") && at.part <= index("r2");

  const canvasRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(0);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let bottom = 0;
    for (const el of canvas.querySelectorAll<HTMLElement>("[data-in]")) bottom = Math.max(bottom, el.offsetTop + el.offsetHeight);
    const next = Math.max(0, bottom + 24 - CHAT_TOP);
    if (next !== scrolled) setScrolled(next);
  }, [at, scrolled]);

  return (
    <div ref={ref} className={`${base.device} ${base.screen}`} aria-label="The Healthier app: new research on an ESR1 mutation and questions to ask a clinician" role="img">
      <div className={`${base.app} ${styles.app}`} key={at.round}>
        <div className={styles.canvas} ref={canvasRef} style={{ transform: `translateY(${-scrolled}px)` }}>
          <div className={styles.opening}>
            <div className={styles.lead} data-in={past("intro", 0.2) || undefined}>
              <p className={styles.date}>
                <i />
                <span>Tuesday, Nov 10</span>
              </p>
              <h2 className={styles.title}>New research relevant to your ESR1 mutation came out:</h2>
            </div>
            <div className={styles.copy} data-in={past("intro", 1) || undefined}>
              <p className={styles.muted}>You should ask your clinician about these new updates:</p>
            </div>
          </div>

          <p className={`${styles.looking} ${own.looking}`} data-in={searching || undefined}>
            <i className={styles.spinner} />
            <span key={at.part} className={styles.shimmer}>
              {SEARCHING[Math.max(0, Math.min(2, at.part - index("r0")))]}…
            </span>
          </p>

          {/* The two updates: 354 by 206 at 24, 370 and 24, 586; padded 24; the source 75 above the finding. */}
          {UPDATES.map((update, k) => (
            <article key={update.source} className={own.update} data-k={k} data-in={past("found", 0.15 + k * 0.45) || undefined}>
              <p className={own.eyebrow}>
                {update.kind} • {update.when}
              </p>
              <p className={own.source}>{update.source}</p>
              <p className={`${own.eyebrow} ${own.topic}`}>{update.topic} →</p>
              <p className={own.body}>{update.body}</p>
            </article>
          ))}

          <div className={`${styles.bubble} ${own.bubble}`} data-in={past("ask") || undefined}>
            <p>What should I tell my clinician?</p>
          </div>

          <div className={`${styles.reply} ${own.reply}`} data-in={past("ask", 1) || undefined}>
            <p className={styles.muted}>Here are some questions you should ask your clinician:</p>
          </div>

          {/* One card for what to ask and what to share: the questions as rows of their own, 8 apart, then the button 22 below. */}
          <div className={`${styles.brief} ${own.ask}`} data-in={past("questions") || undefined}>
            <div className={own.askTop}>
              <p className={own.askTitle}>Questions for your clinician</p>
              <ol className={own.questions}>
                {QUESTIONS.map((question, k) => (
                  <li key={question} data-in={past("questions", 0.5 + k * 0.5) || undefined}>
                    <i>{k + 1}</i>
                    <span>{question}</span>
                  </li>
                ))}
              </ol>
            </div>
            <div className={styles.buttons} data-shown={past("questions", 1.8) || undefined}>
              <span className={styles.primary}>
                <span>Share your research update</span>
              </span>
            </div>
          </div>
        </div>

        <div className={styles.headerBlur} />
        <div className={styles.statusShade} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.logo} src="/logos/healthier-mark-blue.svg" alt="" />
        <span className={styles.avatar}>
          <span>LM</span>
        </span>
        <div className={base.status}>
          <span>5:19</span>
          <i className={base.island} />
          <span className={base.signal}>
            <svg viewBox="0 0 18 12" width="18" height="12"><path d="M1 9h3v3H1zM6 6.5h3V12H6zM11 4h3v8h-3zM16 1h2v11h-2z" /></svg>
            <svg viewBox="0 0 16 12" width="16" height="12"><path d="M8 2.2c2.3 0 4.4.9 6 2.4l1.2-1.3A10.4 10.4 0 0 0 8 .4 10.4 10.4 0 0 0 .8 3.3L2 4.6a8.7 8.7 0 0 1 6-2.4Zm0 3.6c1.4 0 2.6.5 3.6 1.4l1.2-1.3A7 7 0 0 0 8 4a7 7 0 0 0-4.8 1.9l1.2 1.3c1-.9 2.2-1.4 3.6-1.4Zm0 3.6c.5 0 1 .2 1.3.5L8 11.4 6.7 9.9c.3-.3.8-.5 1.3-.5Z" /></svg>
            <i className={base.battery} />
          </span>
        </div>
        <div className={styles.chatShade} />
        <div className={styles.chat}>
          <span>Ask a follow-up</span>
          <i className={styles.send}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M8 13V3.5M3.8 7.6 8 3.4l4.2 4.2" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </i>
        </div>
        <i className={base.home} />
      </div>
    </div>
  );
}
