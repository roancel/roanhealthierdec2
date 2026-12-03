import { createDialKit } from "dialkit/vanilla";
import { createSettingsKit } from "../settings-kit";
import { MAX_ORBS } from "./orbit";

type Dial = [number, number, number, number];

/** Lengths are for a phone 768 pixels tall, and follow its size. */
export function mountReticleControls(onReplay: () => void) {
  // Kept from one visit to the next, as the others are not.
  const appearance = createDialKit("Appearance", {
    lightMode: false,
    resetToDefaults: { type: "action" as const, label: "Reset to Defaults" },
  }, {
    id: "reticle-globe-appearance-3",
    persist: true,
    onAction: (action) => {
      if (action === "resetToDefaults") appearance.resetValues();
    },
  });
  const roll = createSettingsKit("Roll", {
    moving: true,
    count: [3, 1, MAX_ORBS, 1] as Dial,
    size: [165, 30, 300, 1] as Dial,
    /** Seconds a move takes, for one of about five sizes; a little more for further. */
    seconds: [1.5, 0.3, 3, 0.05] as Dial,
    /** How slowly it gathers pace, and how sharply it comes in: the cubic-bezier it rolls along. */
    easeIn: [0.75, 0, 1, 0.01] as Dial,
    easeOut: [0.05, 0, 1, 0.01] as Dial,
    /** Seconds it stays over a finding. */
    rest: [3.6, 0.2, 10, 0.1] as Dial,
    /** How far apart they stop, in sizes. */
    apart: [2.3, 2, 6, 0.1] as Dial,
    /** Comes to rest with the star square to the reader: a plus. */
    lock: true,
    /** How often, of the times it comes to rest, it squares up into a plus; otherwise it rests as it rolled. */
    plusShare: [0.35, 0, 1, 0.05] as Dial,
    /** Moves with the research on the phone: at each step, off to something new. Off, on a timer of its own. */
    follow: true,
    /** Seconds between one setting off and the next. */
    stagger: [0.12, 0, 1, 0.01] as Dial,
  }, "reticle-globe-roll-12");
  const cube = createSettingsKit("Cross", {
    show: true,
    color: "#eef1f8",
    /** How far its arms reach, as a share of the ball. */
    size: [0.3, 0.05, 0.9, 0.01] as Dial,
  }, "reticle-globe-cross-8");
  /** Through the glass the page turns the blue of the mark, as if seen on a screen. */
  const screen = createSettingsKit("Screen", {
    on: false,
    color: "#1a85ff",
    /** Black and white as they roll, turning blue where they stop on something. Off, always blue. */
    blueAtRest: true,
    rolling: "#161616",
    /** How blue the paper is, under the print. */
    tint: [0.1, 0, 1, 0.01] as Dial,
    /** The light gathered in the lower half of the glass. */
    gradient: false,
    /** Seconds the blue takes to bleed in, and to go again. */
    blueSeconds: [1.1, 0.1, 3, 0.05] as Dial,
    greySeconds: [0.6, 0.1, 3, 0.05] as Dial,
    /** How early, as a share of its last move, it starts to turn: as it snaps into place. */
    bleedEarly: [0.2, 0, 0.6, 0.01] as Dial,
  }, "reticle-globe-screen-7");
  const lamp = createSettingsKit("Lamp", {
    color: "#fff1da",
    /** Where it hangs, from the middle of the phone: right, down and toward the reader. */
    x: [110, -900, 900, 5] as Dial,
    y: [-640, -1200, 1200, 5] as Dial,
    z: [330, -600, 900, 5] as Dial,
    strength: [1.25, 0, 2, 0.01] as Dial,
    /** How soon it is dimmer further off. */
    falloff: [1, 0, 3, 0.01] as Dial,
    /** The air and the phone near it. */
    haze: [0.05, 0, 0.3, 0.005] as Dial,
    /** What the orbs throw onto the page and the phone, and onto one another. */
    spill: [0.5, 0, 2, 0.01] as Dial,
    bounce: [0.7, 0, 3, 0.01] as Dial,
    shadow: [0.5, 0, 1, 0.01] as Dial,
  }, "reticle-globe-lamp");
  const glass = createSettingsKit("Glass", {
    body: "#a3906c",
    /** How solid its color is against what is behind it. */
    solid: [0.72, 0, 1, 0.01] as Dial,
    /** How bright it is where the lamp does not reach. */
    ambient: [0.27, 0, 1, 0.01] as Dial,
    reflection: [1, 0, 3, 0.01] as Dial,
    magnify: [1.5, 0.6, 4, 0.05] as Dial,
    refraction: [1.32, 1.05, 1.8, 0.01] as Dial,
    dispersion: [0.003, 0, 0.1, 0.001] as Dial,
    ink: [0.66, 0, 1, 0.01] as Dial,
    chartInk: "#16140d",
    /** How much of what has faded from the page is seen through the glass. */
    reveal: [0.7, 0, 1, 0.01] as Dial,
    /** How far they fade into the page, as the charts do. */
    fade: [0, 0, 1, 0.01] as Dial,
  }, "reticle-globe-glass-lit-2");
  const pool = createSettingsKit("Pool of light", {
    height: [0.1, -0.7, 0.8, 0.01] as Dial,
    bow: [0.3, -0.5, 1, 0.01] as Dial,
    reach: [0.95, 0.6, 1, 0.005] as Dial,
    softness: [1.8, 0.3, 4, 0.01] as Dial,
    /** How gradually it gathers toward its far side. */
    gather: [0.6, 0, 1, 0.01] as Dial,
    fringe: [1.05, 0, 3, 0.01] as Dial,
    band: [0.7, 0, 1, 0.01] as Dial,
  }, "reticle-globe-pool");
  const reticle = createSettingsKit("Reticle", {
    /** At each stop the glass gives way to an outline. */
    show: false,
    color: "#000000",
    /** Shares of the radius. */
    weight: [0.007, 0.002, 0.04, 0.0005] as Dial,
    size: [1, 0.5, 1.3, 0.01] as Dial,
  }, "reticle-globe-reticle-4");
  const page = createSettingsKit("Page", {
    page: "#4b5373",
    phone: "#fdfdfb",
    charts: "#eceae4",
    accent: "#f0a81c",
    opacity: [0.62, 0, 1, 0.01] as Dial,
    size: [1, 0.6, 1.8, 0.01] as Dial,
    /** Where across the page the charts begin to show, and where they are at full strength. */
    fadeFrom: [0.44, 0, 1, 0.005] as Dial,
    fadeTo: [0.9, 0.05, 1.3, 0.005] as Dial,
    /** How deep the fade at the top and bottom is. */
    edges: [0.35, 0.01, 1, 0.01] as Dial,
    /** How much of the research shows on the open page, outside the orbs. */
    backdrop: [0, 0, 1, 0.01] as Dial,
  }, "reticle-globe-page-right-3");
  /** What daylight changes; everything else is shared with the dark. */
  const day = createSettingsKit("Light mode", {
    page: "#f7f7f5",
    phone: "#fdfdfb",
    charts: "#22221e",
    accent: "#b96d00",
    opacity: [0.6, 0, 1, 0.01] as Dial,
    lamp: "#fffaf0",
    strength: [1.2, 0, 2, 0.01] as Dial,
    haze: [0.03, 0, 0.3, 0.005] as Dial,
    /** The light thrown through the glass, and the shadow around it. */
    spill: [0.55, 0, 2, 0.01] as Dial,
    shadow: [0.36, 0, 1, 0.01] as Dial,
    bounce: [0.5, 0, 3, 0.01] as Dial,
    body: "#b09c78",
    solid: [0.7, 0, 1, 0.01] as Dial,
    ambient: [0.46, 0, 1, 0.01] as Dial,
    reflection: [0.8, 0, 3, 0.01] as Dial,
    gather: [0.3, 0, 1, 0.01] as Dial,
    softness: [1.6, 0.3, 4, 0.01] as Dial,
    fringe: [0.85, 0, 3, 0.01] as Dial,
    band: [0.6, 0, 1, 0.01] as Dial,
  }, "reticle-globe-day-2");
  const entrance = createSettingsKit("Entrance", {
    replay: { type: "action" as const, label: "Replay" },
    startSize: [0.6, 0.1, 1.5, 0.01] as Dial,
    hold: [0, 0, 6, 0.05] as Dial,
    seconds: [3, 0.3, 8, 0.05] as Dial,
    quick: [26, 1, 40, 0.5] as Dial,
    slow: [0.22, 0, 1, 0.01] as Dial,
    fadeIn: [0.15, 0.05, 6, 0.05] as Dial,
  }, "reticle-globe-entrance", false, (action) => {
    if (action === "replay") onReplay();
  });
  /** The globe: frosted glass, and the gradient that wipes up over it from below at rest. */
  const globe = createSettingsKit("Globe", {
    frost: "#6a7699",
    /** How much the frost hides what is seen through it. */
    frosting: [0.6, 0, 1, 0.01] as Dial,
    /** The dark pool below, and the glow above it. */
    pool: "#0d0e17",
    poolSize: [1, 0.5, 1.4, 0.01] as Dial,
    glow: "#f2dfe6",
    glowing: [0.9, 0, 1.5, 0.01] as Dial,
    /** How wide the glow reaches up from the pool. */
    reach: [3.2, 0.5, 15, 0.1] as Dial,
    /** The bright line at its edge. */
    rim: [0.55, 0, 1, 0.01] as Dial,
  }, "reticle-globe-globe-2");
  return { appearance, roll, cube, screen, lamp, glass, pool, reticle, page, day, entrance, globe };
}
