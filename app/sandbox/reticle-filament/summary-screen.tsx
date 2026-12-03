import { useEffect, useLayoutEffect, useRef, useState, type Ref } from "react";
import base from "./reticle-orbs.module.css";
import styles from "./conversation.module.css";
import own from "./summary.module.css";

/**
 * The phone's Summary view, after the designer's mock: Janet's final infusion is a week off; the
 * takeaways of her last PET/CT scan, checked off one by one (the orbs read it first); she asks when
 * her next scan is; and a quick look at her care plan. Drawn at 402 by 874, on the conversation's
 * header, type and chat bar, and scrolled to keep the newest in view.
 */
const SCRIPT = [
  { id: "intro", seconds: 2.6, step: -1 },
  { id: "s0", seconds: 1.8, step: 0 },
  { id: "s1", seconds: 1.8, step: 1 },
  { id: "s2", seconds: 1.8, step: 2 },
  { id: "scan", seconds: 3.4, step: 3 },
  { id: "ask", seconds: 4.2, step: -1 },
  { id: "plan", seconds: 6, step: -1 },
] as const;
type Part = (typeof SCRIPT)[number]["id"];
const SEARCHES = 3;
const READING = ["Reading your PET/CT scan", "Comparing with your last scan", "Checking against your care plan"];
const TAKEAWAYS = ["Your bone metastases are stable", "no new growth or fractures.", "no new chest or soft tissue complications"];
const PLAN = [
  { label: "Blood test", note: "14 days ago", state: "past" },
  { label: "Today", note: "", state: "now" },
  { label: "Infusion", note: "in 7 days", state: "next" },
  { label: "CT Scan", note: "in 14 days", state: "next" },
] as const;
const CHAT_TOP = 874 - 31 - 54;
const index = (id: Part) => SCRIPT.findIndex((s) => s.id === id);

export default function SummaryScreen({ ref, onStep, onDone }: { ref: Ref<HTMLDivElement>; onStep?: (step: number, steps: number) => void; onDone?: () => void }) {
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
  const reading = at.part >= index("s0") && at.part <= index("s2");
  const scan = past("scan", 0.1);
  const checked = (k: number) => past("scan", 0.5 + k * 0.45);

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
    <div ref={ref} className={`${base.device} ${base.screen}`} aria-label="The Healthier app: a summary of Janet's case, her last scan and her care plan" role="img">
      <div className={`${base.app} ${styles.app}`} key={at.round}>
        <div className={styles.canvas} ref={canvasRef} style={{ transform: `translateY(${-scrolled}px)` }}>
          <div className={styles.opening}>
            <div className={styles.lead} data-in={past("intro", 0.2) || undefined}>
              <p className={styles.date}>
                <i />
                <span>Tuesday, Nov 10</span>
              </p>
              <h2 className={styles.title}>Janet, your final infusion is in a week.</h2>
            </div>
            <div className={`${styles.copy} ${own.copy}`} data-in={past("intro", 1) || undefined}>
              <p>
                <span className={styles.muted}>Your previous screening shows</span> your treatment is progressing as expected.
              </p>
              <p data-later={!past("intro", 1.8) || undefined} className={styles.muted}>
                Here are the key takeaways from your last CT scan:
              </p>
            </div>
          </div>

          {/* Reading the scan, while the orbs search: in the card's place, until it comes. */}
          <p className={`${styles.looking} ${own.looking}`} data-in={reading || undefined}>
            <i className={styles.spinner} />
            <span key={at.part} className={styles.shimmer}>
              {READING[Math.max(0, Math.min(2, at.part - index("s0")))]}…
            </span>
          </p>

          {/* PET/CT Scan: 354 wide at 24, 402; padded 24 / 24 / 8; 14 under the title, the takeaways 12 apart, 22 above the button. */}
          <div className={`${styles.brief} ${own.scan}`} data-in={scan || undefined}>
            <div className={styles.researching}>
              <p className={own.scanTitle}>
                <span>PET/CT Scan:</span>
                <span className={own.when}>Nov 10</span>
              </p>
              <ol className={styles.steps}>
                {TAKEAWAYS.map((line, k) => (
                  <li key={line} data-state={checked(k) ? "done" : "waiting"}>
                    <i />
                    <span className={styles.stepCopy}>
                      <span>{line}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <div className={styles.buttons} data-shown={checked(2) || undefined}>
              <span className={styles.primary}>
                <span>See your full scan report</span>
              </span>
            </div>
          </div>

          <div className={`${styles.bubble} ${own.bubble}`} data-in={past("ask") || undefined}>
            <p>When is my next CT scan?</p>
          </div>

          <div className={`${styles.reply} ${own.reply}`} data-in={past("ask", 1) || undefined}>
            <p className={styles.muted}>You’re due for your scan next in 2 weeks.</p>
            <p>Here is a quick look at your care plan:</p>
          </div>

          {/* The care plan: 354 by 198 at 24, 757, a hairline round it; the timeline 53 down, its stops 89 apart; the button 8 in. */}
          <div className={own.plan} data-in={past("plan") || undefined}>
            <ol className={own.timeline}>
              {PLAN.map((stop, k) => (
                <li key={stop.label} data-state={stop.state} data-lit={past("plan", 0.3 + k * 0.3) || undefined}>
                  <i />
                  <b>{stop.label}</b>
                  {stop.note && <small>{stop.note}</small>}
                </li>
              ))}
            </ol>
            <span className={`${styles.primary} ${own.planButton}`} data-shown={past("plan", 1.6) || undefined}>
              <span>See your full case summary</span>
            </span>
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
