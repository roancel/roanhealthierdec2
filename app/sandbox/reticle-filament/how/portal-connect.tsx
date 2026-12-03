"use client";

import styles from "./portal-connect.module.css";

/*
 * "Use your existing patient portals": Healthier at the center with three portal marks (in
 * grayscale) slowly orbiting it. On its turn, a white dashed line grows out to each portal, then
 * records flow along the lines into Healthier as dots. Marks and sources: public/logos/README.md. Showing a
 * portal here doesn't claim an integration; it's illustrative.
 */
const PORTALS = [
  { id: "mychart", name: "MyChart", src: "/logos/emr/mychart-wordmark.svg" },
  { id: "cerner", name: "Oracle Cerner", src: "/logos/emr/oracle-cerner.svg" },
  { id: "athena", name: "athenahealth", src: "/logos/emr/athenahealth.svg" },
];

// Diagram coordinates (SVG viewBox units). Healthier sits at the center; the portals orbit it.
const W = 300;
const H = 250;
const CENTER = { x: 150, y: 125 };
const ORBIT = { rx: 104, ry: 86 };
const PILL = { w: 92, h: 32 };
const HUB_R = 28;
/** Degrees per millisecond; a full turn takes 24s, so each pass shows a slow drift. */
const SPIN = 360 / 24000;

const LINE_START = 300;
const LINE_GAP = 650;
const LINE_DRAW = 650;
const CONNECTED = LINE_START + (PORTALS.length - 1) * LINE_GAP + LINE_DRAW;
const FLOW_PERIOD = 1300;
const DURATION = CONNECTED + 3600;

/** Timeline for the step sequence: full run, resting frame while inactive, still frame. */
export const portalTimeline = { duration: DURATION, idle: 0, final: CONNECTED + 400 };

const clamp = (n: number) => Math.min(1, Math.max(0, n));

export function PortalConnect({ time: t }: { time: number }) {
  const positions = PORTALS.map((_, index) => {
    const angle = ((-90 + index * 120 + t * SPIN) * Math.PI) / 180;
    return { x: CENTER.x + Math.cos(angle) * ORBIT.rx, y: CENTER.y + Math.sin(angle) * ORBIT.ry };
  });
  const flowing = t >= CONNECTED;

  return (
    <div className={styles.stage} aria-hidden="true">
      <svg className={styles.diagram} viewBox={`0 0 ${W} ${H}`}>
        <ellipse className={styles.track} cx={CENTER.x} cy={CENTER.y} rx={ORBIT.rx} ry={ORBIT.ry} />
        {positions.map((p, index) => {
          const drawn = clamp((t - LINE_START - index * LINE_GAP) / LINE_DRAW);
          const u = flowing ? ((t - CONNECTED) / FLOW_PERIOD + index * 0.33) % 1 : 0;
          return (
            <g key={PORTALS[index].id}>
              {/* White dashed connector, growing out from Healthier toward the portal. */}
              <line
                className={styles.line}
                x1={CENTER.x}
                y1={CENTER.y}
                x2={CENTER.x + (p.x - CENTER.x) * drawn}
                y2={CENTER.y + (p.y - CENTER.y) * drawn}
              />
              {/* Records travel from the portal into Healthier. */}
              {flowing && (
                <circle className={styles.flow} cx={p.x + (CENTER.x - p.x) * u} cy={p.y + (CENTER.y - p.y) * u} r={3} />
              )}
            </g>
          );
        })}
        {positions.map((p, index) => {
          return (
            <g key={`pill-${PORTALS[index].id}`}>
              <rect
                className={styles.pill}
                x={p.x - PILL.w / 2}
                y={p.y - PILL.h / 2}
                width={PILL.w}
                height={PILL.h}
                rx={10}
              />
              <image
                className={styles.logo}
                href={PORTALS[index].src}
                x={p.x - PILL.w / 2 + 12}
                y={p.y - 8}
                width={PILL.w - 24}
                height={16}
                preserveAspectRatio="xMidYMid meet"
              />
            </g>
          );
        })}
        <circle className={styles.hub} cx={CENTER.x} cy={CENTER.y} r={HUB_R} />
        {/* Healthier symbol (public/logos/healthier-symbol.svg, drawn in ink; the file is white). */}
        <g className={styles.mark} transform={`translate(${CENTER.x - 11} ${CENTER.y - 11}) scale(${22 / 212})`}>
          <path d="M164.3 212H212V0H164.3V212Z" />
          <path d="M106 106C79.6561 106 58.3004 127.356 58.3003 153.7V212H106V106Z" />
          <path d="M0 212H47.6997V0H0V212Z" />
          <path d="M106 106C132.344 106 153.7 84.6441 153.7 58.3003V0H106V106Z" />
        </g>
      </svg>
    </div>
  );
}
