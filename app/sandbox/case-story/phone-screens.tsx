"use client";

import { createContext, useContext, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import s from "./phone-screens.module.css";

/**
 * The phone in how it works: one chat, in the style built in Figma (2077:482), that grows a chapter with each step.
 *   Your case: Janet uploads her records; Healthier reads, organises and interprets them, calls out what stands out, and sums up a recent blood test, offering deep research.
 *   Your research: the deep research runs, and a research brief comes back.
 *   Your guidance: she asks what to tell her clinician; two questions, and the brief to share.
 * Coming to a step plays its chapter on from the last, as a chat would: the question typed into the bar and sent, a moment's typing, the reply streaming in a word at a time,
 * cards rising, steps working then done; the chat scrolls up as it fills. Going back a step takes the chat back to the end of that chapter.
 */

/** A run of words: its text, and its colour (blue, or dimmed grey), if not the line's own. */
type Part = [string, ("blue" | "dim")?];

/** Words, each its own span, numbered on so they stream in one after another. */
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

const row = (i: number) => ({ "data-row": "", style: { "--i": i } as CSSProperties });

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

/** What Janet sends: typed into the bar, then up as a blue bubble; any files attached go up with it. */
function Ask({ children, files }: { children: string; files?: [string, string][] }) {
  return (
    <div className={s.ask} data-beat="bubble">
      {files && (
        <div className={s.files}>
          {files.map(([name, meta]) => (
            <span key={name} className={s.file}>
              <i className={s.fileIcon}>PDF</i>
              <span>
                <b>{name}</b>
                <small>{meta}</small>
              </span>
            </span>
          ))}
        </div>
      )}
      <p className={s.bubble} data-say="">
        {children}
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={s.tail} src="/case-story/chat/tail.svg" alt="" />
    </div>
  );
}

/**
 * A button. One Janet taps (tap) shows it: a touch under her thumb, the press, and then what it's doing (busy) and, once done, that it's done (done).
 */
function Pill({ children, tone, tap }: { children: string; tone?: "light" | "blue"; tap?: { busy: string; done: string } }) {
  const className = `${s.pill} ${tone === "light" ? s.pillLight : tone === "blue" ? s.pillBlue : ""}`;
  if (!tap)
    return (
      <span className={className}>
        <span className={s.pillText}>{children}</span>
      </span>
    );
  return (
    <span className={`${className} ${s.pillTap}`} data-tap="">
      <span className={s.pillLabel} data-label="idle">
        <span className={s.pillText}>{children}</span>
      </span>
      <span className={s.pillLabel} data-label="busy">
        <i className={s.pillSpin} aria-hidden="true" />
        <span className={s.pillText}>{tap.busy}</span>
      </span>
      <span className={s.pillLabel} data-label="done">
        <i className={s.pillCheck} aria-hidden="true" />
        <span className={s.pillText}>{tap.done}</span>
      </span>
      <i className={s.touch} aria-hidden="true" />
    </span>
  );
}

/** Work under way: a title, then each step waiting, working, then done, in turn. A step can count up what it has read. */
function Working({ title, steps }: { title: string; steps: { text: string; read?: [number, string] }[] }) {
  return (
    // Not in a card: thinking traces, one after the other, each in as it starts (Caliper).
    <div className={s.trace} data-beat="research">
      <div className={s.researchTop}>
        <p className={`${s.quote} ${title.startsWith("“") ? s.hang : ""}`} {...row(0)}>
          {title}
        </p>
        <ul className={s.steps}>
          {steps.map(({ text, read }, k) => (
            <li key={k} data-step="waiting" data-read={read?.[0]} data-unit={read?.[1]} {...row(k + 1)}>
              <i className={s.stepIcon} aria-hidden="true" />
              <span>
                {text}
                {read && <small data-count="">0 {read[1]}</small>}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** A grey card: a heading and a date or count, then its rows. */
function Card({ head, aside, children }: { head: string; aside?: string; children: ReactNode }) {
  return (
    <div className={s.card} data-beat="card">
      <div className={s.cardHead} {...row(0)}>
        <b>{head}</b>
        {aside && <small>{aside}</small>}
      </div>
      <div className={s.cardBody}>{children}</div>
    </div>
  );
}

/**
 * Where she connects her records, before anything is said: hospitals by the record system each runs on, the systems themselves, or files.
 * The ones she picks (pick) are tapped in turn; then Continue, and it folds away as Healthier starts reading.
 */
/** Each a logo only, as a picker shows them (from each one's own site, or Wikimedia Commons). */
const SOURCES: { name: string; logo: string; pick?: true }[] = [
  // MyChart first, on its own: Epic's lockup without its "Created by Epic".
  { name: "MyChart", logo: "mychart-only.svg" },
  { name: "Fred Hutch Cancer Center", logo: "fredhutch.svg", pick: true },
  { name: "UW Medicine", logo: "uwmedicine.png", pick: true },
  { name: "Swedish", logo: "swedish.png" },
  { name: "Providence", logo: "providence.svg" },
  { name: "Kaiser Permanente", logo: "kp.svg" },
  { name: "Epic", logo: "epic.svg" },
  { name: "Oracle Health", logo: "oraclehealth.png" },
];

/** Whether the chat is laid out in full, on its own page, rather than playing in the phone. */
const Full = createContext(false);

/**
 * In the phone, a sheet up from the foot over the chat, its top still in sight behind it: the chapter holds only a marker of when it comes up.
 * Laid out in full, the sheet stands in the chapter where it comes.
 */
function Connect() {
  return useContext(Full) ? (
    <div className={s.sheetStill}>
      <ConnectSheet />
    </div>
  ) : (
    <i className={s.mark} data-beat="connect" aria-hidden="true" />
  );
}

function ConnectSheet() {
  return (
    <div className={s.connect}>
      <b className={s.connectTitle}>Connect your records</b>
      <span className={s.search}>
        <i aria-hidden="true" />
        Search hospitals, clinics or EHRs
      </span>
      <div className={s.tiles}>
        {SOURCES.map(({ name, logo, pick }) => (
          <span key={name} className={s.tile} data-pick={pick ? "" : undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/case-story/logos/${logo}`} alt={name} data-logo={logo.split(".")[0]} />
          </span>
        ))}
      </div>
      <span className={s.pillRow}>
        <Pill tone="blue" tap={{ busy: "Connecting…", done: "Connected" }}>
          Continue
        </Pill>
      </span>
    </div>
  );
}

/** Her three treatment options, each in two tones as the headlines: what kind of thing in blue, which one in black; what else there is to say beneath (Caliper). */
export const OPTIONS: [kind: string, which: string, more: string][] = [
  ["New trial:", "ETX‑636 in Seattle", "Targets ESR1 mutations like yours"],
  ["New trial:", "RGT‑490 in Los Angeles", "Targets ESR1 and PIK3CA changes together"],
  ["New treatment:", "Imlunestrant + abemaciclib", "For ESR1 mutations • FDA approved 14 days ago"],
];

/** What the brief found in her records, each with its source. */
// Condensed, each a line or so (Caliper).
export const FOUND = [
  "Your breast cancer is hormone receptor positive.",
  "It’s metastasized to your bones, but stable.",
  "There are changes in two genes, ESR1 and PIK3CA.",
];

/** A source cited, by number. */
const Cite = ({ n }: { n: number }) => <span className={s.cite}>{n}</span>;

/**
 * The research brief, opened over the chat once it's ready, filling the phone but for a strip at its top: what was found in her records, then her treatment options.
 * Laid out in full, it stands in the chapter where it comes; in the phone, the chapter holds only a marker of when it opens.
 */
function Brief() {
  return useContext(Full) ? (
    <div className={s.sheetStill}>
      <BriefSheet />
    </div>
  ) : (
    <i className={s.mark} data-beat="brief" aria-hidden="true" />
  );
}

function BriefSheet() {
  return (
    <div className={s.report}>
      {/* Its way out, top left (Caliper): an X in a soft circle. */}
      <span className={s.briefClose} aria-hidden="true" />
      <small className={s.kicker}>Research brief • Safety checked</small>
      <h3 className={s.headline}>
        <span className={s.blue}>Your research brief</span> on ESR1 and PIK3CA.
      </h3>
      <section className={s.reportFound}>
        <b>What we found:</b>
        {/* As points, ticked as the chat's are, each with its source (Caliper). */}
        <ul className={s.points}>
          {FOUND.map((text, k) => (
            <li key={k}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/case-story/chat/check.svg" alt="" />
              <span>
                {text}
                <Cite n={k + 1} />
              </span>
            </li>
          ))}
        </ul>
      </section>
      {/* No card round them here, the options as a section of the brief, as What we found is (Caliper). */}
      <div className={s.brief}>
        <b>New treatment options:</b>
        <ol>
          {OPTIONS.map(([kind, which, more], k) => (
            <li key={k}>
              <p>
                <span className={s.blue}>{kind}</span> {which}
              </p>
              <small>
                {more}
                <Cite n={4 + k} />
              </small>
            </li>
          ))}
        </ol>
        <p className={s.briefNote}>Only each trial’s study team can confirm whether you can join.</p>
      </div>
    </div>
  );
}

/** Where the brief is swiped back down, before she asks what to tell her clinician. */
const Dismiss = () => <i className={s.mark} data-beat="dismiss" aria-hidden="true" />;

/** A moment for Janet's thumb on a button: it presses, and the chat goes on. */
const Tap = () => <i className={s.tapBeat} data-beat="tap" aria-hidden="true" />;

const CHAPTERS: ReactNode[] = [
  // Your case: her records uploaded, read, and made sense of.
  <>
    <Connect />
    <Working
      title="Reading your records"
      steps={[{ text: "Reading Fred Hutch and UW Medicine", read: [223, "pages read"] }, { text: "Organizing your care timeline" }, { text: "Interpreting your results" }]}
    />
    <Headline parts={[["Based on your records,", "blue"], [" here’s what stands out:"]]} />
    {/* Not a card: three points under the headline, as its own (Caliper). */}
    <ul className={s.points} data-beat="card">
      {["Your bone metastases are stable", "No new growth or fractures on your Nov 10 scan", "No new chest or soft tissue complications"].map((text, k) => (
        <li key={k} {...row(k)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/case-story/chat/check.svg" alt="" />
          {text}
        </li>
      ))}
    </ul>
    <Card head="Dec. 2 blood test">
      <dl className={s.lab}>
        {[
          ["ESR1 mutation", "Detected", true],
          ["PIK3CA mutation", "Detected", true],
          ["CA 15-3", "Stable", false],
        ].map(([name, result, flag], k) => (
          <div key={name as string} {...row(k + 1)}>
            <dt>{name}</dt>
            <dd className={flag ? s.flag : undefined}>{result}</dd>
          </div>
        ))}
      </dl>
      <p className={s.labNote} {...row(4)}>
        Two gene changes showed up in your blood. They can change which treatments work best for you.
      </p>
      <span className={s.pillRow} {...row(5)}>
        <Pill tone="blue" tap={{ busy: "Researching…", done: "Research complete" }}>
          Run deep research
        </Pill>
      </span>
    </Card>
  </>,

  // Your research: the deep research runs, and a brief comes back.
  <>
    <Tap />
    <Working
      title="“What do my ESR1 and PIK3CA changes mean for my treatment?”"
      steps={[
        { text: "Getting your records ready" },
        { text: "Reading studies, guidelines and trial registries", read: [2847, "sources read"] },
        { text: "Cross referencing your records" },
        { text: "Writing your research brief" },
      ]}
    />
    <Headline parts={[["Your research brief is ready.", "blue"], [" Here’s what we found."]]} />
    <div className={`${s.card} ${s.brief}`} data-beat="card">
      <small className={s.kicker} {...row(0)}>
        Research brief • ESR1 &amp; PIK3CA
      </small>
      <b {...row(1)}>Your treatment options</b>
      {/* The options themselves are in the brief, which opens over the chat; here, what it holds. */}
      <p className={s.briefNote} {...row(2)}>
        2 trials and 1 new treatment, each checked against your records.
      </p>
      <span className={s.pillRow} {...row(3)}>
        <Pill>Read your research brief</Pill>
      </span>
    </div>
    <Brief />
  </>,

  // Your guidance: the brief swiped down, and what to tell her clinician.
  <>
    <Dismiss />
    <Ask>What should I tell my clinician?</Ask>
    <Said reply paras={[[["Bring these two questions", "dim"], [" to your next visit:"]]]} />
    <div className={s.questions} data-beat="card">
      {["Should I switch to imlunestrant plus abemaciclib now that ESR1 has shown up in my blood?", "Am I eligible for the ETX‑636 or RGT‑490 trials?"].map((question, k) => (
        <div key={k} className={s.question} {...row(k)}>
          <span className={s.count}>{k + 1}</span>
          <p>{question}</p>
        </div>
      ))}
    </div>
    <div className={`${s.card} ${s.share}`} data-beat="card">
      <p className={s.quote} {...row(0)}>
        Share your research brief with your clinician
      </p>
      <small {...row(1)}>They’ll get the brief, its sources, and your two questions.</small>
      <span className={s.pillRow} {...row(2)}>
        <Pill tone="blue">Share with your clinician</Pill>
      </span>
    </div>
  </>,
];

/** How long each beat takes before the next begins, in ms. */
const WORD = 32;
const TYPING = 950;
const STEP = 750;

/** The chat's screen: status bar, head, the chat itself, the bar along the foot. Laid out in full, it is all one tall screen, nothing clipped. */
function ChatScreen({ full = false }: { full?: boolean }) {
  return (
  <Full.Provider value={full}>
  <div className={s.screen} data-on="">
    <i className={s.island} aria-hidden="true" />
    {/* The status bar in its two halves, the time and the battery, each smaller and further in from its side (Caliper). */}
    <i className={`${s.status} ${s.statusTime}`} aria-hidden="true" />
    <i className={`${s.status} ${s.statusIcons}`} aria-hidden="true" />
    <div className={s.head} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={s.back} src="/case-story/chat/back.svg" alt="" />
      <span className={s.avatar}>JM</span>
    </div>
    <div className={s.scroller}>
      <div className={s.content} data-content="">
        {CHAPTERS.map((chapter, k) => (
          <div key={k} className={s.chapter} data-chapter={k} data-label={TABS[k]}>
            {chapter}
          </div>
        ))}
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
    {/* Connecting her records: a sheet up from the foot, over the chat, the chat dimmed behind it. */}
    {!full && (
      <div className={s.sheet} data-sheet="connect" aria-hidden="true">
        <i className={s.sheetDim} />
        <div className={s.sheetPanel}>
          <ConnectSheet />
        </div>
      </div>
    )}
    {/* The research brief: a sheet nearly the phone's height, over the chat, swiped down when she's read it. */}
    {!full && (
      <div className={s.sheet} data-sheet="brief" aria-hidden="true">
        <i className={s.sheetDim} />
        <div className={`${s.sheetPanel} ${s.sheetTall}`}>
          <BriefSheet />
        </div>
      </div>
    )}
    <i className={s.home} aria-hidden="true" />
  </div>
  </Full.Provider>
  );
}

const ALL_SAID = "The Healthier app, one chat: Janet connects her records from Fred Hutch and UW Medicine; Healthier reads them, calls out what stands out, and flags two gene changes in a recent blood test. Deep research runs and returns a research brief on her treatment options. She asks what to tell her clinician: two questions, and the brief to share.";

/** The whole chat on one page, every chapter said and every step done: to read and adjust it all at once. What's changed here is changed in the phone. */
export function PhoneChatPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current!;
    for (const beat of root.querySelectorAll<HTMLElement>("[data-beat]")) beat.setAttribute("data-in", "");
    for (const step of root.querySelectorAll<HTMLElement>("[data-step]")) step.dataset.step = "done";
    for (const tile of root.querySelectorAll<HTMLElement>("[data-pick]")) tile.setAttribute("data-picked", "");
    for (const sheet of root.querySelectorAll<HTMLElement>(`.${s.connect}`)) sheet.setAttribute("data-ready", "");
    for (const count of root.querySelectorAll<HTMLElement>("[data-count]")) {
      const step = count.closest<HTMLElement>("[data-unit]")!;
      count.textContent = `${Number(step.dataset.read).toLocaleString("en-US")} ${step.dataset.unit}`;
    }
  }, []);
  return (
    <main className={s.page}>
      <div ref={rootRef} className={`${s.screens} ${s.full}`} role="img" aria-label={ALL_SAID}>
        <ChatScreen full />
      </div>
    </main>
  );
}

export default function PhoneScreens() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current!;
    const scroller = root.querySelector<HTMLElement>(`.${s.scroller}`)!;
    const content = root.querySelector<HTMLElement>("[data-content]")!;
    const draft = root.querySelector<HTMLElement>("[data-draft]")!;
    const sheet = root.querySelector<HTMLElement>("[data-sheet='connect']")!;
    const brief = root.querySelector<HTMLElement>("[data-sheet='brief']")!;
    const chapters = [...root.querySelectorAll<HTMLElement>("[data-chapter]")];
    let timers: number[] = [];
    let tickers: number[] = [];
    let active = -2;
    let shown = -1;
    let lifted = 0;
    let frame = 0;

    const stop = () => {
      for (const t of timers) clearTimeout(t);
      for (const t of tickers) clearInterval(t);
      timers = [];
      tickers = [];
      draft.textContent = "";
    };
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    /**
     * The bars on the step's two cards beside the phone ([data-progress="step-card"]): each shown as its part of the chapter starts, filling over ms after delay, and gone once full.
     * Set at once (a chapter simply put there, or set back), they're simply not there.
     */
    const bar = (k: number, c: number, ms = 0, delay = 0) => {
      const el = document.querySelector<HTMLElement>(`[data-progress="${k}-${c}"]`);
      if (!el) return;
      const track = el.parentElement!;
      el.style.transition = "none";
      el.style.transform = "scaleX(0)";
      track.removeAttribute("data-on");
      if (!ms) return;
      void el.offsetWidth;
      at(delay, () => {
        track.setAttribute("data-on", "");
        el.style.transition = `transform ${ms}ms linear`;
        el.style.transform = "scaleX(1)";
      });
      at(delay + ms + 250, () => track.removeAttribute("data-on"));
    };
    const bars = (k: number) => [0, 1].forEach((c) => bar(k, c));
    const beatsOf = (k: number) => [...chapters[k].querySelectorAll<HTMLElement>("[data-beat]")];
    /** The buttons a chapter presses: the last chapter's, if it opens with a tap. */
    const tappedBy = (k: number) =>
      k > 0 && chapters[k].querySelector("[data-beat='tap']") ? [...chapters[k - 1].querySelectorAll<HTMLElement>("[data-tap]")] : [];
    /** What folds away once it has done its work: the thinking traces. */
    const FOLDS = "[data-beat='research']";
    /** The sheet down and as it was, nothing picked: at once (no slide) when a chapter is simply set back or put there. */
    const setSheet = (el: HTMLElement, open: boolean, instant = false) => {
      const parts = [el, ...el.querySelectorAll<HTMLElement>("*")].filter((n) => n.matches(`.${s.sheetDim}, .${s.sheetPanel}`));
      if (instant) for (const n of parts) n.style.transition = "none";
      el.toggleAttribute("data-open", open);
      el.removeAttribute("data-drag");
      if (instant) {
        void el.offsetHeight;
        for (const n of parts) n.style.transition = "";
      }
    };
    const closeSheet = (instant = false) => setSheet(sheet, false, instant);
    const resetSheet = () => {
      sheet.querySelector(`.${s.connect}`)!.removeAttribute("data-ready");
      for (const tile of sheet.querySelectorAll<HTMLElement>("[data-pick]")) tile.removeAttribute("data-picked"), tile.removeAttribute("data-press");
      for (const pill of sheet.querySelectorAll<HTMLElement>("[data-tap]")) pill.removeAttribute("data-pressed");
    };

    // The chat lifted so the newest is in view above the bar.
    const lift = (px: number, instant = false) => {
      lifted = Math.max(0, px);
      if (instant) content.style.transition = "none";
      content.style.transform = lifted ? `translateY(${-lifted}px)` : "";
      if (instant) {
        void content.offsetHeight;
        content.style.transition = "";
      }
    };
    const need = (beat: HTMLElement) => beat.offsetTop + beat.offsetHeight + parseFloat(getComputedStyle(content).paddingBottom) - scroller.clientHeight;
    const follow = (beat: HTMLElement) => {
      if (need(beat) > lifted) lift(need(beat));
    };
    const endOf = (k: number) => {
      // The last that takes room in the chat: not a tap, nor a marker of a sheet.
      const last = beatsOf(k).filter((beat) => !["tap", "connect", "brief", "dismiss"].includes(beat.dataset.beat!)).at(-1);
      return last ? need(last) : 0;
    };

    /**
     * The thinking traces go once the results they led to come in (Caliper): folded away, and the chat lowered by as much so nothing is left blank under it.
     * Instantly when a chapter is simply put there.
     */
    const away = (trace: HTMLElement, instant = false) => {
      if (trace.hasAttribute("data-gone")) return;
      const gap = parseFloat(getComputedStyle(content).rowGap) || 0;
      const fold = trace.offsetHeight + gap;
      trace.style.transition = instant ? "none" : "";
      trace.style.height = `${trace.offsetHeight}px`;
      void trace.offsetHeight;
      trace.setAttribute("data-gone", "");
      trace.style.height = "0px";
      trace.style.marginBottom = `${-gap}px`;
      if (instant) {
        void trace.offsetHeight;
        trace.style.transition = "";
      }
      lift(lifted - fold, instant);
    };
    const back = (trace: HTMLElement) => {
      trace.removeAttribute("data-gone");
      for (const key of ["height", "marginBottom", "transition"] as const) trace.style[key] = "";
    };

    /** A chapter not yet said. */
    const hide = (k: number) => {
      for (const beat of beatsOf(k)) beat.removeAttribute("data-in"), beat.removeAttribute("data-typing");
      for (const trace of chapters[k].querySelectorAll<HTMLElement>(FOLDS)) back(trace);
      // The sheet down, nothing picked yet, Continue not yet pressed.
      if (chapters[k].querySelector("[data-beat='connect']")) {
        closeSheet(true);
        resetSheet();
      }
      // The brief not yet open, if this chapter opens it; open again, if this chapter is where it was swiped away (whatever came before it put back as it was).
      if (chapters[k].querySelector("[data-beat='brief']")) setSheet(brief, false, true);
      for (const step of chapters[k].querySelectorAll<HTMLElement>("[data-step]")) step.dataset.step = "waiting";
      for (const count of chapters[k].querySelectorAll<HTMLElement>("[data-count]")) count.textContent = `0 ${count.closest<HTMLElement>("[data-unit]")!.dataset.unit}`;
      // Its button not yet pressed, if this chapter is where it's pressed.
      for (const pill of tappedBy(k)) pill.removeAttribute("data-pressed");
    };

    /** A chapter all said, at once. */
    const showNow = (k: number) => {
      for (const pill of tappedBy(k)) pill.dataset.pressed = "done";
      for (const beat of beatsOf(k)) beat.setAttribute("data-in", ""), beat.removeAttribute("data-typing");
      for (const trace of chapters[k].querySelectorAll<HTMLElement>(FOLDS)) away(trace, true);
      if (chapters[k].querySelector("[data-beat='connect']")) closeSheet(true);
      if (chapters[k].querySelector("[data-beat='brief']")) setSheet(brief, true, true);
      if (chapters[k].querySelector("[data-beat='dismiss']")) setSheet(brief, false, true);
      for (const step of chapters[k].querySelectorAll<HTMLElement>("[data-step]")) step.dataset.step = "done";
      for (const count of chapters[k].querySelectorAll<HTMLElement>("[data-count]")) {
        const step = count.closest<HTMLElement>("[data-unit]")!;
        count.textContent = `${Number(step.dataset.read).toLocaleString("en-US")} ${step.dataset.unit}`;
      }
    };

    /** A chapter said as a chat says it, beat after beat. */
    const play = (k: number) => {
      const show = (beat: HTMLElement) => {
        beat.setAttribute("data-in", "");
        follow(beat);
      };
      let t = 350;
      // Where the chapter's first card gives way to its second: once the sheet is down or the research done, or else before its last beat.
      let split = 0;
      const beats = beatsOf(k);
      beats.forEach((beat, n) => {
        if (n === beats.length - 1 && !split) split = t;
        const kind = beat.dataset.beat;
        const said = beat.querySelectorAll("[data-w]").length;
        const rows = beat.querySelectorAll("[data-row]").length;
        if (kind === "brief") {
          // Up over the chat, a beat after the card that says it's ready.
          t += 500;
          at(t, () => {
            beat.setAttribute("data-in", "");
            setSheet(brief, true);
          });
          t += 600;
        } else if (kind === "dismiss") {
          // Taken by its top and drawn down a little, then let go: it goes down the way it came.
          at(t, () => brief.setAttribute("data-drag", ""));
          t += 260;
          at(t, () => setSheet(brief, false));
          t += 650;
        } else if (kind === "connect") {
          // The sheet up from the foot, then each of hers tapped in turn (a press, then ticked), Continue pressed and at work a moment, then the sheet down.
          const picks = [...sheet.querySelectorAll<HTMLElement>("[data-pick]")];
          const next = sheet.querySelector<HTMLElement>("[data-tap]");
          const body = sheet.querySelector<HTMLElement>(`.${s.connect}`)!;
          at(t, () => {
            resetSheet();
            sheet.setAttribute("data-open", "");
            beat.setAttribute("data-in", "");
          });
          t += 500 + 700;
          for (const tile of picks) {
            at(t, () => tile.setAttribute("data-press", ""));
            at(t + 140, () => {
              tile.removeAttribute("data-press");
              tile.setAttribute("data-picked", "");
              body.setAttribute("data-ready", "");
            });
            t += 750;
          }
          if (next) {
            t += 150;
            at(t, () => (next.dataset.pressed = "down"));
            at(t + 180, () => (next.dataset.pressed = "busy"));
            t += 1200;
            at(t, () => (next.dataset.pressed = "done"));
            t += 600;
          }
          at(t, () => closeSheet());
          t += 450;
        } else if (kind === "tap") {
          // The button the last chapter ended on: touched, held a moment, let go; then it's at work until the research it started is done.
          for (const pill of tappedBy(k)) {
            at(t, () => (pill.dataset.pressed = "down"));
            at(t + 180, () => (pill.dataset.pressed = "busy"));
          }
          t += 700;
        } else if (kind === "words") {
          at(t, () => show(beat));
          t += said * WORD + 250;
        } else if (kind === "card") {
          at(t, () => show(beat));
          t += 450 + rows * 110;
        } else if (kind === "bubble") {
          // Typed into the chat bar first, a letter at a time, then sent up into the chat with anything attached.
          const text = beat.querySelector("[data-say]")?.textContent ?? "";
          const per = Math.min(34, 1300 / Math.max(1, text.length));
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
          t += 750;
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
          // Each step working, then done, in turn; a step that reads counts up as it goes.
          for (const step of beat.querySelectorAll<HTMLElement>("[data-step]")) {
            const count = step.querySelector<HTMLElement>("[data-count]");
            const long = count ? STEP * 2.4 : STEP;
            at(t, () => {
              step.dataset.step = "working";
              if (!count) return;
              const total = Number(step.dataset.read);
              const from = performance.now();
              const ticker = window.setInterval(() => {
                const p = Math.min(1, (performance.now() - from) / (long - 100));
                count.textContent = `${Math.round(total * (1 - (1 - p) ** 2)).toLocaleString("en-US")} ${step.dataset.unit}`;
                if (p >= 1) clearInterval(ticker);
              }, 40);
              tickers.push(ticker);
            });
            t += long;
            at(t, () => (step.dataset.step = "done"));
          }
          t += 450;
          at(t, () => {
            away(beat);
            for (const pill of tappedBy(k)) pill.dataset.pressed = "done";
          });
          t += 350;
        }
        if (!split && (kind === "connect" || kind === "research")) split = t;
      });
      bar(k, 0, split, 0);
      bar(k, 1, t - split, split);
    };

    /** To a step: on from where the chat was, or back to the end of that step's chapter. */
    const go = (k: number) => {
      stop();
      if (k < 0) {
        chapters.forEach((_, c) => {
          hide(c);
          bars(c);
        });
        lift(0, true);
        shown = -1;
        return;
      }
      if (k > shown) {
        // Anything before it all said (finishing a chapter cut short), then this one played, or simply there for those who would rather nothing moved.
        for (let c = 0; c < k; c++) {
          showNow(c);
          bars(c);
        }
        for (let c = k + 1; c < chapters.length; c++) bars(c);
        lift(k > 0 ? endOf(k - 1) : 0);
        // Reduced motion plays it too, gentler: its styles take out every rise, slide and glide, and leave the fades.
        play(k);
      } else {
        for (let c = chapters.length - 1; c > k; c--) {
          hide(c);
          bars(c);
        }
        for (let c = 0; c <= k; c++) {
          showNow(c);
          bars(c);
        }
        lift(endOf(k));
      }
      shown = k;
    };

    const tick = () => {
      frame = requestAnimationFrame(tick);
      const h = innerHeight;
      const steps = [...document.querySelectorAll<HTMLElement>("[data-how-step]")];
      if (!steps.length) return;
      // The step across the middle of the screen; nothing plays until how it works is halfway in.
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
      go(now);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      stop();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className={s.screens}
      role="img"
      aria-label={ALL_SAID}
    >
      <ChatScreen />
    </div>
  );
}

const TABS = ["Your case", "Your research", "Your guidance"];

/** Under the phone: a chapter to each step, the one showing marked; choosing one scrolls to its step. */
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
