import type { Settings } from "./settings";

export interface Variation { id: string; name: string; settings: Settings; own: boolean }
interface Kept { variations: Variation[]; current: string; draft: Settings | null }

const KEY = "reticle-playground";
export const RECENT = "recent";

/** Anything missing is as it comes, so that a variation outlives the controls it was made with. */
export function filled(defaults: Settings, kept: unknown): Settings {
  const result = structuredClone(defaults) as unknown as Record<string, Record<string, unknown>>;
  for (const [group, values] of Object.entries((kept ?? {}) as Record<string, Record<string, unknown>>)) {
    for (const [name, value] of Object.entries(values ?? {})) {
      if (result[group] && name in result[group] && typeof value === typeof result[group][name]) result[group][name] = value;
    }
  }
  return result as unknown as Settings;
}

export function load(defaults: Settings): Kept {
  const recent: Variation = { id: RECENT, name: "Most recent", settings: defaults, own: false };
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as Kept | null;
    if (kept && Array.isArray(kept.variations)) {
      const variations = [recent, ...kept.variations.map((v) => ({ id: String(v.id), name: String(v.name), settings: filled(defaults, v.settings), own: true }))];
      const current = variations.some(({ id }) => id === kept.current) ? kept.current : RECENT;
      return { variations, current, draft: kept.draft && filled(defaults, kept.draft) };
    }
  } catch {}
  return { variations: [recent], current: RECENT, draft: null };
}

/** False where the browser will not keep it. */
export function keep({ variations, current, draft }: Kept) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ variations: variations.filter(({ own }) => own), current, draft }));
    return true;
  } catch {
    return false;
  }
}

export const alike = (a: Settings, b: Settings) =>
  (Object.keys(a) as (keyof Settings)[]).every((group) => Object.entries(a[group]).every(([name, value]) => (b[group] as Record<string, unknown>)[name] === value));
