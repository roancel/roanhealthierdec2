import { createSettingsKit } from "../settings-kit";
import { MAX_ORBS } from "./orb-motion";

type Dial = [number, number, number, number];

export function mountFieldControls(onReplay: () => void) {
  const entrance = createSettingsKit("Entrance", {
    replay: { type: "action" as const, label: "Replay" },
    /** The size of the sheet to begin with, as a share of its final size. */
    startSize: [0.6, 0.1, 1.5, 0.01] as Dial,
    /** Seconds before it moves, and seconds moving. */
    hold: [0, 0, 6, 0.05] as Dial,
    seconds: [3, 0.3, 8, 0.05] as Dial,
    /** How sudden the quick part is, and how much of the way is left for the slow part. */
    quick: [26, 1, 40, 0.5] as Dial,
    slow: [0.22, 0, 1, 0.01] as Dial,
    /** Seconds the whole sheet takes to fade in. */
    fadeIn: [0.15, 0.05, 6, 0.05] as Dial,
  }, "research-field-saved-push", false, (action) => {
    if (action === "replay") onReplay();
  });
  const fade = createSettingsKit("Fade", {
    /** The clear middle and where type is at full strength, as shares of the page. */
    clear: [0.24, 0, 0.8, 0.005] as Dial,
    reach: [0.46, 0.1, 1.2, 0.005] as Dial,
    /** How tall the clearing is against its width. */
    roundness: [0.71, 0.2, 1.6, 0.01] as Dial,
    /** How deep the fade at the edges of the page is. */
    edges: [0.3, 0.01, 1, 0.01] as Dial,
  }, "research-field-saved-fade");
  const colors = createSettingsKit("Colors", {
    text: "#3d3d3d",
    /** Lines, bars, points and labels in the diagrams. */
    diagramInk: "#3d3d3d",
    /** The one to look at: the arm that did better, the latest scan, MET. */
    accent: "#9d2dff",
    /** The one it is compared with: controls, lower expression, deletions. */
    secondAccent: "#3d3d3d",
    /** How strong the paler bars, points and secondary labels are. */
    tint: [0.22, 0, 1, 0.01] as Dial,
    quietText: [0.46, 0, 1, 0.01] as Dial,
    opacity: [0.85, 0.1, 1, 0.01] as Dial,
  }, "research-field-saved-colors");
  const orbs = createSettingsKit("Glass orbs", {
    show: true,
    rolling: true,
    count: [6, 1, MAX_ORBS, 1] as Dial,
    /** Radius of the largest, in pixels, and pixels a second. */
    size: [118, 20, 240, 1] as Dial,
    speed: [46, 0, 200, 1] as Dial,
    /** Pixels it rocks about where it stopped, and seconds it stays after its thought. */
    ambient: [6, 0, 40, 0.5] as Dial,
    linger: [0.6, 0, 10, 0.1] as Dial,
    /** How much larger things are in the middle of an orb. */
    magnify: [1.25, 1, 4, 0.05] as Dial,
    refraction: [1.5, 1.05, 1.8, 0.01] as Dial,
    dispersion: [0.004, 0, 0.06, 0.001] as Dial,
    reflections: [1, 0, 2, 0.05] as Dial,
    edge: [0.4, 0, 2, 0.05] as Dial,
    shadow: [0.8, 0, 2, 0.05] as Dial,
    /** How much light the glass takes on its way through. */
    density: [0.05, 0, 0.5, 0.01] as Dial,
    /** How dark the type is where it is magnified. */
    inkInside: [1, 0, 1, 0.01] as Dial,
    /** How much of what has faded from the page is seen through the glass. */
    reveal: [0.75, 0, 1, 0.01] as Dial,
    colorize: false,
    /** The orbs run from the one color to the other. */
    colorFrom: "#ffffff",
    colorTo: "#ffffff",
    colorStrength: [0.55, 0, 1, 0.01] as Dial,
  }, "research-field-saved-orbs-color");
  const reticles = createSettingsKit("Reticles", {
    show: true,
    /** How many orbs may have one at once. */
    most: [6, 1, MAX_ORBS, 1] as Dial,
    /** Pixels, the same for every orb: how far it stands off, how wide it is, and its type. */
    gap: [10, -20, 60, 0.5] as Dial,
    band: [17, 6, 48, 0.5] as Dial,
    typeSize: [11, 5, 32, 0.25] as Dial,
    /** Degrees of the way around, the same for every orb. */
    sweep: [90, 20, 180, 1] as Dial,
    charactersPerSecond: [18, 2, 80, 1] as Dial,
    hold: [1.6, 0, 10, 0.1] as Dial,
    /** Seconds at rest before it starts. */
    delay: [0.4, 0, 4, 0.05] as Dial,
    /** Type under an orb takes the color of its label. */
    colorText: true,
    colorA: "#6070ff",
    colorB: "#d69500",
    ink: "#ffffff",
  }, "research-field-saved-labels-rest");
  const camera = createSettingsKit("Camera", {
    /** Degrees the sheet leans back from the reader, and is turned on its face. */
    tilt: [59, -70, 70, 1] as Dial,
    turn: [45, -180, 180, 1] as Dial,
    /** How far off the reader is: nearer is more dramatic. */
    distance: [2200, 900, 6000, 20] as Dial,
  }, "research-field-saved-camera-59");
  const layout = createSettingsKit("Layout", {
    size: [1, 0.6, 1.8, 0.01] as Dial,
  }, "research-field-saved-layout");
  return { entrance, fade, colors, camera, orbs, reticles, layout };
}
