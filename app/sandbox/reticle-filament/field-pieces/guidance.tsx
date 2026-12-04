import { Lines, styles } from "./frame";
import { GUIDANCE_KICKER, type Guidance } from "./data";

/*
 * Healthier's guidance card (illustrations/guidance-card.tsx) as text alone: no card, shadow or
 * pill. Kicker in the accent, the body in Diatype, then the action and where it comes from. Lines
 * are broken by hand (and measured against the fonts) so the block's height is exact.
 */
const KICKER = 13;
const GAP = 12;
const BODY = 18;
const FOOT = 13;

export function guidanceHeight(bodyLines: number) {
  return KICKER + GAP + bodyLines * BODY + GAP + FOOT;
}

export function GuidanceText({ x, y, guidance, body }: { x: number; y: number; guidance: Guidance; body: readonly string[] }) {
  const foot = y + KICKER + GAP + body.length * BODY + GAP;
  return (
    <>
      <Lines x={x} y={y} leading={KICKER} lines={[GUIDANCE_KICKER]} className={styles.accent} />
      <Lines x={x} y={y + KICKER + GAP} leading={BODY} lines={body} className={styles.body} />
      <div className={styles.split} style={{ left: x, top: foot, lineHeight: `${FOOT}px`, justifyContent: "flex-start" }}>
        {guidance.action && <span className={styles.strong}>{guidance.action}</span>}
        {guidance.meta && <span className={styles.soft}>{guidance.meta}</span>}
      </div>
    </>
  );
}
