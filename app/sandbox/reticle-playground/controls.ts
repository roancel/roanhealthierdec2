import { createDialKit, type DialConfig } from "dialkit/vanilla";
import { MAX_BARS, MAX_ORBS } from "./limits";
import { BLENDS, CENTERS, DEFAULTS, MOVES, SHEETS, type Settings, TRAVELS, inMode } from "./settings";

type Value = number | string | boolean;
interface Control {
  config: DialConfig[string];
  get(s: Settings): Value;
  set(s: Settings, value: Value): Settings;
}

/** A control for one setting, or for several that go together. */
function control<G extends keyof Settings>(config: DialConfig[string], group: G, ...names: (keyof Settings[G])[]): Control {
  return {
    config,
    get: (s) => s[group][names[0]] as Value,
    set: (s, value) => ({ ...s, [group]: { ...s[group], ...Object.fromEntries(names.map((name) => [name, value])) } }),
  };
}
const dial = (group: keyof Settings, name: string, min: number, max: number, step: number) =>
  control([(DEFAULTS[group] as Record<string, unknown>)[name] as number, min, max, step], group, name as never);
const pick = (group: keyof Settings, name: string, options: string[]) =>
  control({ type: "select", options, default: options[0] }, group, name as never);
const color = (group: keyof Settings, ...names: string[]) =>
  control((DEFAULTS[group] as Record<string, unknown>)[names[0]] as string, group, ...(names as never[]));

const tickLength: Control = {
  config: [DEFAULTS.shape.tickTo - DEFAULTS.shape.tickFrom, 0.01, 0.9, 0.001],
  get: (s) => Math.abs(s.shape.tickTo - s.shape.tickFrom),
  set: (s, value) => {
    const tickTo = Math.max(s.shape.tickTo, s.shape.tickFrom);
    return { ...s, shape: { ...s.shape, tickTo, tickFrom: Math.max(0, tickTo - Number(value)) } };
  },
};

interface Section { title: string; groups: (keyof Settings)[]; controls: Record<string, Control> }
const SECTIONS: Section[] = [
  { title: "Motion", groups: ["motion"], controls: {
    arcs: pick("motion", "arcs", MOVES.arcs),
    ticks: pick("motion", "ticks", MOVES.ticks),
    bars: pick("motion", "bars", MOVES.bars),
    speed: dial("motion", "speed", 0.1, 4, 0.05),
  } },
  { title: "Lines", groups: ["shape"], controls: {
    weight: dial("shape", "weight", 0.003, 0.06, 0.0005),
    arcs: dial("shape", "arcCount", 0, 12, 1),
    arcLength: dial("shape", "arcSweep", 2, 360, 0.1),
    rings: dial("shape", "rings", 1, 3, 1),
    ticks: dial("shape", "tickCount", 0, 60, 1),
    tickLength,
    bars: dial("shape", "barCount", 0, MAX_BARS, 1),
    barHeight: dial("shape", "barHeight", 0.01, 0.6, 0.001),
    center: pick("shape", "center", CENTERS),
  } },
  { title: "Color", groups: ["colors"], controls: {
    lines: color("colors", "arcs", "ticks", "center"),
    bars: color("colors", "bars"),
    overType: color("colors", "overType"),
    overTypeAmount: dial("colors", "overTypeAmount", 0, 1, 0.01),
    blend: pick("colors", "blend", BLENDS),
  } },
  { title: "Glass", groups: ["glass", "lamp"], controls: {
    glass: dial("glass", "glass", 0, 1, 0.01),
    tint: color("glass", "body"),
    light: color("lamp", "color"),
    brightness: dial("lamp", "strength", 0, 2, 0.01),
    fringe: dial("glass", "fringe", 0, 3, 0.01),
    magnify: dial("type", "magnify", 0.4, 5, 0.05),
    bend: dial("type", "bend", 1.05, 1.8, 0.01),
  } },
  { title: "Movement", groups: ["travel"], controls: {
    path: pick("travel", "path", TRAVELS),
    seconds: dial("travel", "seconds", 2, 120, 1),
    count: dial("travel", "count", 1, MAX_ORBS, 1),
    size: dial("travel", "size", 30, 420, 1),
  } },
  { title: "Background", groups: ["type", "page"], controls: {
    lightMode: { config: false, get: (s) => s.page.lightMode, set: (s, value) => inMode(s, Boolean(value)) },
    type: pick("type", "sheet", SHEETS),
    words: control({ type: "text", default: DEFAULTS.type.words }, "type", "words"),
    strength: dial("type", "strength", 0, 1, 0.01),
    vignette: dial("type", "vignette", 0, 1, 0.01),
  } },
];

/** The sections of the panel, kept in step with one set of settings. */
export function mountControls(changed: (settings: Settings) => void) {
  let settings: Settings = DEFAULTS;
  let busy = false;
  const mounted = SECTIONS.map(({ title, groups, controls }) => {
    const kit = createDialKit(title, {
      ...Object.fromEntries(Object.entries(controls).map(([name, { config }]) => [name, config])),
      resetToDefaults: { type: "action", label: "Reset to Defaults" },
    } as DialConfig, {
      id: `reticle-playground-${title.toLowerCase()}-2`,
      defaultCollapsed: true,
      onAction(action) {
        if (action !== "resetToDefaults") return;
        // All of it: what the panel does not show as well.
        let next = settings;
        for (const group of groups) next = { ...next, [group]: DEFAULTS[group] };
        if (groups.includes("page")) next = inMode(next, false);
        for (const { get, set } of Object.values(controls)) next = set(next, get(DEFAULTS));
        for (const group of groups) if (group !== "page") next = { ...next, [group]: DEFAULTS[group] };
        write(next);
        changed(settings);
      },
    });
    return { kit, controls, written: {} as Record<string, unknown> };
  });
  const write = (next: Settings) => {
    settings = next;
    busy = true;
    for (const one of mounted) {
      one.kit.setValues(Object.fromEntries(Object.entries(one.controls).map(([name, { get }]) => [name, get(next)])) as never);
      one.written = { ...(one.kit.values as Record<string, unknown>) };
    }
    busy = false;
  };
  write(DEFAULTS);
  const subscriptions = mounted.map((one) => one.kit.subscribe(() => {
    if (busy) return;
    const now = one.kit.values as Record<string, unknown>;
    // Only what was touched, so that nothing else is rounded to its slider.
    let next = settings;
    for (const [name, { set }] of Object.entries(one.controls)) if (now[name] !== one.written[name]) next = set(next, now[name] as Value);
    if (next === settings) return;
    write(next);
    changed(settings);
  }, false));
  return {
    write,
    destroy() {
      for (const unsubscribe of subscriptions) unsubscribe();
      for (const { kit } of mounted) kit.destroy();
    },
  };
}
