"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createDialRoot } from "dialkit/vanilla";
import "dialkit/vanilla/styles.css";
import sheetStyles from "../reticle-orbs-saved/reticle-orbs.module.css";
import { mountControls } from "./controls";
import Landing from "./landing";
import Panel, { type Actions, type Shown } from "./panel";
import { type Player, createPlayer } from "./player";
import { type Frame, createScene } from "./scene";
import { SHEET } from "./sheet-size";
import { createSheets } from "./sheets";
import { DEFAULTS, SHEETS, type Settings } from "./settings";
import type { Point } from "./travel";
import { RECENT, type Variation, alike, keep, load } from "./variations";
import styles from "./reticle-playground.module.css";

const FONTS = ['400 17px "ABC Diatype"', '500 40px "ABC Diatype"', '700 17px "ABC Diatype"', '400 11px "ABC Diatype Mono"', '500 11px "ABC Diatype Mono"'];

export default function PlaygroundView({ sheet }: { sheet: ReactNode }) {
  const stageRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const planeRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const dialsRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<Actions | null>(null);
  const [shown, setShown] = useState<Shown>({ list: [], current: RECENT, edited: false, all: false, landing: false, light: false, playing: true });
  const [said, setSaid] = useState("");

  useEffect(() => {
    const stage = stageRef.current!;
    const canvas = canvasRef.current!;
    const grid = gridRef.current!;
    const defaults = DEFAULTS;
    const controls = mountControls((next) => {
      settings = next;
      show();
      store();
    });
    const dialRoot = createDialRoot({ target: dialsRef.current!, mode: "inline", versions: "menu", theme: "dark" });

    let { variations, current, draft } = load(defaults);
    let settings = defaults;
    let landing = false;
    let all = false;
    let playing = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    let live = true;
    let keepTimer = 0;
    const players = new Map<string, Player>();
    const of = (id: string) => variations.find((one) => one.id === id) ?? variations[0];

    const show = () => {
      const light = settings.page.lightMode;
      stage.dataset.theme = light ? "light" : "dark";
      const panels = document.querySelector<HTMLElement>(".dialkit-root");
      if (panels) panels.dataset.theme = stage.dataset.theme;
      setShown({ list: variations.map(({ id, name, own }) => ({ id, name, own })), current, edited: !alike(settings, of(current).settings), all, landing, light, playing });
    };
    const store = () => {
      clearTimeout(keepTimer);
      keepTimer = window.setTimeout(flush, 250);
    };
    const flush = () => {
      clearTimeout(keepTimer);
      if (!keep({ variations, current, draft: alike(settings, of(current).settings) ? null : settings })) setSaid("This browser would not save it");
    };
    const put = (next: Settings) => {
      settings = next;
      controls.write(next);
      show();
      store();
    };
    put(draft ?? of(current).settings);

    /** Edits not saved yet wait with the variation they were made to. */
    const held = new Map<string, Settings>();
    const hold = () => {
      if (alike(settings, of(current).settings)) held.delete(current);
      else held.set(current, settings);
    };

    actionsRef.current = {
      open(id) {
        hold();
        current = id;
        all = false;
        put(held.get(id) ?? of(id).settings);
      },
      save() {
        // They go to the new one, and the one they were made to is as it was.
        held.delete(current);
        const n = Math.max(0, ...variations.map(({ name }) => Number(/^Variation (\d+)$/.exec(name)?.[1] ?? 0))) + 1;
        const one: Variation = { id: crypto.randomUUID(), name: `Variation ${n}`, settings, own: true };
        variations = [...variations, one];
        current = one.id;
        show();
        flush();
      },
      update() {
        variations = variations.map((one) => (one.id === current && one.own ? { ...one, settings } : one));
        show();
        flush();
      },
      revert: () => put(of(current).settings),
      rename(name) {
        const to = name.trim().slice(0, 40);
        if (to) variations = variations.map((one) => (one.id === current && one.own ? { ...one, name: to } : one));
        show();
        flush();
      },
      remove() {
        const at = variations.findIndex(({ id }) => id === current);
        if (!variations[at]?.own) return;
        players.delete(current);
        held.delete(current);
        variations = variations.filter(({ id }) => id !== current);
        current = variations[Math.max(0, at - 1)].id;
        put(held.get(current) ?? of(current).settings);
        flush();
      },
      shuffle: (how) => put(how(settings)),
      all(on) {
        all = on;
        show();
      },
      landing(on) {
        landing = on;
        all = false;
        show();
      },
      play() {
        playing = !playing;
        show();
      },
      async copy() {
        try {
          await navigator.clipboard.writeText(JSON.stringify(settings, null, 1));
          return true;
        } catch {
          return false;
        }
      },
    };
    show();

    let pointer: Point | null = null;
    const point = (event: PointerEvent) => {
      const box = stage.getBoundingClientRect();
      pointer = { x: ((event.clientX - box.left) / box.width) * 2 - 1, y: ((event.clientY - box.top) / box.height) * 2 - 1 };
    };
    stage.addEventListener("pointermove", point);
    addEventListener("pagehide", flush);

    let scene: ReturnType<typeof createScene> = null;
    let id = 0;
    let [time, previous] = [0, performance.now()];
    Promise.allSettled(FONTS.map((font) => document.fonts.load(font))).then(() => {
      if (!live) return;
      scene = createScene(canvas);
      if (!scene) {
        setSaid("This browser cannot draw the reticles");
        return;
      }
      const sheets = createSheets(planeRef.current!);
      // Typing a word does not print a sheet for every letter of it.
      let [words, typed, since] = ["", "", 0];
      const frame = (now: number) => {
        id = requestAnimationFrame(frame);
        const dt = Math.min(0.05, (now - previous) / 1000);
        previous = now;
        if (playing) time += dt;
        const { clientWidth: width, clientHeight: height } = stage;
        if (!width || !height || !scene) return;
        scene.begin(width, height, settings.page.page);
        const draw = (key: string, s: Settings, at: Frame) => {
          let text = s.type.words;
          if (s === settings) {
            if (text !== typed) [typed, since] = [text, now];
            if (now - since > 220 || !words) words = typed;
            text = words;
          }
          const under = sheets(SHEETS.includes(s.type.sheet) ? s.type.sheet : "charts", text);
          let player = players.get(key);
          if (!player) players.set(key, (player = createPlayer()));
          const { list, scale, unit } = player(s, under, at, time, playing ? dt : 0, all ? null : pointer, landing && !all);
          scene!.draw(at, s, under, list, scale, unit, landing && !all);
        };
        if (!all) draw(current, settings, { x: 0, y: 0, width, height });
        else {
          const frame = stage.getBoundingClientRect();
          for (const cell of grid.querySelectorAll<HTMLElement>("[data-cell]")) {
            const box = cell.getBoundingClientRect();
            const one = variations.find(({ id }) => id === cell.dataset.cell);
            if (one && box.width && box.bottom > frame.top && box.top < frame.bottom) draw(one.id, one.id === current ? settings : (held.get(one.id) ?? one.settings), { x: Math.round(box.left - frame.left), y: Math.round(box.top - frame.top), width: Math.round(box.width), height: Math.round(box.height) });
          }
        }
      };
      id = requestAnimationFrame(frame);
    });

    return () => {
      live = false;
      flush();
      cancelAnimationFrame(id);
      actionsRef.current = null;
      stage.removeEventListener("pointermove", point);
      removeEventListener("pagehide", flush);
      controls.destroy();
      dialRoot.destroy();
      scene?.destroy();
    };
  }, []);

  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(""), 2200);
    return () => clearTimeout(timer);
  }, [said]);

  const act = () => actionsRef.current!;
  const { list, current, edited, all, landing, light } = shown;

  return (
    <main ref={stageRef} className={styles.pgStage}>
      <div ref={planeRef} className={`${sheetStyles.plane} ${styles.pgSource}`} style={{ width: SHEET.width, height: SHEET.height }} aria-hidden="true">{sheet}</div>
      <canvas ref={canvasRef} className={styles.pgCanvas} aria-hidden="true" />
      <div ref={gridRef} className={styles.pgGrid} hidden={!all}>
        {list.map(({ id, name }) => (
          <button key={id} type="button" className={styles.pgCell} data-current={id === current} onClick={() => (id === current ? act().all(false) : act().open(id))}>
            <span data-cell={id} />
            <b>{name}{id === current && edited ? " · edited" : ""}</b>
          </button>
        ))}
      </div>
      <Landing light={light} hidden={!landing || all} />
      <Panel shown={shown} actions={act} dials={dialsRef} said={said} say={setSaid} />
    </main>
  );
}
