import type { CSSProperties, ReactNode } from "react";
import styles from "./pieces.module.css";

/** Header (22px + 12px gap) above every headed piece. */
export const HEAD = 34;

/** The root of a piece: exactly w × h, with an optional header like the sheet's blocks. */
export function Piece({ w, h, title, note, children }: { w: number; h: number; title?: string; note?: string; children: ReactNode }) {
  return (
    <div className={styles.piece} style={{ width: w, height: h }}>
      {title !== undefined && (
        <header className={styles.header}>
          <h2>{title}</h2>
          <p>{note}</p>
        </header>
      )}
      {children}
    </div>
  );
}

/** An SVG in pixel units: its viewBox is its size, as print-field expects. */
export function Svg({ w, h, style, children }: { w: number; h: number; style?: CSSProperties; children: ReactNode }) {
  return (
    <svg className={styles.chart} viewBox={`0 0 ${w} ${h}`} width={w} height={h} style={style} aria-hidden="true">
      {children}
    </svg>
  );
}

/** Lines of text at a fixed place, one per entry, each `leading` tall; never wraps. */
export function Lines({ x, y, leading, lines, className = "" }: { x: number; y: number; leading: number; lines: readonly ReactNode[]; className?: string }) {
  return (
    <div className={`${styles.lines} ${className}`} style={{ left: x, top: y, lineHeight: `${leading}px` }}>
      {lines.map((line, i) => <span key={i}>{line}</span>)}
    </div>
  );
}

/** A hairline rule at a fixed place, drawn as SVG so the sheet prints it. */
export function Rule({ x = 0, y, w, strength = 12 }: { x?: number; y: number; w: number; strength?: number }) {
  return (
    <Svg w={w} h={1} style={{ position: "absolute", left: x, top: y }}>
      <rect x={0} y={0} width={w} height={1} style={{ fill: `color-mix(in srgb, var(--ink) ${strength}%, transparent)` }} />
    </Svg>
  );
}

export { styles };
