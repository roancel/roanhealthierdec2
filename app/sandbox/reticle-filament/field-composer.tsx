"use client";

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { FIELD_PIECES, PlacedPiece, type ComposerPiece } from "./research-sheet";
import { getLayout, replaceLayout, resetLayout, setPlacement, useLayout, type Layout } from "./field-layout";
import { SHEET } from "./sheet-size";
import { REST_DEFAULT, REST_IDS } from "./field-default";
import base from "./reticle-orbs.module.css";
import styles from "./field-composer.module.css";

const GROUPS = [...new Set(FIELD_PIECES.map((piece) => piece.group))];
const MIN_SCALE = 0.25;
const MAX_SCALE = 3;
const clampScale = (scale: number) => Math.round(Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale)) * 100) / 100;

/**
 * The field composer: the research sheet the orbs look through, laid out piece by piece. Every piece of the field as it was, and
 * every data-viz piece from Diego's D3, can be brought in or left out (the list), dragged where it goes, and scaled (the corner
 * handle, or the list); arrow keys nudge the one picked (shift: 10). The layout is kept in this browser, and can be copied out.
 */
export default function FieldComposer({ onClose, restRadius }: { onClose: () => void; /** How much of the sheet the largest orb takes in, as a radius in sheet pixels (at this window's size). */ restRadius?: number }) {
  const layout = useLayout();
  const [picked, setPicked] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(0.5);

  // The sheet, as large as the room beside the list allows.
  useLayoutEffect(() => {
    const board = stageRef.current;
    if (!board) return;
    const measure = () => setFit(Math.min((board.clientWidth - 48) / SHEET.width, (board.clientHeight - 48) / SHEET.height));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(board);
    return () => observer.disconnect();
  }, []);

  // Esc closes; arrows nudge the piece picked.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select")) return;
      if (event.key === "Escape") onClose();
      if (!picked) return;
      const by = event.shiftKey ? 10 : 1;
      const move = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] }[event.key];
      if (!move) return;
      event.preventDefault();
      event.stopPropagation();
      const at = getLayout()[picked];
      if (at) setPlacement(picked, { x: at.x + move[0], y: at.y + move[1] });
    };
    // Ahead of the instance bar's own arrow keys.
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [picked, onClose]);

  /** Dragging a piece about, or its corner to scale it. */
  const drag = (event: ReactPointerEvent, piece: ComposerPiece, mode: "move" | "scale") => {
    event.preventDefault();
    event.stopPropagation();
    setPicked(piece.id);
    const start = getLayout()[piece.id] ?? piece.start;
    const [x0, y0] = [event.clientX, event.clientY];
    const element = (event.currentTarget as HTMLElement).closest<HTMLElement>("[data-piece]");
    const width = element?.offsetWidth || piece.width;
    const onMove = (move: PointerEvent) => {
      const [dx, dy] = [(move.clientX - x0) / fit, (move.clientY - y0) / fit];
      if (mode === "move") setPlacement(piece.id, { x: Math.round(start.x + dx), y: Math.round(start.y + dy) });
      else setPlacement(piece.id, { scale: clampScale(start.scale + dx / width) });
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  /** Dragging a resting point. */
  const dragPoint = (event: ReactPointerEvent, id: (typeof REST_IDS)[number]) => {
    event.preventDefault();
    event.stopPropagation();
    setPicked(null);
    const start = getLayout()[id] ?? REST_DEFAULT[id];
    const [x0, y0] = [event.clientX, event.clientY];
    const onMove = (move: PointerEvent) => setPlacement(id, { x: Math.round(start.x + (move.clientX - x0) / fit), y: Math.round(start.y + (move.clientY - y0) / fit) });
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(getLayout(), null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // The clipboard refused: nothing to do but say nothing.
    }
  };
  const paste = async () => {
    try {
      const next = JSON.parse(await navigator.clipboard.readText()) as Layout;
      if (next && typeof next === "object") replaceLayout(next);
    } catch {
      // Not a layout on the clipboard.
    }
  };

  const inCount = FIELD_PIECES.filter((piece) => (layout[piece.id] ?? piece.start).on).length;
  const pickedPiece = FIELD_PIECES.find((piece) => piece.id === picked);
  const pickedAt = pickedPiece ? (layout[pickedPiece.id] ?? pickedPiece.start) : null;

  return (
    <div className={styles.composer} role="dialog" aria-label="Field composer">
      <aside className={styles.list}>
        <header className={styles.top}>
          <h2>Field composer</h2>
          <button type="button" onClick={onClose} aria-label="Close the field composer">Done</button>
        </header>
        <p className={styles.count}>
          {inCount} of {FIELD_PIECES.length} pieces in the field
        </p>
        <section className={styles.group}>
          <h3>
            <span>Resting points</span>
          </h3>
          <p className={styles.hint}>Where the largest orb&apos;s middle comes to rest, 1, 2, 3 in turn. Drag them on the sheet.</p>
          <ul>
            {REST_IDS.map((id, k) => {
              const at = layout[id] ?? REST_DEFAULT[id];
              return (
                <li key={id}>
                  <span className={styles.restName}>
                    <i className={styles.restDot}>{k + 1}</i>
                    Point {k + 1}
                  </span>
                  <span className={styles.scaleTag}>
                    {at.x}, {at.y}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
        {GROUPS.map((group) => {
          const pieces = FIELD_PIECES.filter((piece) => piece.group === group);
          const allOn = pieces.every((piece) => (layout[piece.id] ?? piece.start).on);
          return (
            <section key={group} className={styles.group}>
              <h3>
                <span>{group}</span>
                <button type="button" onClick={() => pieces.forEach((piece) => setPlacement(piece.id, { on: !allOn }))}>{allOn ? "None" : "All"}</button>
              </h3>
              <ul>
                {pieces.map((piece) => {
                  const at = layout[piece.id] ?? piece.start;
                  return (
                    <li key={piece.id} data-picked={piece.id === picked || undefined}>
                      <label>
                        <input type="checkbox" checked={at.on} onChange={(event) => setPlacement(piece.id, { on: event.target.checked })} />
                        <span>{piece.name}</span>
                      </label>
                      <button type="button" className={styles.scaleTag} onClick={() => setPicked(piece.id)} title="Pick it">
                        {Math.round(at.scale * 100)}%
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        <footer className={styles.actions}>
          <button type="button" onClick={copy}>{copied ? "Copied" : "Copy layout"}</button>
          <button type="button" onClick={paste}>Paste layout</button>
          <button type="button" onClick={() => resetLayout()}>Reset</button>
        </footer>
      </aside>

      <div ref={stageRef} className={styles.stage} onPointerDown={() => setPicked(null)}>
        <div className={styles.boardFrame} style={{ width: SHEET.width * fit, height: SHEET.height * fit }}>
          <div className={`${base.plane} ${styles.board}`} style={{ width: SHEET.width, height: SHEET.height, transform: `scale(${fit})` }}>
            {FIELD_PIECES.map((piece) => {
              const at = layout[piece.id] ?? piece.start;
              if (!at.on) return null;
              return (
                <PlacedPiece key={piece.id} piece={piece} at={at} className={`${styles.piece} ${piece.id === picked ? styles.pickedPiece : ""}`}>
                  <span className={styles.grab} onPointerDown={(event) => drag(event, piece, "move")} />
                  <span className={styles.handle} style={{ transform: `scale(${1 / (fit * at.scale)})` }} onPointerDown={(event) => drag(event, piece, "scale")} />
                  <span className={styles.label} style={{ transform: `scale(${1 / (fit * at.scale)})` }}>{piece.name}</span>
                </PlacedPiece>
              );
            })}
            {/* The resting points: what the largest orb takes in at each, and its middle to drag. */}
            {REST_IDS.map((id, k) => {
              const at = layout[id] ?? REST_DEFAULT[id];
              return (
                <div key={id} className={styles.rest} style={{ left: at.x, top: at.y }}>
                  {restRadius ? <span className={styles.restReach} style={{ width: restRadius * 2, height: restRadius * 2 }} /> : null}
                  <span className={styles.restCentre} style={{ transform: `translate(-50%, -50%) scale(${1 / fit})` }} onPointerDown={(event) => dragPoint(event, id)}>
                    {k + 1}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {pickedPiece && pickedAt && (
          <div className={styles.inspector} onPointerDown={(event) => event.stopPropagation()}>
            <strong>{pickedPiece.name}</strong>
            <label>
              <span>Scale</span>
              <input type="range" min={MIN_SCALE} max={MAX_SCALE} step={0.01} value={pickedAt.scale} onChange={(event) => setPlacement(pickedPiece.id, { scale: clampScale(Number(event.target.value)) })} />
              <output>{Math.round(pickedAt.scale * 100)}%</output>
            </label>
            <label>
              <span>X</span>
              <input type="number" value={pickedAt.x} onChange={(event) => setPlacement(pickedPiece.id, { x: Number(event.target.value) || 0 })} />
            </label>
            <label>
              <span>Y</span>
              <input type="number" value={pickedAt.y} onChange={(event) => setPlacement(pickedPiece.id, { y: Number(event.target.value) || 0 })} />
            </label>
            <button type="button" onClick={() => setPlacement(pickedPiece.id, { scale: 1 })}>100%</button>
            <button type="button" onClick={() => setPlacement(pickedPiece.id, { on: false })}>Take out</button>
          </div>
        )}
      </div>
    </div>
  );
}
