import { useSyncExternalStore } from "react";

/** Where a piece of the research field sits on the sheet (sheet pixels, its top left), how large, and whether it is in at all. */
export type Placement = { on: boolean; x: number; y: number; scale: number };
export type Layout = Record<string, Placement>;

const KEY = "healthier:reticle-filament:field:v1";

let defaults: Layout = {};
let layout: Layout = {};
let loaded = false;
const listeners = new Set<() => void>();

/** The pieces and where each starts: called once, by the registry. */
export function setDefaultLayout(next: Layout) {
  defaults = next;
  if (!loaded) layout = next;
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Layout | null;
    // Saved over the defaults: a piece added since keeps its default.
    if (saved && typeof saved === "object") layout = { ...defaults, ...saved };
  } catch {
    // Nothing saved, or storage closed: the defaults.
  }
}

function save() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(layout));
  } catch {
    // Private browsing or full: it lasts until the page is left.
  }
}

function emit() {
  save();
  for (const listener of listeners) listener();
}

export function subscribeLayout(listener: () => void) {
  load();
  listeners.add(listener);
  // Read from storage after the first render: let those already drawn from the defaults catch up.
  queueMicrotask(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getLayout() {
  load();
  return layout;
}

export function setPlacement(id: string, change: Partial<Placement>) {
  const was = layout[id] ?? { on: false, x: 40, y: 40, scale: 1 };
  layout = { ...layout, [id]: { ...was, ...change } };
  emit();
}

export function resetLayout() {
  layout = defaults;
  emit();
}

/** Replaces the whole layout (from a copied one). */
export function replaceLayout(next: Layout) {
  layout = { ...defaults, ...next };
  emit();
}

/** The layout, live; the defaults on the server and while hydrating. */
export function useLayout() {
  return useSyncExternalStore(subscribeLayout, getLayout, () => defaults);
}
