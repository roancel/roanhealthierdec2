import { valueAt } from "./timeline";

/** A number on the sheet that changes: where it stands, in the sheet's own pixels, and how it is set. */
export interface Spot {
  index: number;
  left: number;
  top: number;
  width: number;
  height: number;
  /** Left edge of each of its characters, and its baseline. */
  letters: number[];
  baseline: number;
  font: string;
  color: string;
}

/** Sets the changing numbers in a small canvas of their own, one under another. */
export function createLiveNumbers(spots: Spot[], density: number) {
  const canvas = document.createElement("canvas");
  const width = Math.max(...spots.map((spot) => spot.width));
  const height = Math.max(...spots.map((spot) => spot.height));
  canvas.width = Math.ceil(width * density);
  canvas.height = Math.ceil(height * density) * spots.length;
  const row = canvas.height / spots.length;
  const ctx = canvas.getContext("2d")!;
  const shown: string[] = [];

  function setNumber(spot: Spot, slot: number, now: string, before: string, change: number) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, slot * row, canvas.width, row);
    ctx.clip();
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, slot * row, canvas.width, row);
    ctx.setTransform(density, 0, 0, density, -spot.left * density, slot * row - spot.top * density);
    ctx.font = spot.font;
    ctx.fillStyle = spot.color;
    ctx.textBaseline = "alphabetic";
    // Only the digits that differ move: the old one slips up and away as the new one comes from below.
    const slip = spot.height * 0.35;
    spot.letters.forEach((x, i) => {
      const same = now[i] === before[i];
      ctx.globalAlpha = same ? 1 : change;
      ctx.fillText(now[i] ?? "", x, spot.baseline + (same ? 0 : (1 - change) * slip));
      if (same || change >= 1) return;
      ctx.globalAlpha = 1 - change;
      ctx.fillText(before[i] ?? "", x, spot.baseline - change * slip);
    });
    ctx.restore();
  }

  /** True when anything was set anew. */
  function update(time: number) {
    let changed = false;
    spots.forEach((spot, slot) => {
      const { now, before, change } = valueAt(spot.index, time);
      const key = change >= 1 ? now : `${before}>${now}:${change.toFixed(2)}`;
      if (shown[slot] === key) return;
      shown[slot] = key;
      changed = true;
      setNumber(spot, slot, now, before, change);
    });
    return changed;
  }

  /** The part of the canvas a spot is set in, left, top, width and height from 0 to 1. */
  const place = (slot: number) => {
    const spot = spots[slot];
    return [0, (slot * row) / canvas.height, (spot.width * density) / canvas.width, (spot.height * density) / canvas.height] as const;
  };

  return { canvas, update, place };
}
