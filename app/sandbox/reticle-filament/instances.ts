import type { mountReticleControls } from "./controls";

type Dials = ReturnType<typeof mountReticleControls>;
type Value = number | boolean | string;
/** The panels an instance holds: everything about the orbs. Each is reset to its defaults first, so an instance looks the same whichever came before. */
const PANELS = ["roll", "filament", "backdrop", "field", "heroOrb", "cube", "screen", "lamp", "glass", "pool", "reticle", "day", "dusk", "page", "petri"] as const;
type Panel = (typeof PANELS)[number];

export interface Instance {
  name: string;
  set: Partial<Record<Panel, Record<string, Value>>>;
  /** Saved from the panels here, rather than made in code. */
  saved?: boolean;
  /** Kept in the archive, out of the bar. */
  archived?: boolean;
}

const GRADIENT_PRISM = {
  kind: "Gradient",
  gradientProfile: "Bands",
  gradientScale: 330,
  gradientDispersion: 0.085,
  gradientIridescence: 0.12,
  gradientRim: 0.3,
};

const HERO_DOTS_BACKDROP = {
  ...GRADIENT_PRISM,
  gradientProfile: "Horizon",
  gradientScale: 900,
  gradientBottom: "#5c98ff",
  horizonGroundFar: "#a3c5ff",
  band: "#fff0f6",
  // A soft horizon, and delicate fringes, so the color runs smooth.
  bandWidth: 0.06,
  bandGlow: 0.9,
  // Ground 260px of each 900px stripe: the blue as it was, and the white sky longer.
  horizonSplit: 0.289,
  // The white holds, then turns to blue more sharply.
  horizonHold: 0.45,
  gradientRefract: 0.75,
  gradientDispersion: 0.05,
  gradientIridescence: 0.03,
};

/** The orb setups we are working on, tabbed through in the bar at the bottom. Only what differs from the panels' defaults. */
export const INSTANCES: Instance[] = [
  // Blue gradient's color, lying still under the orbs, with the prism's color bending: its edges fringe, a thin film's rainbow at the rim, the edge white.
  // Every orb with a bright line and blue crossing it, wherever it is: the look of the best spot, everywhere.
  // Its backdrop the same as Hero dots: level stripes of blue ground, a soft horizon, and a long white sky.
  // Stripes scaled to its smaller orbs (121 to the hero orb's 330), so the stripes sit against each orb exactly as on Hero dots.
  { name: "Gradient prism", set: { backdrop: { ...HERO_DOTS_BACKDROP, gradientScale: Math.round((900 * 121) / 330) } }, archived: true },
  // Gradient prism with the reticle started again: a dash at each end of the x, y and z axes, and nothing else.
  { name: "Axes", set: { filament: { style: "Axes" }, backdrop: GRADIENT_PRISM }, archived: true },
  { name: "Six circles", set: { filament: { style: "Six circles", poles: false }, backdrop: GRADIENT_PRISM }, archived: true },
  // No phone: one great orb in its place, rolling on the spot over the gradient prism.
  { name: "Hero orb", set: { heroOrb: { show: true }, backdrop: GRADIENT_PRISM }, archived: true },
  // The hero orb moving a stretch at a time, snapping, and holding; no research behind it.
  { name: "Hero snap", set: { heroOrb: { show: true, motion: "Snap" }, backdrop: GRADIENT_PRISM, field: { research: false } }, archived: true },
  // Hero snap over a dramatic horizon, as in the glass-icon reference, in our colors and never dark: a light sky, a hard bright band, a deep blue ground.
  {
    name: "Hero horizon",
    set: {
      heroOrb: { show: true, motion: "Snap" },
      field: { research: false },
      // The cross gone from the middle: only a dash at each end of the axes, by the ring, gliding in toward one another and back.
      filament: { cross: "End dashes", crossTravel: 0.25 },
      backdrop: {
        ...GRADIENT_PRISM,
        gradientProfile: "Horizon",
        gradientScale: 900,
        gradientBottom: "#5c98ff",
        horizonGroundFar: "#a3c5ff",
        band: "#fff0f6",
        // A soft horizon, and delicate fringes, so the color runs smooth.
        bandWidth: 0.06,
        bandGlow: 0.9,
        // Ground 260px of each 900px stripe: the blue as it was, and the white sky longer.
        horizonSplit: 0.289,
        // The white holds, then turns to blue more sharply.
        horizonHold: 0.45,
        gradientRefract: 0.75,
        gradientDispersion: 0.05,
        gradientIridescence: 0.03,
      },
    },
    archived: true,
  },
  // Hero horizon with the end dashes held still, two dots coming out of each one's inner end and fading away.
  {
    name: "Hero dots",
    set: {
      heroOrb: { show: true, motion: "Snap" },
      field: { research: false },
      // The end dashes gliding in toward the middle and back out together, the dots coming out of them.
      filament: { cross: "End dashes", dots: true, crossTravel: 0.25 },
      backdrop: {
        ...GRADIENT_PRISM,
        gradientProfile: "Horizon",
        gradientScale: 900,
        gradientBottom: "#5c98ff",
        horizonGroundFar: "#a3c5ff",
        band: "#fff0f6",
        // A soft horizon, and delicate fringes, so the color runs smooth.
        bandWidth: 0.06,
        bandGlow: 0.9,
        // Ground 260px of each 900px stripe: the blue as it was, and the white sky longer.
        horizonSplit: 0.289,
        // The white holds, then turns to blue more sharply.
        horizonHold: 0.45,
        gradientRefract: 0.75,
        gradientDispersion: 0.05,
        gradientIridescence: 0.03,
      },
    },
    archived: true,
  },
  // Hero dots with only the gradient's color changed: violet ground, lilac sky, a warm horizon.
  {
    name: "Hero dots violet",
    set: {
      heroOrb: { show: true, motion: "Snap" },
      field: { research: false },
      // The end dashes gliding in toward the middle and back out together, the dots coming out of them.
      filament: { cross: "End dashes", dots: true, crossTravel: 0.25 },
      // Dialed in the Backdrop panel: a deep navy ground fading to pale lavender-white, a pale blue sky, a warm horizon.
      backdrop: {
        kind: "Gradient",
        gradientProfile: "Horizon",
        gradientScale: 900,
        gradientTop: "#ffffff",
        gradientBottom: "#14347b",
        horizonSkyFar: "#cee2fc",
        horizonGroundFar: "#dee3fe",
        horizonSplit: 0.29,
        horizonHold: 0.45,
        band: "#fff2e8",
        bandWidth: 0.06,
        bandGlow: 0.9,
        gradientRefract: 0.75,
        gradientReflect: 0.6,
        gradientDispersion: 0.05,
        gradientIridescence: 0.03,
        gradientRim: 0.3,
      },
    },
    archived: true,
  },
  // Hero viz: a ring of dashes round the hero orb that pulses as it lands on a spot in the research, and callouts with what it found.
  {
    name: "Hero viz",
    set: {
      // It spins, sliding the research under it, lands on a spot and holds: the dash ring pulses and the callouts say what it found.
      heroOrb: { show: true, motion: "Snap", size: 245, snapHold: 3.2, viz: true },
      // The whole field of research, faint and a little blurred on the page; sharp under the orb.
      field: { research: true, pageResearch: 0.22, pageBlur: 6 },
      // Our reticle inside: the end dashes gliding in and out, the dots coming out of them.
      filament: { cross: "End dashes", dots: true, crossTravel: 0.25 },
      // Dialed in the Backdrop panel: a deep navy ground fading to pale lavender-white, a pale blue sky, a warm horizon.
      backdrop: {
        kind: "Gradient",
        gradientProfile: "Horizon",
        gradientScale: 900,
        gradientTop: "#ffffff",
        gradientBottom: "#14347b",
        horizonSkyFar: "#cee2fc",
        horizonGroundFar: "#dee3fe",
        horizonSplit: 0.29,
        horizonHold: 0.45,
        band: "#fff2e8",
        bandWidth: 0.06,
        bandGlow: 0.9,
        gradientRefract: 0.75,
        gradientReflect: 0.6,
        gradientDispersion: 0.05,
        gradientIridescence: 0.03,
        gradientRim: 0.3,
      },
    },
    archived: true,
  },
  // Hero viz with the reticle refined: no ring (it read as navigation), the dashes out at the edge of the glass as on the Axes orbs, and the lines in clear glass.
  {
    name: "Hero viz glass",
    set: {
      // It spins, sliding the research under it, lands on a spot and holds: the dash ring pulses and the callouts say what it found.
      heroOrb: { show: true, motion: "Snap", size: 245, snapHold: 3.2, viz: true },
      // The whole field of research, faint and a little blurred on the page; sharp under the orb.
      field: { research: true, pageResearch: 0.22, pageBlur: 6 },
      // Our reticle inside: the end dashes gliding in and out, the dots coming out of them.
      filament: { cross: "End dashes", dots: true, crossTravel: 0.12, ring: false, glass: true, tubes: true, size: 1, crossFrom: 0.74, crossTo: 0.9, dotTravel: 0.05, weight: 2.8, hexBend: 0.3, hexShine: 0.35, hexEdge: 0.25, hexFrost: 0.08 },
      // Dialed in the Backdrop panel: a deep navy ground fading to pale lavender-white, a pale blue sky, a warm horizon.
      backdrop: {
        kind: "Gradient",
        gradientProfile: "Horizon",
        gradientScale: 900,
        gradientTop: "#ffffff",
        gradientBottom: "#14347b",
        horizonSkyFar: "#cee2fc",
        horizonGroundFar: "#dee3fe",
        horizonSplit: 0.29,
        horizonHold: 0.45,
        band: "#fff2e8",
        bandWidth: 0.06,
        bandGlow: 0.9,
        gradientRefract: 0.75,
        gradientReflect: 0.6,
        gradientDispersion: 0.05,
        gradientIridescence: 0.03,
        gradientRim: 0.3,
      },
    },
    archived: true,
  },
  // Hero viz glass with the headline, note and buttons centred along the top, and the orb, a little larger, centred below.
  {
    name: "Hero viz centered",
    set: {
      // It spins, sliding the research under it, lands on a spot and holds: the dash ring pulses and the callouts say what it found.
      // Only the orb: no dash ring, no callouts.
      heroOrb: { show: true, motion: "Snap", size: 275, viz: false, layout: "Centered", seek: true, point: true, snapTime: 1.9, snapTurns: 1, snapHold: 4, patches: true },
      // The whole field of research, faint and a little blurred on the page; sharp under the orb.
      field: { research: true, pageResearch: 0.22, pageBlur: 6 },
      // Our reticle inside: the end dashes gliding in and out, the dots coming out of them.
      filament: { cross: "End dashes", dots: true, crossTravel: 0, ring: false, glass: true, tubes: true, arcs: true, size: 1, crossFrom: 0.74, crossTo: 0.9, dotTravel: 0.05, weight: 2.8, hexBend: 0.3, hexShine: 0.35, hexEdge: 0.25, hexFrost: 0.08 },
      // Dialed in the Backdrop panel: a deep navy ground fading to pale lavender-white, a pale blue sky, a warm horizon.
      backdrop: {
        kind: "Gradient",
        gradientProfile: "Horizon",
        gradientScale: 900,
        gradientTop: "#ffffff",
        gradientBottom: "#14347b",
        horizonSkyFar: "#cee2fc",
        horizonGroundFar: "#dee3fe",
        horizonSplit: 0.29,
        horizonHold: 0.45,
        band: "#fff2e8",
        bandWidth: 0.06,
        bandGlow: 0.9,
        gradientRefract: 0.75,
        gradientReflect: 0.6,
        gradientDispersion: 0.05,
        gradientIridescence: 0.03,
        gradientRim: 0.3,
      },
    },
    archived: true,
  },
  // The two columns with the phone and its conversation; the small orbs, styled as on Hero viz centered, come out from under the phone to search while it thinks.
  {
    name: "Hero viz phone",
    set: {
      // The small orbs again, at home under the phone: out to search while it thinks, back under once it has answered.
      // Smaller again (15% twice); straight, quick moves to somewhere new on each step of the thinking.
      roll: { home: "Phone", size: 88, roam: 0, speed: 560 },
      // The phone shows the blood test conversation.
      screen: { app: "Conversation" },
      field: { research: true, pageResearch: 0.22, pageBlur: 6 },
      // Rings of dots near the edge of the glass: one ring at rest, three as it rolls (after the new orb in Diego’s photos).
      filament: { style: "Dot rings", color: "#1e1e1e", poles: false, ringDot: 0.018 },
      backdrop: {
        kind: "Gradient",
        gradientProfile: "Horizon",
        // Stripes scaled to the small orbs as they are to the hero orb.
        gradientScale: Math.round((900 * 121) / 275),
        gradientTop: "#ffffff",
        gradientBottom: "#14347b",
        horizonSkyFar: "#cee2fc",
        horizonGroundFar: "#dee3fe",
        horizonSplit: 0.29,
        horizonHold: 0.45,
        band: "#fff2e8",
        bandWidth: 0.06,
        bandGlow: 0.9,
        gradientRefract: 0.75,
        gradientReflect: 0.6,
        gradientDispersion: 0.05,
        gradientIridescence: 0.03,
        gradientRim: 0.3,
      },
    },
    archived: true,
  },
  // Hero viz phone, the orbs growing as they come out from under the phone and shrinking as they go back.
  {
    name: "Hero viz phone grow",
    archived: true,
    set: {
      // The small orbs again, at home under the phone: out to search while it thinks, back under once it has answered.
      // Smaller again (15% twice); straight, quick moves to somewhere new on each step of the thinking.
      roll: { home: "Phone", shrinkHome: true, size: 88, roam: 0, speed: 560, traces: true, count: 1, centerBand: true },
      // A little less shadow under the orbs (0.36 by default).
      day: { shadow: 0.22 },
      // Clearer in the middle (less magnified and bent), brighter and more saturated, and a glow round the edge in its own colors.
      glass: { magnify: 1.12, refraction: 1.2, saturation: 1.3, brightness: 1.05, edgeGlow: 0.55, edgeGlowWidth: 0.22 },
      // The phone shows the blood test conversation.
      screen: { app: "Conversation" },
      field: { research: true, pageResearch: 0.22, pageBlur: 6 },
      // Rings of dots near the edge of the glass: one ring at rest, three as it rolls (after the new orb in Diego’s photos).
      filament: { style: "Dot rings", color: "#1e1e1e", poles: false, ringDot: 0.018 },
      backdrop: {
        kind: "Gradient",
        gradientProfile: "Horizon",
        // One repeat of the gradient 2.7 orb radii long (as on the section's orb), so no one colour covers most of an orb.
        gradientScale: Math.round(2.7 * 88),
        gradientTop: "#ffffff",
        gradientBottom: "#14347b",
        horizonSkyFar: "#cee2fc",
        horizonGroundFar: "#dee3fe",
        horizonSplit: 0.29,
        horizonHold: 0.45,
        band: "#fff2e8",
        bandWidth: 0.06,
        bandGlow: 0.9,
        gradientRefract: 0.75,
        gradientReflect: 0.6,
        gradientDispersion: 0.05,
        gradientIridescence: 0.03,
        gradientRim: 0.3,
      },
    },
  },
  // Gradient prism's page, with one orb styled as on Hero viz centered (not so large), going over everything (headline, phone and all) and across the whole field.
  {
    name: "Roaming orb",
    set: {
      roll: { count: 1, size: 170, onTop: true, anywhere: true },
      filament: { cross: "End dashes", dots: true, crossTravel: 0, ring: false, glass: true, tubes: true, size: 1, crossFrom: 0.74, crossTo: 0.9, dotTravel: 0.05, weight: 2.8, hexBend: 0.3, hexShine: 0.35, hexEdge: 0.25, hexFrost: 0.08 },
      backdrop: {
        kind: "Gradient",
        gradientProfile: "Horizon",
        // Stripes scaled to this orb as they are to the hero orb.
        gradientScale: Math.round((900 * 170) / 275),
        gradientTop: "#ffffff",
        gradientBottom: "#14347b",
        horizonSkyFar: "#cee2fc",
        horizonGroundFar: "#dee3fe",
        horizonSplit: 0.29,
        horizonHold: 0.45,
        band: "#fff2e8",
        bandWidth: 0.06,
        bandGlow: 0.9,
        gradientRefract: 0.75,
        gradientReflect: 0.6,
        gradientDispersion: 0.05,
        gradientIridescence: 0.03,
        gradientRim: 0.3,
      },
    },
    archived: true,
  },
  // Hero dots with the six glass circles inside instead of the reticle.
  {
    name: "Hero circles",
    set: {
      heroOrb: { show: true, motion: "Snap" },
      field: { research: false },
      // The rings bend the light more strongly, and a touch thicker and more frosted, so they read in the big orb.
      filament: { style: "Six circles", poles: false, hexBend: 0.36, hexTube: 0.046, hexFrost: 0.06 },
      backdrop: {
        ...GRADIENT_PRISM,
        gradientProfile: "Horizon",
        gradientScale: 900,
        gradientBottom: "#5c98ff",
        horizonGroundFar: "#a3c5ff",
        band: "#fff0f6",
        // A soft horizon, and delicate fringes, so the color runs smooth.
        bandWidth: 0.06,
        bandGlow: 0.9,
        // Ground 260px of each 900px stripe: the blue as it was, and the white sky longer.
        horizonSplit: 0.289,
        // The white holds, then turns to blue more sharply.
        horizonHold: 0.45,
        gradientRefract: 0.75,
        gradientDispersion: 0.05,
        gradientIridescence: 0.03,
      },
    },
    archived: true,
  },
  // Hero circles with flat glass disks, like coins, in place of the rings.
  {
    name: "Hero disks",
    set: {
      heroOrb: { show: true, motion: "Snap" },
      field: { research: false },
      // The rings bend the light more strongly, and a touch thicker and more frosted, so they read in the big orb.
      filament: { style: "Six circles", poles: false, hexShape: "Disks", hexBend: 0.36, hexTube: 0.06, hexFrost: 0.06 },
      backdrop: {
        ...GRADIENT_PRISM,
        gradientProfile: "Horizon",
        gradientScale: 900,
        gradientBottom: "#5c98ff",
        horizonGroundFar: "#a3c5ff",
        band: "#fff0f6",
        // A soft horizon, and delicate fringes, so the color runs smooth.
        bandWidth: 0.06,
        bandGlow: 0.9,
        // Ground 260px of each 900px stripe: the blue as it was, and the white sky longer.
        horizonSplit: 0.289,
        // The white holds, then turns to blue more sharply.
        horizonHold: 0.45,
        gradientRefract: 0.75,
        gradientDispersion: 0.05,
        gradientIridescence: 0.03,
      },
    },
    archived: true,
  },
  // Earlier looks, kept in the archive.
  { name: "Stripes", set: { backdrop: { kind: "Stripes" } }, archived: true },
  { name: "Blue gradient", set: { backdrop: { kind: "Gradient" } }, archived: true },
  { name: "Prism glass", set: { backdrop: { kind: "Prism" } }, archived: true },
];

// Orb hero: Hero viz phone grow's orb and glass, but the hero is the orb on its dial (headline and points centred), with Roan's line transition as the first section under it.
{
  const grow = INSTANCES.find((instance) => instance.name === "Hero viz phone grow");
  if (grow) INSTANCES.push({ name: "Orb hero", archived: true, set: { ...grow.set, screen: { ...(grow.set.screen ?? {}), hero: "Orb" } } });
  // Dusk: the phone hero on a slate-blue gradient (after the reference), our orbs, and the gradient preview back to tune the backdrop the orbs see.
  if (grow) INSTANCES.push({ name: "Dusk", archived: true, set: { ...grow.set, roll: { ...(grow.set.roll ?? {}), count: 2, size: 119 /* 101 on screen: the orbs are sized by the phone, 15% smaller here */, sides: true, follow: false, home: "Edges", shrinkHome: false, rest: 0.8, roam: 1.4, speed: 420 }, backdrop: { ...(grow.set.backdrop ?? {}), gradientScale: Math.round(2.7 * 119), gradientTop: "#fbf8ff", gradientBottom: "#3b2c58", horizonSkyFar: "#e6dcf0", horizonGroundFar: "#b8b0d8", band: "#ffe8ec", gradientIridescence: 0.015, gradientDispersion: 0.03 }, glass: { ...(grow.set.glass ?? {}), saturation: 1.05, brightness: 1.03 }, screen: { ...(grow.set.screen ?? {}), background: "Dusk" }, field: { ...(grow.set.field ?? {}), preview: true } } });
  // Three orbs: a blank page (the blue page gradient) with a flock of three, each half the size of the one before, roaming the whole screen together; Hero viz phone grow's orbs (glass and orb gradient), their color kept off the middle at rest.
  const dusk = INSTANCES.find((instance) => instance.name === "Dusk");
  if (dusk && grow) INSTANCES.push({ name: "Three orbs", set: { ...dusk.set, roll: { ...(dusk.set.roll ?? {}), count: 3, size: 211 /* the large one (150, then 15%, 25% and 15% larger, then 15% smaller); then half (105) and a quarter (53) */, speed: 560 /* a third faster at full pace, eased in and out as ever */, rest: 2.4 /* three times Dusk's: a long, calm hold at each place */, flock: true, clearAtRest: true, restPoints: true, sides: false, anywhere: true, traces: false, centerBand: true, bandAt: 0.62 /* at rest, the band low in the glass: the middle clear */ }, backdrop: { ...(grow.set.backdrop ?? {}), gradientDispersion: 0.08 /* more color split at the edges (0.05) */ }, glass: { ...(grow.set.glass ?? {}), flockSaturation: 1.3, flockBrightness: 1.05, dispersion: 0.018 /* the field, too, fringes in color toward the rim (0.003); the middle kept sharp */ }, screen: { ...(dusk.set.screen ?? {}), hero: "Blank" }, dusk: { ...(dusk.set.dusk ?? {}), top: "#002432", middle: "#00678F" /* halfway: the two-stop gradient as given */, bottom: "#00AAEC", middleAt: 0.5, angle: 0, fadeAt: 1 }, field: { ...(dusk.set.field ?? {}), preview: false, pageResearch: 0 /* the page itself blank: the research only through the orbs */ } } });
}

// Three orbs · Left: Three orbs, the headline and prompt to the left again, the logos top left; and each orb resting where the rest composer puts it, in each of three resting states.
{
  const three = INSTANCES.find((instance) => instance.name === "Three orbs");
  if (three) INSTANCES.push({ name: "Three orbs · Left", set: { ...three.set, roll: { ...(three.set.roll ?? {}), poses: true /* each orb rests where the rest composer puts it */, size: 281 /* a third larger than Three orbs' 211; then 140 and 70 */ }, screen: { ...(three.set.screen ?? {}), align: "Left" }, field: { ...(three.set.field ?? {}), pageResearch: 0.12 /* the research faint on the page itself, on the right (as with the phone), in white, much lighter than there (0.22) */, pageBlur: 4 }, page: { fadeFrom: 0.16, fadeTo: 0.6 /* the research shows from well left of the middle (0.44 to 0.9 with the phone) */ }, dusk: { ...(three.set.dusk ?? {}), top: "#002766", middle: "#0069A9" /* halfway: the two-stop gradient as given */, bottom: "#00AAEC" } } });
}

// One orb: Three orbs' look (glass, orb gradient, the blue page), but one large orb, rolling from one point to another and back,
// resting at each. For stills, mostly: two places it is always in. First in the bar, so the page opens on it.
{
  const three = INSTANCES.find((instance) => instance.name === "Three orbs");
  if (three) INSTANCES.splice(INSTANCES.indexOf(three), 0, { name: "One orb", set: { ...three.set, roll: { ...(three.set.roll ?? {}), count: 1, size: 255 /* 15% smaller than 300 */, restPoints: false, poses: false, between: true, speed: 420, rest: 2.4, clearAtRest: false, bandAlways: true /* one look throughout: no clearing to white at rest, no sliding of the gradient as it lands and sets off */ }, field: { ...(three.set.field ?? {}), preview: true /* the gradient preview back, bottom left */ } } });
}

// Three orbs · Pulse: Three orbs, a slight pulse in size as they land at each resting point, and in each lens six circles round its outer edge (to be lit with the callouts).
{
  const three = INSTANCES.find((instance) => instance.name === "Three orbs");
  if (three) INSTANCES.push({ name: "Three orbs · Pulse", set: { ...three.set, roll: { ...(three.set.roll ?? {}), landPulse: 0.06, landPulseTime: 0.55, landPulseStagger: 0.16, landPulseLead: 0.35 }, filament: { ...(three.set.filament ?? {}), style: "Circle ring" /* six filled circles in the glass near its edge, turning with it, in place of the rings of dots */ } } });
}

// Glass strip: One orb, seeing the lit-glass strip (after the martini glass on black): a white strip with a thin blue sliver along
// each edge, soft blue either side falling to navy and black. One strip about each orb's width and a half apart, so one crosses it.
{
  const one = INSTANCES.find((instance) => instance.name === "One orb");
  if (one) INSTANCES.splice(INSTANCES.indexOf(one) + 1, 0, { name: "Glass strip", set: { ...one.set, backdrop: { ...(one.set.backdrop ?? {}), gradientProfile: "Strip", gradientPhase: 0.5, gradientScale: 300 /* strips between two and three times as often down the page (765 at first) */, gradientTop: "#ffffff", gradientDispersion: 0.012 /* white on black splits hard: a faint fringe only (0.08 on Three orbs went peach and cyan across the whole glass) */, gradientRefract: 0.92 /* the strip and its black nearly all of what is seen through it (0.75) */, gradientBottom: "#0b1846", band: "#dfeaff" /* its shine too: white above, navy below, a cool line between (Dusk's were purple and pink, warming the rim) */, gradientIridescence: 0, stripCore: 0.0833, stripReach: 0.255, stripSliverWidth: 0.0064, gradientInner: 0.5 /* the strip and its colours kept to the outer part of the glass, the middle plain */ /* the white 25 units each side of its middle (half as tall again as at first), the blue and the sliver as they were on the page */ }, roll: { ...(one.set.roll ?? {}), centerBand: false, bandAlways: false /* the field as it lies: the strips pass through the glass as it crosses them */, snapBand: true, bandAt: -0.1 /* each resting point nudged onto a strip, so one crosses the glass just below its middle there */, fromX: 0.22, fromY: 0.39, toX: 0.78, toY: 0.65 /* top left to bottom right; resting about 13% of the page lower than at first (the strip slid half a repeat to meet them, gradientPhase) */ }, dusk: { ...(one.set.dusk ?? {}), top: "#000000", middle: "#000000", bottom: "#000000", fadeAt: 1 /* the page flat black, no gradient */ }, day: { ...(one.set.day ?? {}), haze: 0 /* no lamp haze on the page: it would glow up the black */ }, field: { ...(one.set.field ?? {}), pageResearch: 0.11, pageBlur: 1 /* the research across the whole page, in white, faint but easily made out */ }, glass: { ...(one.set.glass ?? {}), gloss: 1.6, glossSize: 0.7, glossRim: 0.8 /* polished: a large hard studio light upper left, a catch-light lower right, a bright rim */ } } });
}

// Glass strip inverse: Glass strip with its gradient turned over: the strip black, the black about it white, the navy pale; the blue and the sliver kept blue.
// Petri dish: Glass strip's black page, but the field laid flat on a plane seen from above at an angle, and the orb a flat disk of glass sliding across it.
{
  const strip = INSTANCES.find((instance) => instance.name === "Glass strip");
  if (strip) {
    const at = INSTANCES.indexOf(strip) + 1;
    INSTANCES.splice(at, 0, { name: "Glass strip inverse", set: { ...strip.set, backdrop: { ...(strip.set.backdrop ?? {}), gradientTop: "#000000" /* the strip */, stripDark: "#ffffff", stripNavy: "#d6e2f7", band: "#1a2236" /* its shine dark where it was light */, gradientBottom: "#eef3ff" } } });
    // Pyrex: Glass strip inverse with the edge of the Pyrex flask: no glow outside the glass; inside its edge a crisp bright line, a thin dark line, a faint white rising to them; a broad soft light across the lit side with a faint texture in it.
    const inverse = INSTANCES[at];
    INSTANCES.splice(at + 1, 0, { name: "Pyrex", set: { ...inverse.set, backdrop: { ...(inverse.set.backdrop ?? {}), gradientRim: 0 /* no flat white rim */, gradientInner: 0 /* Glass strip inverse's gradient (the strip black, white about it), right through the glass: no plain middle, so no dark disk in it */ }, glass: { ...(inverse.set.glass ?? {}), edgeGlow: 0.22, edgeGlowWidth: 0.12 /* a light glow just outside the edge (0.55 and 0.22 on the others) */, inkOver: 0.85 /* the research still bright through the glass, over the gradient */, glossRim: 0, gloss: 0.9, glossSize: 0.4, wall: 0.035, wallLine: 1.1, wallEdge: 0.6 /* the grey hairline at the outline, crisp, 1.2 CSS px */, wallDark: 0.55, wallHaze: 0.22, softbox: 0.35, softboxSize: 0.55, texture: 0.35, textureScale: 9, chartInk: "#dfe6f2" /* the research pale in the dark glass */ }, day: { ...(inverse.set.day ?? {}), page: "#050608" /* the glass dark inside, as the flask on black: the wall's lines and haze read against it */ } } });
    // Petri dish takes Glass strip inverse's gradient for its lens.
    // Pyrex white: Pyrex on a white page, the research on it in dark ink, the words dark.
    const pyrex = INSTANCES[at + 1];
    INSTANCES.splice(at + 2, 0, { name: "Pyrex white", set: { ...pyrex.set, dusk: { ...(pyrex.set.dusk ?? {}), top: "#ffffff", middle: "#ffffff", bottom: "#ffffff" }, field: { ...(pyrex.set.field ?? {}), pageInkColor: "#0b0c10" },
      // The ring's dots a quarter smaller (0.018 to 0.0135), more of them (48 to 52) so the space between stays as it was (~0.077 of the ball).
      filament: { ...(pyrex.set.filament ?? {}), ringDot: 0.0135, ringDots: 52 },
      // Nothing about the orb on the white: no shadow under it, no glow round it (the words lose theirs too, as on any light page).
      day: { ...(pyrex.set.day ?? {}), shadow: 0 },
      roll: { ...(pyrex.set.roll ?? {}), size: 242 /* 5% smaller than the others' 255 */ },
      glass: { ...(pyrex.set.glass ?? {}), edgeGlow: 0, gloss: 0.5, glossSoft: 0.7 /* the studio light softer and quieter (0.9, a hard disk, on Pyrex) */ },
      backdrop: { ...(pyrex.set.backdrop ?? {}), gradientDispersion: 0.022 /* a touch of the colors splitting in the gradient too, not only the words (0.012 on the others) */,
        // The white between the strips 7% taller, the strip as it was: the repeat longer (300 to 310.6), the strip's shares of it smaller to match.
        gradientScale: 310.6, stripCore: 0.0805, stripReach: 0.2463, stripSliverWidth: 0.0062 } } });
    // Pyrex white, calmer: every effect turned down rather than any taken away (it read as comically dramatic). The look before kept, archived, as Pyrex white bold.
    {
      const bold = INSTANCES[at + 2];
      INSTANCES.push({ name: "Pyrex white bold", archived: true, set: bold.set });
      bold.set = {
        ...bold.set,
        backdrop: {
          ...(bold.set.backdrop ?? {}),
          // The gradient still all of what the glass shows (0.92), so the glass stays clear and sharp, not washed over; calmer by bending less instead.
          depth: 1.5 /* how far the glass bends the gradient (2): the strip less squeezed into the rim */,
          gradientDispersion: 0.015, dispersionEdge: 1 /* a bit more color split at the rim (about 1.6x what it was there), less in the middle */,
        },
        day: { ...(bold.set.day ?? {}), page: "#f1f4f9" /* the glass's own inside near the white of the page (Pyrex's near black greyed it all, once the gradient was less of it) */ },
        glass: {
          ...(bold.set.glass ?? {}),
          refraction: 1.12 /* the glass bending less (1.2) */,
          saturation: 1 /* (1.3) */,
          inkOver: 0.6 /* (0.85) */,
          gloss: 0.12 /* the studio light a faint glint only (0.5) */, glossSoft: 0.3 /* soft-edged, not a fog (0.7) */,
          wallLine: 0.7, wallDark: 0.3, wallHaze: 0.05 /* the layered edge quieter (1.1, 0.55, 0.22) */,
          rimShade: 0.6 /* (1) */,
          softbox: 0.1, texture: 0 /* no milky light or grain over it (0.35, 0.35) */,
        },
      };
    }
    // Pyrex white inverse: Pyrex white with its gradient turned back over, Glass strip's own (a white strip, black about it), right through the glass.
    const white = INSTANCES[at + 2];
    INSTANCES.splice(at + 3, 0, { name: "Pyrex white inverse", set: { ...white.set, backdrop: { ...(strip.set.backdrop ?? {}), gradientRim: 0, gradientInner: 0 } } });
    // Pyrex cast: Pyrex white in uneven, hand-blown glass (after the amber bottle): the surface rippled, so light bends in odd streaks of light and dark.
    INSTANCES.splice(at + 4, 0, { name: "Pyrex cast", set: { ...white.set, glass: { ...(white.set.glass ?? {}), wobble: 0.28, wobbleScale: 1.8, wobbleStretch: 2.5 } } });
    INSTANCES.splice(at + 5, 0, { name: "Petri dish", set: { ...inverse.set, petri: { on: true }, roll: { ...(inverse.set.roll ?? {}), snapBand: false } } });
  }
}

// In the bar: One orb, Glass strip, its inverse, Pyrex, Pyrex white and its inverse. The rest (Petri dish too) archived.
const IN_BAR = ["One orb", "Glass strip", "Glass strip inverse", "Pyrex", "Pyrex white", "Pyrex white inverse"];
for (const instance of INSTANCES) if (!IN_BAR.includes(instance.name)) instance.archived = true;

/** The instance the page opens on (else the first in the bar). */
export const LANDING = "Pyrex white";
export const landingIndex = () => {
  const at = INSTANCES.findIndex((i) => i.name === LANDING && !i.archived);
  return at >= 0 ? at : Math.max(0, INSTANCES.findIndex((i) => !i.archived));
};

export function applyInstance(dials: Dials, instance: Instance) {
  for (const panel of PANELS) {
    const kit = dials[panel];
    kit.resetValues();
    const values = instance.set[panel];
    // Only what the panel still has: a saved instance may hold settings since taken out.
    if (values) for (const [key, value] of Object.entries(values)) if (key in kit.values) kit.setValue(key, value);
  }
}

/** What the panels are set to now, as an instance. */
export function captureInstance(dials: Dials, name: string): Instance {
  const set: Instance["set"] = {};
  for (const panel of PANELS) {
    const values: Record<string, Value> = {};
    for (const [key, value] of Object.entries(dials[panel].values)) {
      if (typeof value === "number" || typeof value === "boolean" || typeof value === "string") values[key] = value;
    }
    set[panel] = values;
  }
  return { name, set, saved: true, archived: true };
}

const STORAGE_KEY = "healthier:reticle-filament:instances:v1";

export function loadSavedInstances(): Instance[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    // Saved ones live in the archive, including any saved before there was one.
    return Array.isArray(parsed) ? parsed.filter((i) => i && typeof i.name === "string" && i.set).map((i) => ({ ...i, saved: true, archived: true })) : [];
  } catch {
    return [];
  }
}

export function storeSavedInstances(list: Instance[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Private browsing or full: they last until the page is left.
  }
}
