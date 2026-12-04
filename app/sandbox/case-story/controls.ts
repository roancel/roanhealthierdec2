import { createSettingsKit } from "../settings-kit";

type Dial = [number, number, number, number];

/** The globes in the blue frame. Lengths are for a window 1512 wide, and follow its size. */
export function mountControls() {
  const sky = createSettingsKit("Sky", {
    top: "#04a2e6",
    bottom: "#002a6e",
  }, "case-story-sky-2");
  /** Three of them, each from its own band of sizes: one big, one middle, one small, as drawn. */
  const globes = createSettingsKit("Globes", {
    count: [3, 1, 4, 1] as Dial,
    big: [760, 300, 1000, 1] as Dial,
    middle: [400, 150, 700, 1] as Dial,
    small: [210, 80, 400, 1] as Dial,
    /** How far each may stray from its band's size, as a share of it. */
    vary: [0.12, 0, 0.4, 0.01] as Dial,
    /** How close they may come, as a share of their two sizes: 1 is touching. */
    apart: [1.08, 0.9, 1.6, 0.01] as Dial,
    /** How far past the window's edge a big one may sit, as a share of its size. */
    bleed: [0.48, 0, 0.7, 0.01] as Dial,
    /** Seconds between one step of the research and the next: each step sends one of them somewhere new. */
    beat: [2.4, 0.8, 8, 0.1] as Dial,
    /** Seconds a move takes, for a move of about four of its sizes. */
    seconds: [1.5, 0.3, 4, 0.05] as Dial,
    easeIn: [0.75, 0, 1, 0.01] as Dial,
    easeOut: [0.05, 0, 1, 0.01] as Dial,
    stagger: [0.12, 0, 1, 0.01] as Dial,
    /** How far the ticks draw in while it moves. */
    contract: [0.7, 0, 1, 0.01] as Dial,
  }, "case-story-globes-3");
  /** Each globe a flat white glass, no gradient: what passes under it shows magnified, added on as light. */
  const glass = createSettingsKit("Glass", {
    on: true,
    frost: "#ffffff",
    /** How much of the frost colour each globe takes: 0.2 as drawn. */
    frosting: [0.2, 0, 1, 0.01] as Dial,
    rim: [0.24, 0, 1, 0.01] as Dial,
    magnify: [1.5, 1, 3, 0.01] as Dial,
    /** What passes through the inside of each globe. */
    through: "#ffffff",
    throughOpacity: [1, 0, 1, 0.01] as Dial,
    /** Where it starts to fade toward the rim, as a share of the globe. */
    sharp: [0.5, 0, 1, 0.01] as Dial,
  }, "case-story-glass-1");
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
