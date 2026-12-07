import { createHiddenKit, createShownSettingsKit } from "./hidden-kit";

/** The panels on the screen: the ones in use. The rest keep their values (instances set them) but stay off the screen. */
const SHOWN = ["Roll", "Glass", "Orb gradient", "Page gradient", "Petri dish"] as const;
const createSettingsKit = createShownSettingsKit(SHOWN);
import { MAX_ORBS } from "./orbit";

type Dial = [number, number, number, number];

/** The filaments that can be held in the glass. */
export const FILAMENTS = ["Reticle", "Six circles", "Axes", "Dial", "Dot rings", "Circle ring"] as const;

/** Backdrops only the orbs see. */
export const BACKDROPS = ["Stripes", "Gradient", "Prism"] as const;

/** Lengths are for a phone 768 pixels tall, and follow its size. */
export function mountReticleControls(onReplay: () => void) {
  // Kept from one visit to the next, as the others are not.
  // Off the screen with the others not in use: light mode, as the page is designed.
  const appearance = createHiddenKit({
    lightMode: true,
  });
  const roll = createSettingsKit("Roll", {
    moving: true,
    count: [3, 1, MAX_ORBS, 1] as Dial,
    size: [121, 30, 420, 1] as Dial,
    /** Pixels a second, rolling, for a phone 768 tall: one even pace. */
    speed: [200, 20, 800, 5] as Dial,
    /** Seconds it stays over a finding. */
    rest: [3.6, 0.2, 10, 0.1] as Dial,
    /** How far apart they stop, in sizes. */
    apart: [2.8, 2, 6, 0.1] as Dial,
    /** Comes to rest with the star square to the reader: a plus. */
    lock: true,
    /** Moves with the research on the phone: at each step, off to something new. Off, on a timer of its own. */
    follow: true,
    /** One after another: how far along its way each is before the next sets off. */
    stagger: [0.4, 0, 1, 0.05] as Dial,
    /** Seconds of roaming it does on the way somewhere new, at its even pace; 0 goes straight there. */
    roam: [2.1, 0, 4, 0.1] as Dial,
    /** Where they go between searches: off the page by its edges, or home under the phone. */
    home: { type: "select" as const, options: ["Edges", "Phone"], default: "Edges" },
    /** Shrinking as they go under the phone, and growing as they come out from it. */
    shrinkHome: false,
    /** Thinking traces: one orb a step, once it lands, pulses an arc of its dots inward, then a line comes out of it to a tag of what it found. */
    traces: false,
    /** Flock: the orbs keep together and move as one, the first leading, each after it half the size of the one before, trailing it. */
    flock: false,
    /** At rest, the largest clears in its middle to the field itself: crisp ink on white, the glass only at its rim. */
    clearAtRest: false,
    /** Flocking, the largest rests only on the three resting points marked in the field composer, in turn. */
    restPoints: false,
    /** Flocking, the three rest where the rest composer puts each of them, in turn (the largest flies there; the others, once it lands, glide to theirs). */
    poses: false,
    /** Landing at rest, a slight pulse in size (how much, a share of it): one smooth swell and back, the largest first, each after it a moment later. */
    landPulse: [0, 0, 0.25, 0.005] as Dial,
    /** Seconds the swell takes, out and back. */
    landPulseTime: [0.55, 0.2, 1.5, 0.01] as Dial,
    /** Seconds before the largest stops that the pulse fires (it eases in to rest, so it is all but there). */
    landPulseLead: [0.35, 0, 1, 0.01] as Dial,
    /** Seconds between one orb's pulse and the next: largest, then the middle one, then the smallest. */
    landPulseStagger: [0.16, 0, 0.6, 0.01] as Dial,
    /** Over everything (headline, phone, nav), on a layer of its own. */
    onTop: false,
    /** The whole page to roam: words, phone and all. */
    anywhere: false,
    /** Two (or more) kept on opposite sides: the first ones left of the phone's middle, the next right of it, and so on. */
    sides: false,
    /** At rest, the band of the gradient slides to cross the orb: bright in the middle, its colours above and below, never one colour over most of it. */
    centerBand: false,
    /** Where it crosses, in radii from the middle (less than nothing, above). */
    bandAt: [-0.05, -0.8, 0.8, 0.01] as Dial,
    /** The band kept crossing it rolling too, not only at rest. */
    bandAlways: false,
    /** Back and forth: the largest rolls from one point to the other and back, resting at each, and goes nowhere else. */
    between: false,
    /** The two points, as shares of the page's width and of the window's height. */
    fromX: [0.19, 0, 1, 0.01] as Dial,
    fromY: [0.62, 0, 1, 0.01] as Dial,
    toX: [0.81, 0, 1, 0.01] as Dial,
    toY: [0.62, 0, 1, 0.01] as Dial,
    /** Back and forth: each point nudged (across the gradient's stripes, by at most half of one) so a band crosses the orb there where bandAt puts it: the gradient itself never slides. */
    snapBand: false,
    /** How far the way between bows from straight, as a share of the distance (less than nothing, upward). */
    bow: [0, -0.5, 0.5, 0.01] as Dial,
  }, "reticle-filament-roll-7");
  /** The reticle from the December 1st glass Spheros: a ring of hash marks that splits into two arcs and closes again, a cross with dashes at its ends, and a dash at each pole, held inside the glass and turning as it rolls. */
  const filament = createSettingsKit("Filament", {
    show: true,
    /** The Dec 1 reticle, or six circles around one. */
    style: { type: "select" as const, options: [...FILAMENTS], default: "Reticle" },
    color: "#000000",
    /** The ring, as a share of the ball (the end dashes and dots are measured against it). */
    size: [0.62, 0.2, 1, 0.01] as Dial,
    /** The outer ring and its hash marks; off, no ring at all. */
    ring: true,
    /** Lines of clear glass rather than ink. */
    glass: false,
    /** In 3D glass: the end dashes and pole dashes as tubes, the dots as beads, the pole circles as donuts (no ring). Shaded with the glass ring settings below: hexBend, hexShine, hexEdge, hexFrost. */
    tubes: false,
    /** Glass tubes, on a snapping hero orb: two arcs running from dash to dash as it spins, one straight across from the other. */
    arcs: false,
    /** How thick its lines are. */
    weight: [1, 0.3, 4, 0.05] as Dial,
    hashMarks: [72, 0, 180, 1] as Dial,
    hashLength: [0.05, 0, 0.2, 0.005] as Dial,
    poles: true,
    /** The ring splits into two arcs, which grow until they close, then part again somewhere new. */
    animate: true,
    cycle: [7, 1, 12, 0.1] as Dial,
    /** Degrees each arc keeps while apart. */
    arcLength: [30, 5, 175, 1] as Dial,
    /** How far the hash marks draw in while the ring is in two. */
    dashPulse: [0.85, 0, 1, 0.01] as Dial,
    /** Reticle: a cross through the middle with dash groups at its ends, or only a dash at each end of the axes, out by the ring. */
    cross: { type: "select" as const, options: ["Cross", "End dashes"], default: "Cross" },
    /** End dashes: where each starts and ends, as a share of the ring's radius. */
    crossFrom: [0.7, 0, 0.98, 0.01] as Dial,
    crossTo: [0.88, 0.02, 1, 0.01] as Dial,
    /** End dashes: how far in they glide toward one another (a share of the ring's radius) and back, and in how many seconds. */
    crossTravel: [0, 0, 0.6, 0.01] as Dial,
    crossCycle: [3.2, 0.5, 12, 0.1] as Dial,
    /** End dashes: two dots the dashes' width out of each one's inner end, evenly spaced like a dotted line; seconds a round takes, and the space from one to the next (a share of the ring's radius). */
    dots: false,
    dotCycle: [2.4, 0.4, 8, 0.1] as Dial,
    dotTravel: [0.07, 0.02, 0.3, 0.005] as Dial,
    /** Dot rings: dots a ring, how far out (a share of the ball), how large each dot, and how far (degrees) the rings fan apart as it rolls. */
    ringDots: [48, 12, 96, 1] as Dial,
    ringRadius: [0.86, 0.3, 0.98, 0.01] as Dial,
    ringDot: [0.024, 0.005, 0.08, 0.001] as Dial,
    ringTilt: [62, 0, 90, 1] as Dial,
    /** Circle ring: filled circles on one ring in the glass near its edge, turning with it as it rolls (each may be lit for a callout): how many, how far out (a share of the ball), how large. */
    circles: [6, 3, 12, 1] as Dial,
    circleRing: [0.84, 0.4, 0.98, 0.005] as Dial,
    circleSize: [0.05, 0.02, 0.2, 0.001] as Dial,
    /** Dial (the Figma motion frame): the indicator and check disc's color, the check's ink, and how heavy its lines are. */
    dialAccent: "#e7fe55",
    dialInk: "#05070b",
    dialWeight: [1, 0.3, 3, 0.05] as Dial,
    /** Axes: where each of the six dashes starts and ends, along its axis, as a share of the ball's radius. */
    axisFrom: [0.72, 0, 0.98, 0.01] as Dial,
    axisTo: [0.9, 0.02, 1, 0.01] as Dial,
    /** Six circles: the middle one's size as a share of the whole, how far it grows and shrinks either way, and in how many seconds it goes out and back. */
    hexCenter: [0.333, 0.05, 0.9, 0.005] as Dial,
    hexBreath: [0.12, 0, 0.4, 0.005] as Dial,
    hexCycle: [4.5, 0.5, 15, 0.1] as Dial,
    /** The clear space between the rings' edges, as a share of the whole: none touch. */
    hexGap: [0.14, 0, 0.4, 0.005] as Dial,
    /** Seconds each snap takes, out and in, holding between. */
    hexSnap: [0.32, 0.05, 2, 0.01] as Dial,
    /** Six circles, in glass: rings, or flat glass disks, like coins, flat on both faces. */
    hexShape: { type: "select" as const, options: ["Rings", "Disks"], default: "Rings" },
    /** The six circles in glass, bending what is behind them, rather than drawn in a line. */
    hexGlass: true,
    /** How thick a glass ring is (its tube's radius), or a disk (either side of its middle), in radii of the ball. */
    hexTube: [0.04, 0.01, 0.15, 0.001] as Dial,
    /** How far a ring bends what is behind it. */
    hexBend: [0.2, 0, 0.6, 0.005] as Dial,
    /** How much each ring catches the light, and how dark it turns where it curves away: both 0, seen only by how it bends what is behind. */
    hexShine: [0, 0, 1, 0.01] as Dial,
    hexEdge: [0, 0, 1, 0.01] as Dial,
    /** A faint white frost in the rings' glass. */
    hexFrost: [0.04, 0, 0.3, 0.005] as Dial,
    /** Degrees a second the six turn about the middle. */
    hexSpin: [0, -90, 90, 1] as Dial,
    /** How much the glass bends it: 0 seen straight, as on Dec 1. */
    bend: [0, 0, 1, 0.01] as Dial,
    /** Comes to rest facing the reader, the cross a plus. */
    faceOn: true,
    /** Degrees it rests tipped off square, so it is never quite flat and the ball reads as round. */
    askew: [18, 0, 45, 1] as Dial,
  }, "reticle-filament-filament");
  /** Stripes only the orbs see, as on Dec 1: bent through the glass and caught in its shine, never on the page itself. */
  const backdrop = createSettingsKit("Orb gradient", {
    kind: { type: "select" as const, options: [...BACKDROPS], default: "Stripes" },
    light: "#ffffff",
    dark: "#4e3f3f",
    /** Stripes: how much of it is seen through the glass. */
    refract: [0.18, 0, 1, 0.01] as Dial,
    /** How much of it is in the shine. */
    reflect: [0.35, 0, 2, 0.01] as Dial,
    /** Pixels from one light stripe to the next, for a phone 768 tall. */
    period: [150, 20, 600, 1] as Dial,
    /** How narrow the light stripes are. */
    sharpness: [2.5, 0.5, 12, 0.1] as Dial,
    /** Degrees: 0 upright. */
    angle: [0, -90, 90, 1] as Dial,
    /** How far behind the orbs, in radii: further, the stripes squeeze tighter. */
    depth: [2, 0, 8, 0.05] as Dial,
    /** How far apart the colors bend, at its stripes' edges. */
    dispersion: [0.03, 0, 0.15, 0.001] as Dial,
    /** Stripes a second, sliding by. */
    drift: [0, -1, 1, 0.01] as Dial,
    /** Gradient: blue and white in long waves lying still under the orbs, so each shows what is under it and changes as it rolls; its shine still white above, blue below. */
    gradientTop: "#ffffff",
    /** Pixels from one blue to the next, for a phone 768 tall. */
    gradientScale: [900, 100, 3000, 10] as Dial,
    /** The whole gradient slid across itself, a share of one repeat: with Roll › snapBand, moves where the orb can come to rest. */
    gradientPhase: [0, 0, 1, 0.01] as Dial,
    /** Where the gradient's colors split: 0, evenly across the glass; 1, toward the rim only (the middle sharp), stronger there. */
    dispersionEdge: [0, 0, 1, 0.01] as Dial,
    /** Waves: blue and white alike. Bands: mostly white, a bright line with blue just past it, about an orb apart. */
    gradientProfile: { type: "select" as const, options: ["Waves", "Bands", "Horizon", "Strip"], default: "Waves" },
    /** Strip (the lit glass on black): a white strip, soft blue either side of it falling to navy and then black, and a thin blue sliver along each edge of the white. One strip a stripe (gradientScale apart). */
    stripDark: "#0d0e13",
    stripNavy: "#0b1846",
    stripBlue: "#3a7fe0",
    stripSliverColor: "#2f6cf0",
    /** Half the white's width, as a share of a stripe. */
    stripCore: [0.07, 0.005, 0.4, 0.001] as Dial,
    /** How far the blue reaches past the white before it is black, as a share of a stripe; and how much further below than above. */
    stripReach: [0.2, 0.02, 0.5, 0.005] as Dial,
    stripLower: [1.35, 0.5, 3, 0.01] as Dial,
    /** How softly the white turns blue at its edges (a share of the white's half-width). */
    stripSoft: [0.35, 0.02, 1.5, 0.01] as Dial,
    /** The sliver: how strong, where (a share of the white's half-width, from its edge; less than nothing, inside it), and how thin (a share of a stripe). */
    stripSliver: [0.85, 0, 1, 0.01] as Dial,
    stripSliverAt: [0, -0.6, 0.6, 0.01] as Dial,
    stripSliverWidth: [0.004, 0.001, 0.03, 0.0005] as Dial,
    /** Horizon: the sky away from the horizon, the ground away from it (by the horizon they are the top and bottom colors above), and how much of each stripe is ground (the rest is sky). */
    horizonSkyFar: "#9fb7e8",
    horizonGroundFar: "#5d93f2",
    horizonSplit: [0.45, 0.1, 0.9, 0.01] as Dial,
    /** How much of the sky stays white before it turns blue-grey: higher, a sharper turn. */
    horizonHold: [0, 0, 0.85, 0.01] as Dial,
    /** Bands: how far the blue reaches past each line (a share of the way to the next), and how blue. */
    gradientShoulder: [0.28, 0.02, 1, 0.01] as Dial,
    gradientBlue: [0.85, 0, 1, 0.01] as Dial,
    gradientBottom: "#1f6fe5",
    /** How gently the one turns into the other. */
    gradientSoftness: [0.45, 0.02, 1.5, 0.01] as Dial,
    /** A bright band where they meet: where, how wide, how bright. Its hard edges are what fringe with color. */
    band: "#ffffff",
    bandAt: [0.05, -0.9, 0.9, 0.01] as Dial,
    bandWidth: [0.03, 0.005, 0.3, 0.005] as Dial,
    bandGlow: [0.9, 0, 1, 0.01] as Dial,
    /** The gradient's own strengths: through the glass, in its shine, and how far its colors bend apart. */
    gradientRefract: [0.45, 0, 1, 0.01] as Dial,
    gradientReflect: [0.6, 0, 2, 0.01] as Dial,
    gradientDispersion: [0.06, 0, 0.15, 0.001] as Dial,
    /** Kept to the outside: how far out (a share of the radius) the gradient seen through the glass begins, rising to full toward the rim; the middle plain glass. 0, everywhere. */
    gradientInner: [0, 0, 0.9, 0.01] as Dial,
    /** A thin film's rainbow at the rim, and how white the edge is, as on the prism. */
    gradientIridescence: [0, 0, 1, 0.01] as Dial,
    gradientRim: [0, 0, 1, 0.01] as Dial,
    /** Prism: lying still under the orbs, so each shows what is under it. Pale blue and white in broad waves, the same lightness anywhere on the page, patches of blue glow, and a few fine bright lines that fringe with color through the glass. */
    prismLow: "#7fa5ea",
    prismHigh: "#f6f9ff",
    /** A soft blue glow in the backdrop, behind the glass. */
    prismGlow: "#5f9dff",
    prismGlowAmount: [0.38, 0, 1, 0.01] as Dial,
    /** How white its edge is. */
    prismRim: [0.45, 0, 1, 0.01] as Dial,
    /** How bright the lines are, how far apart (pixels, for a phone 768 tall), and how fine. */
    prismStreaks: [0.6, 0, 1.5, 0.01] as Dial,
    prismSpacing: [300, 40, 1200, 5] as Dial,
    prismSharpness: [30, 1, 80, 0.5] as Dial,
    /** The prism's own strengths: through the glass, in its shine, how far its colors bend apart, and a thin film's rainbow at the rim. */
    prismRefract: [0.6, 0, 1, 0.01] as Dial,
    prismReflect: [0.5, 0, 2, 0.01] as Dial,
    prismDispersion: [0.075, 0, 0.3, 0.001] as Dial,
    prismIridescence: [0.1, 0, 1, 0.01] as Dial,
  }, "reticle-filament-backdrop");
  /** The page: the research is only seen through the orbs, which reveal it; a light grid behind the phone instead. */
  const field = createSettingsKit("Field", {
    /** A flat look at the backdrop under the orb, in the bottom-left corner, the orb's place marked. Hidden for now. */
    preview: false,
    /** The research at all; off, only the grid and the backdrop. */
    research: true,
    /** The research only through the orbs. */
    onlyInOrbs: true,
    /** With it kept for the orbs, how much of it still shows on the page, and how blurred. */
    pageResearch: [0, 0, 1, 0.01] as Dial,
    /** On a gradient page, the color the research on the page is printed in (white on the dark ones). */
    pageInkColor: "#ffffff",
    pageBlur: [6, 0, 30, 0.5] as Dial,
    grid: true,
    gridOpacity: [0.05, 0, 0.3, 0.005] as Dial,
    /** Pixels between lines, for a phone 768 tall. */
    gridSize: [44, 8, 160, 1] as Dial,
    gridWeight: [1, 0.5, 3, 0.1] as Dial,
  }, "reticle-filament-field");
  /** One great orb where the phone was, the phone gone: it rolls on the spot while the world slides under it, as on a treadmill, so what is seen through it keeps changing. */
  const heroOrb = createSettingsKit("Hero orb", {
    show: false,
    /** Its radius, in pixels for a phone 768 tall. */
    size: [330, 80, 600, 1] as Dial,
    /** Pixels a second the world slides under it. */
    speed: [90, 0, 600, 1] as Dial,
    /** Degrees: the way it rolls (-90 up the page); the world slides the other way. */
    direction: [-90, -180, 180, 1] as Dial,
    /** Keep the phone (and its chat) in front of it, rather than taking its place. */
    phone: false,
    /** Side: the headline left, the orb right, where the phone was. Centered: the headline centred along the top, the orb centred below it. */
    layout: { type: "select" as const, options: ["Side", "Centered"], default: "Side" },
    /** Snap: aim each move so a piece of research comes to rest right under the middle of the orb. */
    seek: false,
    /** Landed, a facing pair of dashes (both ends of one axis) snaps in to point at it, and the dots come out of them once (glass tubes); by this share of the ring. */
    point: false,
    pointTravel: [0.42, 0, 0.8, 0.01] as Dial,
    /** At each pause, patches of dial ticks either side of it, a read head snapping along them to a result (from the Figma dial). Snap only. */
    patches: false,
    /** Hero viz: a ring of dashes round it that pulses as it lands, and callouts with what it found. Snap only. */
    viz: false,
    /** A very faint glow on the page around it, in the color of the backdrop under it. */
    glow: [0.08, 0, 0.6, 0.005] as Dial,
    /** Roll: at one even pace. Snap: a stretch at a time, quickly, a little past and back, then held. */
    motion: { type: "select" as const, options: ["Roll", "Snap"], default: "Roll" },
    /** Snap: how much of a full turn each move spins the orb, seconds it takes, seconds held, and how far past it goes before settling. */
    snapTurns: [0.8, 0.05, 3, 0.01] as Dial,
    snapTime: [1, 0.1, 3, 0.05] as Dial,
    snapHold: [1.1, 0, 5, 0.05] as Dial,
    snapOvershoot: [0.7, 0, 3, 0.05] as Dial,
    /** How much of each move it takes to get up to speed from rest: small, a steep, quick run-up. */
    snapRamp: [0.18, 0, 0.6, 0.01] as Dial,
    /** Each move a new way, rather than always the direction above. */
    snapVary: true,
  }, "reticle-filament-hero-orb");
  const cube = createSettingsKit("Cross", {
    show: false,
    color: "#1a85ff",
    /** How far its arms reach, as a share of the ball. */
    size: [0.3, 0.05, 0.9, 0.01] as Dial,
  }, "reticle-filament-cross-7");
  /** Through the glass the page turns the blue of the mark, as if seen on a screen. */
  const screen = createSettingsKit("Screen", {
    /** What the phone shows: the research chat, or the blood test conversation (from the Figma frame). */
    app: { type: "select" as const, options: ["Research", "Conversation"], default: "Research" },
    /** The hero: the phone with its orb, the orb on its dial (the centred "understand your case" section) with Roan's line transition under it, or a blank page with only the orbs. */
    hero: { type: "select" as const, options: ["Phone", "Orb", "Blank"], default: "Phone" },
    /** The page behind the hero: the paper, or dusk (a slate-blue gradient, top to bottom, the words in white). */
    background: { type: "select" as const, options: ["Paper", "Dusk"], default: "Paper" },
    /** The blank page's words: centred, or to the left (the headline and prompt 4.2% in, the logos top left). */
    align: { type: "select" as const, options: ["Center", "Left"], default: "Center" },
    on: true,
    /** The print seen through the glass. */
    rolling: "#161616",
    /** How much of the print's color the paper takes, under it. */
    tint: [0.1, 0, 1, 0.01] as Dial,
    /** The light gathered in the lower half of the glass. */
    gradient: false,
  }, "reticle-filament-screen-2");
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
  }, "reticle-filament-lamp");
  const glass = createSettingsKit("Glass", {
    body: "#a3906c",
    /** How solid its color is against what is behind it. */
    solid: [0.72, 0, 1, 0.01] as Dial,
    /** How bright it is where the lamp does not reach. */
    ambient: [0.27, 0, 1, 0.01] as Dial,
    reflection: [1, 0, 3, 0.01] as Dial,
    /** Gloss: a studio light in the polished glass, wherever the orb is: a hard hot spot with a soft bloom, a faint catch-light opposite, and a brighter rim. How strong, how large the spot, where round the ball it sits (degrees, 0 to the right, -90 up), and how far out from the middle (0, dead centre; 1, the rim). */
    gloss: [0, 0, 2, 0.01] as Dial,
    glossSize: [0.35, 0.05, 1, 0.01] as Dial,
    /** How soft the edge of the studio light's spot: 0, a hard disk; 1, a glow with no edge. */
    glossSoft: [0, 0, 1, 0.01] as Dial,
    glossAngle: [-130, -180, 180, 1] as Dial,
    glossOut: [0.55, 0, 0.95, 0.01] as Dial,
    /** Gloss: how much brighter its rim (the glass catching the room all round). */
    glossRim: [0.6, 0, 2, 0.01] as Dial,
    /** Pyrex wall: the edge drawn as a thin glass wall seen edge-on rather than a glow, all inside the outline: a crisp bright line at the very edge, a thin dark line just inside it, and a faint wide white rising toward them; brighter on the lit side (glossAngle). 0, off. Its thickness a share of the radius. */
    wall: [0, 0, 0.12, 0.001] as Dial,
    /** The research drawn back over the gradient seen through the glass, so it reads there: dark where the glass is light, light where it is dark. */
    inkOver: [0, 0, 1, 0.01] as Dial,
    /** How much the glass darkens toward its rim (as a ball turning away from the light); 0, the edge as light as the middle, to blend into a light page. */
    rimShade: [1, 0, 1, 0.01] as Dial,
    /** CSS pixels at the outline not looked through (the glass there bends light almost sideways and breaks into dots); the glass a little way in shown instead. */
    edgeHold: [1.25, 0, 4, 0.05] as Dial,
    /** The headline and the prompt bent through the glass as the research is (the real ones cut away under the orb). */
    bendWords: false,
    /** Cast glass: how uneven the surface is (light bending more here, less there, into odd streaks of light and dark), how small the lumps, and how much they run one way (above 1, in bands across). */
    wobble: [0, 0, 1, 0.01] as Dial,
    wobbleScale: [2.2, 0.5, 8, 0.05] as Dial,
    wobbleStretch: [2.5, 1, 6, 0.05] as Dial,
    /** A crisp hairline at the outline, its width in CSS pixels whatever the orb's size, and its color. */
    wallEdge: [0, 0, 1, 0.01] as Dial,
    wallEdgeWidth: [1.2, 0.5, 4, 0.05] as Dial,
    wallEdgeColor: "#8a8f99",
    wallLine: [1.1, 0, 3, 0.01] as Dial,
    wallDark: [0.55, 0, 1, 0.01] as Dial,
    wallHaze: [0.22, 0, 1, 0.01] as Dial,
    /** Pyrex wall: a broad soft light (a large softbox) reflected across the lit side, fading in toward its edge; how strong and how wide. */
    softbox: [0, 0, 1.5, 0.01] as Dial,
    softboxSize: [0.55, 0.05, 1, 0.01] as Dial,
    /** Pyrex wall: a faint surface texture on the glass, turning with it as it rolls, seen only where the light is in it; how strong and how fine. */
    texture: [0, 0, 1, 0.01] as Dial,
    textureScale: [9, 1, 40, 0.5] as Dial,
    magnify: [1.5, 0.6, 4, 0.05] as Dial,
    refraction: [1.32, 1.05, 1.8, 0.01] as Dial,
    dispersion: [0.003, 0, 0.1, 0.001] as Dial,
    /** The color of the glass as seen: how saturated and how bright (1, as it is). */
    saturation: [1, 0.5, 2, 0.01] as Dial,
    brightness: [1, 0.7, 1.4, 0.01] as Dial,
    /** Flocking (Roll › flock), the smaller orbs' color: the leader keeps the two above, clearer. */
    flockSaturation: [1.3, 0.5, 2, 0.01] as Dial,
    flockBrightness: [1.05, 0.7, 1.4, 0.01] as Dial,
    /** A glow just outside its edge, in the colors of the glass there; how strong, and how far out (a share of the radius). */
    edgeGlow: [0, 0, 1, 0.01] as Dial,
    edgeGlowWidth: [0.18, 0.02, 0.6, 0.01] as Dial,
    ink: [0.66, 0, 1, 0.01] as Dial,
    chartInk: "#16140d",
    /** How much of what has faded from the page is seen through the glass. */
    reveal: [0.7, 0, 1, 0.01] as Dial,
    /** How far they fade into the page, as the charts do. */
    fade: [0, 0, 1, 0.01] as Dial,
  }, "reticle-filament-glass-lit-2");
  const pool = createSettingsKit("Pool of light", {
    height: [0.1, -0.7, 0.8, 0.01] as Dial,
    bow: [0.3, -0.5, 1, 0.01] as Dial,
    reach: [0.95, 0.6, 1, 0.005] as Dial,
    softness: [1.8, 0.3, 4, 0.01] as Dial,
    /** How gradually it gathers toward its far side. */
    gather: [0.6, 0, 1, 0.01] as Dial,
    fringe: [1.05, 0, 3, 0.01] as Dial,
    band: [0.7, 0, 1, 0.01] as Dial,
  }, "reticle-filament-pool");
  const reticle = createSettingsKit("Reticle", {
    /** At each stop the glass gives way to an outline. */
    show: false,
    color: "#000000",
    /** Shares of the radius. */
    weight: [0.007, 0.002, 0.04, 0.0005] as Dial,
    size: [1, 0.5, 1.3, 0.01] as Dial,
  }, "reticle-filament-reticle-4");
  const page = createSettingsKit("Page", {
    page: "#0d0d0d",
    phone: "#161616",
    charts: "#eceae4",
    /** What the field highlights: the blue of the mark. */
    accent: "#3b9bff",
    opacity: [0.62, 0, 1, 0.01] as Dial,
    size: [1, 0.6, 1.8, 0.01] as Dial,
    /** Where across the page the charts begin to show, and where they are at full strength. */
    fadeFrom: [0.44, 0, 1, 0.005] as Dial,
    fadeTo: [0.9, 0.05, 1.3, 0.005] as Dial,
    /** How deep the fade at the top and bottom is. */
    edges: [0.35, 0.01, 1, 0.01] as Dial,
  }, "reticle-filament-page-right");
  /** What daylight changes; everything else is shared with the dark. */
  const day = createSettingsKit("Light mode", {
    page: "#f7f7f5",
    phone: "#fdfdfb",
    charts: "#22221e",
    accent: "#1a85ff",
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
  }, "reticle-filament-day-2");
  const entrance = createSettingsKit("Entrance", {
    replay: { type: "action" as const, label: "Replay" },
    startSize: [0.6, 0.1, 1.5, 0.01] as Dial,
    hold: [0, 0, 6, 0.05] as Dial,
    seconds: [3, 0.3, 8, 0.05] as Dial,
    quick: [26, 1, 40, 0.5] as Dial,
    slow: [0.22, 0, 1, 0.01] as Dial,
    fadeIn: [0.15, 0.05, 6, 0.05] as Dial,
  }, "reticle-filament-entrance", false, (action) => {
    if (action === "replay") onReplay();
  });
  /** The page gradient, behind everything (Screen › background: Dusk; not the orbs' own gradient): three colours down the page, where the middle one falls, and a tilt. */
  const dusk = createSettingsKit("Page gradient", {
    top: "#200A1A",
    middle: "#57465E",
    bottom: "#8C8BA0",
    /** How far down the page the middle colour sits. */
    middleAt: [0.5, 0.05, 0.95, 0.01] as Dial,
    /** Degrees the gradient is turned from straight down. */
    angle: [0, -60, 60, 1] as Dial,
    /** Where (down the page) the bottom colour is reached; past it the gradient fades into the paper of the page below. The three colours keep to above it. */
    fadeAt: [0.72, 0.4, 1, 0.01] as Dial,
  }, "reticle-filament-dusk");
  /** Petri dish: the research laid flat on a plane seen from above at an angle, and the orb a disk of glass sliding across it (Roll moves it). */
  const petri = createSettingsKit("Petri dish", {
    on: false,
    /** Degrees the camera looks down at the field (35.26 is true isometric), and turned about it. */
    elevation: [60, 10, 90, 0.01] as Dial,
    azimuth: [45, -180, 180, 1] as Dial,
    /** The disk: its thickness and the rounding of its edge, as shares of its radius; how strongly it bends. */
    thickness: [0.12, 0.01, 0.4, 0.005] as Dial,
    bevel: [0.035, 0, 0.2, 0.005] as Dial,
    ior: [1.5, 1, 2.3, 0.01] as Dial,
    /** The field: its research faint, bright under the lens, magnified there, and its size on the plane. */
    faint: [0.11, 0, 0.4, 0.005] as Dial,
    reveal: [0.85, 0, 1, 0.01] as Dial,
    magnify: [1.25, 1, 3, 0.01] as Dial,
    fieldScale: [1, 0.3, 3, 0.01] as Dial,
    /** The grid on the field: how strong, and how far apart its lines (page pixels). */
    grid: [0.06, 0, 0.5, 0.005] as Dial,
    gridSize: [48, 8, 200, 1] as Dial,
    /** How bright the studio is in the glass: its reflections. */
    gloss: [1.6, 0, 4, 0.01] as Dial,
    /** Its shadow on the field, and the crescent of light it gathers there. */
    shadow: [0.6, 0, 1, 0.01] as Dial,
    caustic: [0.35, 0, 1.5, 0.01] as Dial,
    /** Degrees it leans into its way at full pace. */
    lean: [4, 0, 15, 0.1] as Dial,
    /** The wall: its width on the top face (a share of the radius), and how much light it carries (edge-lit, bright white, as the end of a glass tube). */
    rim: [0.1, 0.01, 0.4, 0.005] as Dial,
    rimGlow: [0.55, 0, 2, 0.01] as Dial,
    /** How far the colors split as the glass bends them. */
    aberration: [6, 0, 20, 0.1] as Dial,
    accent: "#3a7fe0",
  }, "reticle-filament-petri");
  return { appearance, roll, filament, backdrop, field, heroOrb, cube, screen, lamp, glass, pool, reticle, page, day, entrance, dusk, petri };
}
