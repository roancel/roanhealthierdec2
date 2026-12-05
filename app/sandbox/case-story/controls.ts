import { createSettingsKit } from "../settings-kit";

type Dial = [number, number, number, number];

/** The globes in the blue frame. Lengths are for a window 1512 wide, and follow its size. */
export function mountControls() {
  const sky = createSettingsKit("Sky", {
    top: "#04a2e6",
    bottom: "#002a6e",
  }, "case-story-sky-2");
  /** Three of them, one big, one middle, one small, as drawn: held as one figure, drifting, then turning. */
  const globes = createSettingsKit("Globes", {
    count: [3, 3, 3, 1] as Dial,
    big: [822, 300, 1000, 1] as Dial,
    middle: [410, 150, 700, 1] as Dial,
    small: [205, 80, 400, 1] as Dial,
    vary: [0, 0, 0.4, 0.01] as Dial,
    apart: [1.08, 0.9, 1.6, 0.01] as Dial,
    bleed: [0.48, 0, 0.7, 0.01] as Dial,
    /** Seconds between one step of the research and the next: each step draws one dial in. */
    beat: [2.4, 0.8, 8, 0.1] as Dial,
    seconds: [1.5, 0.3, 4, 0.05] as Dial,
    easeIn: [0.75, 0, 1, 0.01] as Dial,
    easeOut: [0.05, 0, 1, 0.01] as Dial,
    stagger: [0.12, 0, 1, 0.01] as Dial,
    /** How far the ticks draw in on a step. */
    contract: [0.7, 0, 1, 0.01] as Dial,
    /** How much the figure drifts while it waits: 0 still, 1 as set. */
    drift: [1, 0, 3, 0.01] as Dial,
  }, "case-story-globes-4");
  /** Liquid glass: nearly clear, a bevel round the edge that bends what is behind and catches the light. */
  const glass = createSettingsKit("Glass", {
    on: true,
    frost: "#ffffff",
    /** How much of the frost colour the body takes. */
    frosting: [0.05, 0, 1, 0.01] as Dial,
    /** The light along the rim and on the bevel. */
    edge: [0.95, 0, 2, 0.01] as Dial,
    /** Where the light comes from, in degrees: 225 is from the top left. */
    light: [225, 0, 360, 1] as Dial,
    /** How deep the bevel, as a share of the radius. */
    depth: [0.2, 0.02, 0.6, 0.01] as Dial,
    /** How hard the bevel bends, pulling from outside the rim. */
    bend: [0.3, 0, 0.8, 0.01] as Dial,
    /** How far the colours part where it bends most. */
    dispersion: [0.12, 0, 0.5, 0.01] as Dial,
    magnify: [1.5, 1, 3, 0.01] as Dial,
    /** What passes through the inside of each globe. */
    through: "#ffffff",
    throughOpacity: [1, 0, 1, 0.01] as Dial,
  }, "case-story-glass-3");
  /** The research behind, outside the globes: faint, and added on as light. */
  const research = createSettingsKit("Research", {
    opacity: [0.16, 0, 1, 0.01] as Dial,
    blur: [0, 0, 12, 0.5] as Dial,
    size: [1.2, 1, 2.2, 0.01] as Dial,
  }, "case-story-research-1");
  const dial = createSettingsKit("Dial", {
    ticks: [120, 24, 240, 1] as Dial,
    tick: "#ffffff",
    strength: [0.45, 0, 1, 0.01] as Dial,
    swell: [1, 0, 2, 0.01] as Dial,
    spread: [9, 2, 30, 0.5] as Dial,
    labels: true,
    words: "#ffffff",
    /** The clear gap between the glass and where the ticks start: they reach outward from there. */
    gap: [10, 0, 40, 0.5] as Dial,
  }, "case-story-dial-1");
  return { sky, globes, glass, research, dial };
}

export type Dials = ReturnType<typeof mountControls>;
