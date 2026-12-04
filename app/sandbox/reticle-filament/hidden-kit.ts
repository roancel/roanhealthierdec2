import { type createDialKit, type DialConfig } from "dialkit/vanilla";
import { createSettingsKit } from "../settings-kit";

/** The panels shown, by name: any other is kept off the screen (its values still there, set by instances and read as ever), so the tools hold only what is in use. */
export function createShownSettingsKit(shown: readonly string[]) {
  return function <T extends DialConfig>(name: string, controls: T, id: string, defaultCollapsed = false, onAction?: (action: string) => void) {
    return shown.includes(name) ? createSettingsKit(name, controls, id, defaultCollapsed, onAction) : createHiddenKit(controls);
  };
}

/** A panel's values without the panel: the same values, setValue, resetValues and subscribe, and nothing on the screen. */
export function createHiddenKit<T extends DialConfig>(controls: T) {
  const resolve = (config: unknown): unknown => {
    if (Array.isArray(config)) return config[0];
    if (config && typeof config === "object" && "type" in config) {
      const typed = config as { type: string; default?: unknown; options?: unknown[] };
      if (typed.type === "select") return typed.default ?? typed.options?.[0];
      if (typed.type === "action") return undefined;
      return typed.default;
    }
    return config;
  };
  const defaults = (): Record<string, unknown> => {
    const out: Record<string, unknown> = {};
    for (const [key, config] of Object.entries(controls)) {
      const value = resolve(config);
      if (value !== undefined) out[key] = value;
    }
    return out;
  };
  const values = defaults();
  let listeners: ((v: typeof values) => void)[] = [];
  const notify = () => {
    for (const listener of listeners) listener(values);
  };
  const kit = {
    id: "",
    values,
    getValues: () => values,
    setValue(path: string, value: unknown) {
      if (values[path] === value) return;
      values[path] = value;
      notify();
    },
    setValues(updates: Record<string, unknown>) {
      Object.assign(values, updates);
      notify();
    },
    resetValues() {
      for (const key of Object.keys(values)) delete values[key];
      Object.assign(values, defaults());
      notify();
    },
    setOpen() {},
    getOpen: () => undefined,
    subscribe(listener: (v: typeof values) => void, immediate = true) {
      listeners.push(listener);
      if (immediate) listener(values);
      return () => {
        listeners = listeners.filter((l) => l !== listener);
      };
    },
    updateConfig() {},
    destroy() {
      listeners = [];
    },
  };
  return kit as unknown as ReturnType<typeof createDialKit<T>>;
}
