import { useEffect, useLayoutEffect, useRef, useState, type Ref } from "react";
import base from "./reticle-orbs.module.css";
import styles from "./conversation.module.css";

/**
 * One conversation on the phone, after the Figma frame "Phone screen (as built)": the blood test
 * results come in, Healthier thinks (the orbs come out from under the phone, search the research,
 * and go back under), the two trials that fit appear; the question is asked, and the research brief
 * is put together, step by step, while the orbs search again; then it is ready.
 * Drawn at 402 by 874 and scaled to fit, as the research chat is.
 */

/** The script: each part in turn, how long it lasts, and what it tells the orbs (-1 at home under the phone; 0, 1, 2 searching; 3 done, back under). */
const SCRIPT = [
  { id: "intro", seconds: 3, step: -1 },
  { id: "a0", seconds: 3.2, step: 0 },
  { id: "a1", seconds: 3.2, step: 1 },
  { id: "a2", seconds: 3.2, step: 2 },
  { id: "trials", seconds: 3.4, step: 3 },
  { id: "ask", seconds: 3, step: -1 },
  { id: "b0", seconds: 3.2, step: 0 },
  { id: "b1", seconds: 3.4, step: 1 },
  { id: "b2", seconds: 3.2, step: 2 },
  { id: "brief", seconds: 7, step: 3 },
] as const;
type Part = (typeof SCRIPT)[number]["id"];
const SEARCHES = 3;
/** What it says while it looks, first time round. */
const LOOKING = ["Checking trials", "Reading papers", "Matching your mutations"];
/** The longest it waits at the end of a search step for the orbs to land, in seconds. */
const MOST_HELD = 4;

/** Where the chat bar's top sits on the 874-tall screen: 54 tall, 31 above the bottom. */
const CHAT_TOP = 874 - 31 - 54;

const index = (id: Part) => SCRIPT.findIndex((s) => s.id === id);

export default function ConversationScreen({ ref, onStep, hold, onDone }: { ref: Ref<HTMLDivElement>; onStep?: (step: number, steps: number) => void; hold?: () => boolean; onDone?: () => void }) {
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });
  // Where it has got to: which part, and how far into it.
  const [at, setAt] = useState({ part: 0, t: 0, round: 0 });
  const holdRef = useRef(hold);
  useEffect(() => {
    holdRef.current = hold;
  });
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Without motion, the whole conversation at once (after the first paint).
      const frame = requestAnimationFrame(() => setAt({ part: SCRIPT.length - 1, t: 99, round: 0 }));
      return () => cancelAnimationFrame(frame);
    }
    let [part, t, round, held, last] = [0, 0, 0, 0, performance.now()];
    const id = setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      t += dt;
      const spec = SCRIPT[part];
      if (t >= spec.seconds) {
        // At the end of a search step, it waits for the orbs to land on something.
        const searching = spec.step >= 0 && spec.step < SEARCHES;
        if (searching && held < MOST_HELD && holdRef.current?.()) {
          held += dt;
          t = spec.seconds;
        } else {
          held = 0;
          t = 0;
          part += 1;
          if (part >= SCRIPT.length) {
            part = 0;
            round += 1;
            // Played through once: the next view may take its turn.
            doneRef.current?.();
          }
        }
      }
      setAt({ part, t, round });
    }, 50);
    return () => clearInterval(id);
  }, []);

  const step = SCRIPT[at.part].step;
  useEffect(() => onStep?.(step, SEARCHES), [step, onStep]);

  const past = (id: Part, after = 0) => at.part > index(id) || (at.part === index(id) && at.t >= after);
  const within = (id: Part) => at.part === index(id);
  const firstSearch = at.part >= index("a0") && at.part <= index("a2");
  const trials = past("trials", 0.2);
  const asked = past("ask");
  const replied = past("ask", 0.9);
  const brief = past("b0");
  // The brief's steps: each checked once its part is done; the last, writing, once the orbs are back.
  const stepState = (k: number) => {
    const part = index(k === 0 ? "b0" : k === 1 ? "b1" : "b2");
    if (k === 3) return past("brief", 1.4) ? "done" : past("brief") ? "doing" : "waiting";
    return at.part > part ? "done" : at.part === part ? "doing" : "waiting";
  };
  const sources = at.part > index("b1") ? 123 : within("b1") ? Math.round(123 * Math.min(1, at.t / 3)) : 0;
  const ready = past("brief", 1.8);

  // Laid out exactly as in the Figma frame (402 wide, every piece at its own place); the screen scrolls to keep the newest piece in view.
  const canvasRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(0);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let bottom = 0;
    for (const el of canvas.querySelectorAll<HTMLElement>("[data-in]")) bottom = Math.max(bottom, el.offsetTop + el.offsetHeight);
    // The screen shows down to just above the chat bar.
    const next = Math.max(0, bottom + 24 - CHAT_TOP);
    if (next !== scrolled) setScrolled(next);
  }, [at, scrolled]);

  return (
    <div ref={ref} className={`${base.device} ${base.screen}`} aria-label="The Healthier app: blood test results, trials that fit, and a research brief" role="img">
      <div className={`${base.app} ${styles.app}`} key={at.round}>

        <div className={styles.canvas} ref={canvasRef} style={{ transform: `translateY(${-scrolled}px)` }}>
          {/* Figma: auto layout at 24, 168, 337 wide; 24 between the lead and the copy, 16 between the date and the title. */}
          <div className={styles.opening}>
            <div className={styles.lead} data-in={past("intro", 0.2) || undefined}>
              <p className={styles.date}>
                <i />
                <span>Tuesday, Nov 10</span>
              </p>
              <h2 className={styles.title}>Your blood test results came in today:</h2>
            </div>
            <div className={styles.copy} data-in={past("intro", 1.1) || undefined}>
              <p>
                <span className={styles.muted}>It found changes in two genes</span> ESR1 and PIK3CA.{" "}
              </p>
              <p data-later={!past("intro", 2) || undefined}>{"\u200b"}</p>
              <p data-later={!past("intro", 2) || undefined}>You should ask your clinician to be screened for these trials that target these mutations.</p>
            </div>
          </div>

          {/* Thinking, while the orbs search: in the trials' place, until they come. */}
          <p className={styles.looking} data-in={firstSearch || undefined}>
            <i className={styles.spinner} />
            <span key={at.part} className={styles.shimmer}>
              {firstSearch ? LOOKING[at.part - index("a0")] : LOOKING[LOOKING.length - 1]}…
            </span>
          </p>

          <div className={`${styles.card} ${styles.card1}`} data-in={trials || undefined}>
            <span className={styles.count}>1</span>
            <span className={styles.cardCopy}>
              <b>ETX-636 Trial in Seattle</b>
              <small>
                26 miles away • <em>Phase 1b enrolling</em>
              </small>
            </span>
          </div>
          <div className={`${styles.card} ${styles.card2}`} data-in={past("trials", 0.45) || undefined}>
            <span className={styles.count}>2</span>
            <span className={styles.cardCopy}>
              <b>RGT-490 in Los Angeles</b>
              <small>
                1200 miles away • <em className={styles.light}>Phase 2 enrolling</em>
              </small>
            </span>
          </div>

          <div className={styles.bubble} data-in={asked || undefined}>
            <p>Would these trials be more effective than my current treatment?</p>
          </div>

          <div className={styles.reply} data-in={replied || undefined}>
            <p>These two trials target patients with the same ESR1 changes as you. </p>
            <p>{"\u200b"}</p>
            <p>I am preparing a full research brief for you now:</p>
          </div>

          {/* Figma: 24, 841, 354 wide; padded 24 / 24 / 8, 32 above the buttons, 14 under the quote, 12 between steps. */}
          <div className={styles.brief} data-in={brief || undefined}>
            <div className={styles.researching}>
              <p className={styles.quote}>“Are these trials more effective than my current treatment?”</p>
              <ol className={styles.steps}>
                {["Getting your records ready", "Reading studies, guidelines and trial registries", "Checking what we found against your records", "Writing your report"].map((label, k) => (
                  <li key={label} data-state={stepState(k)}>
                    <i />
                    <span className={styles.stepCopy}>
                      <span>{label}</span>
                      {k === 1 && stepState(1) !== "waiting" && <span className={styles.stepNote}>{sources} sources read</span>}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <div className={styles.buttons} data-shown={ready || undefined}>
              <span className={styles.primary}>
                <span>Read your research brief</span>
              </span>
              <span className={styles.secondary}>
                <span>See how it was read</span>
              </span>
            </div>
          </div>
        </div>
        {/* A header that stays put: what scrolls up under it blurs and fades out well before it reaches the logo and the avatar. */}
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
        {/* Ask a follow-up: the chat bar, over a white fade, above the home indicator. */}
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
