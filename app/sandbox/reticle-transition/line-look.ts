import { PALETTES, type TransitionDials } from "./controls";

/** What the slide's lines look like now, kept here so anything else on the page can draw with them too. */
export const shared: { dials: TransitionDials | null; dark: boolean } = { dials: null, dark: false };

export function lineLook() {
  const L = shared.dials?.lines.values;
  const chosen = !L ? PALETTES["Healthier blue"] : L.palette === "Custom" ? [L.first, L.second, L.third, L.fourth] : (PALETTES[L.palette as string] ?? PALETTES["Healthier blue"]);
  return { colours: shared.dark ? [...chosen].reverse() : chosen, ink: shared.dark ? (L?.darkInk ?? "#ffffff") : (L?.ink ?? "#000000"), spacing: L?.spacing ?? 16, weight: L?.weight ?? 1, dark: shared.dark };
}
