import { createSettingsKit } from "../../settings-kit";

type Dial = [number, number, number, number];

/** Lengths are for a window 1728 wide, and follow its size. */
export function mountControls() {
  const reticles = createSettingsKit("Reticles", {
    count: [2, 1, 4, 1] as Dial,
    /** Across, at 1728 wide: each move it takes a new size between these. */
    smallest: [240, 100, 600, 1] as Dial,
    largest: [420, 150, 700, 1] as Dial,
    /** Seconds a move takes, for a move of about four of its sizes. */
    seconds: [1.5, 0.3, 4, 0.05] as Dial,
    /** How slowly it gathers pace, and how sharply it comes in. */
    easeIn: [0.75, 0, 1, 0.01] as Dial,
    easeOut: [0.05, 0, 1, 0.01] as Dial,
    /** Seconds between one setting off and the next, when they all go. */
    stagger: [0.12, 0, 1, 0.01] as Dial,
    /** Whole extra turns the needle sweeps on a move, beyond the way round to where it rests. */
    spin: [0, 0, 3, 1] as Dial,
    /** How far the ticks draw in while it moves. */
    contract: [0.7, 0, 1, 0.01] as Dial,
  }, "reticle-flat-reticles-3-saved");
  /** What shows through: the research, clear in the middle and fading toward its edge. */
  const lens = createSettingsKit("Lens", {
    ink: "#000000",
    opacity: [0.8, 0, 1, 0.01] as Dial,
    /** How far out it shows, as a share of the disc. */
    reveal: [1, 0.3, 1.4, 0.01] as Dial,
    /** Where it starts to fade, as a share of that. */
    sharp: [0.5, 0, 1, 0.01] as Dial,
  }, "reticle-flat-lens-2-saved");
  const dial = createSettingsKit("Dial", {
    ticks: [120, 24, 240, 1] as Dial,
    tick: "#000000",
    strength: [0.45, 0, 1, 0.01] as Dial,
    accent: "#5a2fed",
    /** How much the ticks reach out toward the needle, and over how many degrees either side. */
    swell: [1, 0, 2, 0.01] as Dial,
    spread: [9, 2, 30, 0.5] as Dial,
    labels: true,
  }, "reticle-flat-dial-3-saved");
  const page = createSettingsKit("Page", {
    page: "#ffffff",
    phone: "#ffffff",
    /** How big the research is set, against the window. */
    size: [1.2, 1, 2.2, 0.01] as Dial,
  }, "reticle-flat-page-3-saved");
  return { reticles, lens, dial, page };
}

export type Dials = ReturnType<typeof mountControls>;
