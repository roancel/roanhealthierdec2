"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { createDialRoot } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import { mountReticleControls } from "./controls";
import { DIAL_LABELS } from "./dial-motion";
import { applyInstance, captureInstance, INSTANCES, loadSavedInstances, storeSavedInstances, type Instance } from "./instances";
import { entranceFrames } from "./entrance";
import { createOrbs } from "./orbs";
import PhoneScreen from "./phone-screen";
import ConversationScreen from "./conversation-screen";
import SummaryScreen from "./summary-screen";
import ResearchUpdateScreen from "./research-screen";
import Sections, { Understand } from "./sections";
import { SHEET } from "./sheet-size";
import styles from "./reticle-orbs.module.css";

/** The window the sheet is drawn for; it bleeds past the edges a little. */
const WINDOW = { width: 1740, height: 1080 };
const FONTS = ['400 17px "ABC Diatype"', '500 40px "ABC Diatype"', '700 17px "ABC Diatype"', '400 11px "ABC Diatype Mono"', '500 11px "ABC Diatype Mono"'];

type Theme = "dark" | "light";

/** The phone's three views, in order. */
const PHONE_VIEWS = ["Guidance", "Summary", "Research"] as const;
/** An icon for each: a compass for guidance, a page of lines for the summary, a magnifier for research. */
const VIEW_ICONS: Record<(typeof PHONE_VIEWS)[number], string> = {
  Guidance: "M8 1.75a6.25 6.25 0 1 0 0 12.5a6.25 6.25 0 1 0 0-12.5z M10.6 5.4 9.2 9.2 5.4 10.6 6.8 6.8z",
  Summary: "M4 1.75h8a.75.75 0 0 1 .75.75v11a.75.75 0 0 1-.75.75H4a.75.75 0 0 1-.75-.75v-11A.75.75 0 0 1 4 1.75z M5.75 5.25h4.5 M5.75 8h4.5 M5.75 10.75h2.75",
  Research: "M7 2.25a4.75 4.75 0 1 0 0 9.5a4.75 4.75 0 1 0 0-9.5z M10.4 10.4 13.75 13.75",
};

export default function ReticleView({ sheet }: { sheet: ReactNode }) {
  const stageRef = useRef<HTMLElement>(null);
  const floorRef = useRef<HTMLDivElement>(null);
  const planeRef = useRef<HTMLDivElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const deviceRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const vizRef = useRef<SVGSVGElement>(null);
  const patchesRef = useRef<SVGSVGElement>(null);
  const tracesRef = useRef<SVGSVGElement>(null);
  const topRef = useRef<HTMLCanvasElement>(null);
  // Where the phone has got to, for the orbs, whenever they are ready.
  const orbsRef = useRef<ReturnType<typeof createOrbs>>(null);
  const stepRef = useRef<[number, number]>([-1, 1]);
  const onStep = (step: number, steps: number) => {
    stepRef.current = [step, steps];
    orbsRef.current?.cue(step, steps);
  };

  // Instances: whole orb setups we are working on, tabbed through in the bar (← / → too); earlier ones, and any saved from the panels, in the archive.
  const dialsRef = useRef<ReturnType<typeof mountReticleControls>>(null);
  const [saved, setSaved] = useState<Instance[]>([]);
  // Opens on the first instance in the bar (not one in the archive).
  const [current, setCurrent] = useState(Math.max(0, INSTANCES.findIndex((i) => !i.archived)));
  const [archiveOpen, setArchiveOpen] = useState(false);
  // What the phone shows.
  const [app, setApp] = useState("Research");
  /** Which hero: the phone, or the orb on its dial. */
  const [heroKind, setHeroKind] = useState("Phone");
  /** The page behind the hero: paper, or dusk. */
  const [tone, setTone] = useState("Paper");
  const toneRef = useRef("Paper");
  /** Which of the phone's three views is shown: Guidance (the blood test conversation), Summary (Janet's case) or Research (new ESR1 research). */
  const [phoneView, setPhoneView] = useState<(typeof PHONE_VIEWS)[number]>("Guidance");
  /** The views play one after another: once one has played through, the next. */
  const nextView = () => setPhoneView((view) => (toneRef.current === "Dusk" ? "Guidance" : PHONE_VIEWS[(PHONE_VIEWS.indexOf(view) + 1) % PHONE_VIEWS.length]));
  // A new screen in the phone takes its scale too: drawn at the size of the phone it was sketched on.
  useLayoutEffect(() => {
    const device = deviceRef.current;
    if (device && screenRef.current) screenRef.current.style.setProperty("--s", String(device.offsetHeight / 874));
  }, [app, phoneView]);
  // Tools hidden: no bar, no panels, no preview; just the page, as it would be seen.
  const [toolsHidden, setToolsHidden] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    if (toolsHidden) root.dataset.capture = "1";
    else delete root.dataset.capture;
    const panels = document.querySelector<HTMLElement>(".dialkit-root");
    if (panels) panels.style.display = toolsHidden ? "none" : "";
  }, [toolsHidden]);
  const all = [...INSTANCES, ...saved];
  const shown = all.map((instance, index) => ({ instance, index })).filter(({ instance }) => !instance.archived);
  const archived = all.map((instance, index) => ({ instance, index })).filter(({ instance }) => instance.archived);
  const pick = (index: number) => {
    setCurrent(index);
    if (dialsRef.current && all[index]) applyInstance(dialsRef.current, all[index]);
  };
  const step = (by: number) => {
    const at = shown.findIndex(({ index }) => index === current);
    pick(shown[((at < 0 ? 0 : at + by) + shown.length) % shown.length].index);
  };
  const saveCurrent = () => {
    if (!dialsRef.current) return;
    const list = [...saved, captureInstance(dialsRef.current, `Saved ${saved.length + 1}`)];
    setSaved(list);
    storeSavedInstances(list);
    setCurrent(INSTANCES.length + list.length - 1);
    setArchiveOpen(true);
  };
  const removeSaved = (index: number) => {
    const list = saved.filter((_, i) => i !== index);
    setSaved(list);
    storeSavedInstances(list);
    if (current >= INSTANCES.length + index) setCurrent(Math.max(0, current - 1));
  };
  const moveRef = useRef(step);
  useEffect(() => {
    moveRef.current = step;
  });
  useEffect(() => {
    // After hydrating: the server has no saved instances to draw.
    const frame = requestAnimationFrame(() => setSaved(loadSavedInstances()));
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]")) return;
      const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (by) moveRef.current(by);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const [theme, setTheme] = useState<Theme>("dark");
  const themeRef = useRef<Theme>("dark");

  useEffect(() => {
    const stage = stageRef.current!;
    const plane = planeRef.current!;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let running: Animation[] = [];
    let live = true;
    let ready = false;

    const play = () => {
      if (!ready) return;
      for (const animation of running) animation.cancel();
      running = [];
      stage.dataset.ready = "true";
      orbs?.enter(still.matches ? 0 : entrance.values.hold + entrance.values.seconds * 0.22);
      if (still.matches) return;
      const e = entrance.values;
      const ms = 1000;
      const total = e.hold + e.seconds;
      const run = (element: Element, frames: Keyframe[], delay: number, seconds: number, easing: string) => {
        running.push(element.animate(frames, { delay: delay * ms, duration: seconds * ms, easing, fill: "backwards" }));
      };

      run(plane, entranceFrames(e), 0, total, "linear");
      run(plane, [{ opacity: 0 }, { opacity: shades().opacity }], 0, Math.min(e.fadeIn, total), "ease-out");
      run(fadeRef.current!, [{ opacity: 0 }, { opacity: 1 }], e.hold + e.seconds * 0.04, e.seconds * 0.3, "ease-in-out");
      [...heroRef.current!.children].forEach((child) => {
        const opacity = getComputedStyle(child).opacity;
        run(child, [{ opacity: 0 }, { opacity }], e.hold + e.seconds * 0.14, e.seconds * 0.35, "cubic-bezier(0.2, 0.7, 0.2, 1)");
      });
    };

    const isDay = () => themeRef.current === "light";
    const shades = () => (isDay() ? day.values : page.values);
    const dials = mountReticleControls(() => play());
    dialsRef.current = dials;
    // Starts on the first instance.
    applyInstance(dials, INSTANCES.find((i) => !i.archived) ?? INSTANCES[0]);
    const { appearance, entrance, page, day } = dials;
    const readMode = () => {
      themeRef.current = appearance.values.lightMode ? "light" : "dark";
      setTheme(themeRef.current);
    };
    readMode();
    // After the panels: a root that sees the first one arrive alone opens itself.
    const dialRoot = createDialRoot({ versions: "menu", theme: themeRef.current, defaultOpen: false });

    let orbs: ReturnType<typeof createOrbs> = null;
    const arrange = () => {
      const { clientWidth: w, clientHeight: h } = stage;
      if (!w || !h) return;
      plane.style.zoom = String(Math.max(w / WINDOW.width, h / WINDOW.height) * page.values.size);
      const c = shades();
      const { fadeFrom, fadeTo } = page.values;
      const panels = document.querySelector<HTMLElement>(".dialkit-root");
      if (panels) panels.dataset.theme = themeRef.current;
      plane.style.opacity = String(c.opacity);
      for (const [name, value] of [["--text", c.charts], ["--diagram", c.charts], ["--accent", c.accent], ["--second", c.charts], ["--paper", c.page]]) plane.style.setProperty(name, value);
      // Dusk: the slate-blue gradient down the page (the shader paints the same under the orbs), its colours for the header to take up.
      const dusk = dialsRef.current?.screen.values.background === "Dusk";
      const d = dialsRef.current?.dusk.values;
      const top = String(d?.top ?? "");
      const fadeAt = Number(d?.fadeAt ?? 1);
      stage.style.background = dusk && d ? `linear-gradient(${180 + Number(d.angle)}deg, ${d.top} 0%, ${d.middle} ${Number(d.middleAt) * fadeAt * 100}%, ${d.bottom} ${fadeAt * 100}%, ${dialsRef.current?.day.values.page ?? "#f7f7f5"} 100%)` : c.page;
      stage.style.setProperty("--dusk-top", top);
      orbs?.resize();
      // Centred, the headline is above: the page fades out upward instead of to the left.
      fadeRef.current!.style.background = dusk ? "none" : stage.dataset.layout === "centered" ? `linear-gradient(180deg, ${c.page} 30%, transparent 62%)` : `linear-gradient(90deg, ${c.page} ${fadeFrom * 100}%, transparent ${fadeTo * 100}%)`;
      deviceRef.current!.style.background = c.phone;
      // The app is drawn at the size of the phone it was sketched on.
      screenRef.current!.style.setProperty("--s", String(deviceRef.current!.offsetHeight / 874));
    };
    const observer = new ResizeObserver(arrange);
    observer.observe(stage);
    // The hero orb takes the phone's place: the phone, and its chat, go.
    const showPhone = () => {
      const centered = dials.heroOrb.values.show && dials.heroOrb.values.layout === "Centered";
      if ((stage.dataset.layout === "centered") !== centered) {
        if (centered) stage.dataset.layout = "centered";
        else delete stage.dataset.layout;
        arrange();
      }
      const hidden = dials.heroOrb.values.show && !dials.heroOrb.values.phone ? "hidden" : "";
      deviceRef.current!.style.visibility = hidden;
      screenRef.current!.style.visibility = hidden;
    };
    showPhone();
    const readApp = () => {
      setApp(String(dials.screen.values.app));
      setHeroKind(String(dials.screen.values.hero));
      const nextTone = String(dials.screen.values.background);
      setTone(nextTone);
      toneRef.current = nextTone;
      // Dusk keeps to the first view.
      if (nextTone === "Dusk") setPhoneView("Guidance");
    };
    readApp();
    // The header's strip shows once the page has scrolled.
    const onScroll = () => {
      if (window.scrollY > 8) stage.dataset.scrolled = "";
      else delete stage.dataset.scrolled;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    const subscriptions = [() => window.removeEventListener("scroll", onScroll), dials.screen.subscribe(readApp), dials.screen.subscribe(() => {
      arrange();
      // Once the tone is on the page (Dusk has a smaller phone), measure again.
      requestAnimationFrame(() => requestAnimationFrame(arrange));
    }), dials.dusk.subscribe(arrange), dials.heroOrb.subscribe(showPhone), appearance.subscribe(() => {
      readMode();
      arrange();
    }), page.subscribe(arrange), day.subscribe(arrange)];
    Promise.allSettled(FONTS.map((font) => document.fonts.load(font))).then(() => {
      if (!live) return;
      ready = true;
      arrange();
      orbs = createOrbs({ stage, plane, canvas: canvasRef.current!, veil: fadeRef.current!, device: deviceRef.current!, hero: heroRef.current!, nav: navRef.current!, labels: labelsRef.current, viz: vizRef.current, patches: patchesRef.current, traces: tracesRef.current, top: topRef.current }, dials, isDay);
      orbsRef.current = orbs;
      orbs?.cue(...stepRef.current);
      // The scene draws the sheet; without one, the page shows its own.
      floorRef.current!.style.visibility = orbs ? "hidden" : "";
      orbs?.print();
      play();
    });

    return () => {
      live = false;
      for (const animation of running) animation.cancel();
      orbs?.destroy();
      orbsRef.current = null;
      observer.disconnect();
      for (const unsubscribe of subscriptions) unsubscribe();
      for (const kit of Object.values(dials)) kit.destroy();
      dialRoot.destroy();
    };
  }, []);

  return (
    <>
    <main ref={stageRef} className={styles.stage} data-theme={theme} data-hero={heroKind === "Orb" ? "orb" : undefined} data-tone={tone === "Dusk" ? "dusk" : undefined}>
      {/* The orb hero: the orb on its dial, the headline and the three points, centred. */}
      {heroKind === "Orb" && <Understand hero />}
      <div ref={floorRef} className={styles.floor} aria-hidden="true">
        <div ref={planeRef} className={styles.plane} style={{ width: SHEET.width, height: SHEET.height }}>{sheet}</div>
      </div>
      <div ref={fadeRef} className={styles.fade} />
      <div ref={deviceRef} className={styles.device} aria-hidden="true" />
      {/* The phone's three views, one pill above it; the one shown raised in white. Not on Dusk, which keeps to Guidance. */}
      {tone !== "Dusk" && (
      <div className={styles.views} role="tablist" aria-label="What Healthier shows you">
        {PHONE_VIEWS.map((view) => (
          <button key={view} type="button" role="tab" aria-selected={view === phoneView} onClick={() => setPhoneView(view)}>
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={VIEW_ICONS[view]} />
            </svg>
            <span>{view}</span>
          </button>
        ))}
      </div>
      )}
      <canvas ref={canvasRef} className={styles.orbs} aria-hidden="true" />
      {/* Hero viz: the dash ring and callouts round the hero orb. */}
      <svg ref={vizRef} className={styles.viz} aria-hidden="true" style={{ visibility: "hidden" }} />
      <svg ref={patchesRef} className={styles.viz} aria-hidden="true" style={{ visibility: "hidden" }} />
      {/* Thinking traces: a line out of an orb to a tag of what it found. */}
      <svg ref={tracesRef} className={styles.viz} aria-hidden="true" style={{ visibility: "hidden" }} />
      {/* The Figma dial's step labels, centred on the hero orb and played with it. */}
      <div ref={labelsRef} className={styles.dialLabels} aria-hidden="true" style={{ visibility: "hidden" }}>
        {DIAL_LABELS.map((l) => (
          <div key={l.title} className={styles.dialLabel}>
            <p>{l.title}</p>
            <p>{l.note}</p>
          </div>
        ))}
      </div>
      {app === "Conversation" ? (
        phoneView === "Summary" ? (
          <SummaryScreen ref={screenRef} onStep={onStep} onDone={nextView} />
        ) : phoneView === "Research" ? (
          <ResearchUpdateScreen ref={screenRef} onStep={onStep} onDone={nextView} />
        ) : (
          <ConversationScreen ref={screenRef} onStep={onStep} hold={() => !(orbsRef.current?.settled() ?? true)} onDone={nextView} />
        )
      ) : (
        <PhoneScreen ref={screenRef} onStep={onStep} hold={() => !(orbsRef.current?.settled() ?? true)} />
      )}
      <header ref={navRef} className={styles.top}>
        <Link href="/" className={styles.name}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logos/healthier-mark-blue.svg" width="36.36" height="21" alt="" />
          <span>Healthier</span>
        </Link>
        <nav aria-label="Main">
          <span className={styles.links}>
            <a href="/landing"><span>How it works</span></a>
            <a href="/landing"><span>What you get</span></a>
            <a href="/landing"><span>FAQ</span></a>
          </span>
          <a href="/landing" data-login="true"><span>Log in</span></a>
          <a href="/landing#case" data-strong="true"><span>Sign Up</span></a>
        </nav>
      </header>
      <div ref={heroRef} className={styles.hero}>
        {/* A small word of trust above the headline, with the rod of Asclepius. */}
        <p className={styles.trust}>
          <svg viewBox="0 0 12 28" width="10" height="23" aria-hidden="true">
            <path d="M6 3.2V26.6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M6.4 24.2C2.6 23.2 2.6 20.4 6 19.5C9.4 18.6 9.4 15.8 6 14.9C2.6 14 2.6 11.2 6 10.3C8.4 9.6 9.3 8 8.6 6.6" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
            <ellipse cx="8.2" cy="5.5" rx="1.45" ry="1.05" transform="rotate(-28 8.2 5.5)" fill="currentColor" />
          </svg>
          <span>HIPAA-grade encryption</span>
        </p>
        <h1 className={styles.headline}>
          <span>The entire world of clinical research,</span>
          <span>Put to work on your case.</span>
        </h1>
        <p className={styles.note}>Healthier <span>finds the latest answers about your case, relevant clinical trials, and surfaces questions for your upcoming appointments.</span></p>
        <div className={styles.actions}>
          <a href="/landing#case"><span>Get started</span></a>
          <a href="/landing"><span>Learn more</span></a>
        </div>
      </div>
      {/* A layer over everything, for an orb that goes over the headline and the phone. */}
      <canvas ref={topRef} className={styles.orbsTop} aria-hidden="true" />
      <button type="button" className={styles.toolsToggle} data-hidden={toolsHidden || undefined} onClick={() => setToolsHidden((h) => !h)} aria-pressed={toolsHidden}>
        {toolsHidden ? "Show tools" : "Hide tools"}
      </button>
      <div className={styles.orbStyles} role="tablist" aria-label="Orb instance" hidden={toolsHidden}>
        {archiveOpen && (
          <div className={styles.archive} role="group" aria-label="Archive">
            {archived.map(({ instance, index }) => (
              <span key={`${instance.name}-${index}`} className={styles.instance}>
                <button type="button" role="tab" aria-selected={index === current} onClick={() => pick(index)}>
                  {instance.name}
                </button>
                {instance.saved && (
                  <button type="button" className={styles.remove} aria-label={`Remove ${instance.name}`} onClick={() => removeSaved(index - INSTANCES.length)}>
                    ×
                  </button>
                )}
              </span>
            ))}
          </div>
        )}
        {shown.map(({ instance, index }) => (
          <button key={`${instance.name}-${index}`} type="button" role="tab" aria-selected={index === current} onClick={() => pick(index)}>
            {instance.name}
          </button>
        ))}
        <button
          type="button"
          className={styles.archiveToggle}
          aria-expanded={archiveOpen}
          data-active={all[current]?.archived || undefined}
          onClick={() => setArchiveOpen((open) => !open)}
        >
          Archive {archiveOpen ? "▴" : "▾"}
        </button>
        <button type="button" className={styles.save} onClick={saveCurrent} title="Save the panels as a new instance, in the archive">
          + Save current
        </button>
      </div>
    </main>
    {/* The page goes on below the hero. */}
    <Sections orbHero={heroKind === "Orb"} />
    </>
  );
}
