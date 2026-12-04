import { useSyncExternalStore } from "react";

/** Where an orb's middle sits, as a share of the page's width and height (so it holds at any window size). */
export type At = { x: number; y: number };
/** One resting state: where each orb rests, largest first. */
export type Pose = [At, At, At];

const KEY = "healthier:reticle-filament:poses:v1";

/** To begin with: the large orb right of the words, the others tucked in round it, a different way each time. */
export const POSES_DEFAULT: Pose[] = [
  [{ x: 0.72, y: 0.62 }, { x: 0.56, y: 0.42 }, { x: 0.5, y: 0.28 }],
  [{ x: 0.6, y: 0.3 }, { x: 0.8, y: 0.5 }, { x: 0.9, y: 0.66 }],
  [{ x: 0.82, y: 0.72 }, { x: 0.64, y: 0.82 }, { x: 0.52, y: 0.86 }],
];

let poses: Pose[] = POSES_DEFAULT;
let loaded = false;
/** Composing: which resting state is being set (the orbs hold it while it is), or -1. */
let editing = -1;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Pose[] | null;
    if (Array.isArray(saved) && saved.length === 3) poses = saved;
  } catch {
    // Nothing saved: the defaults.
  }
}

function emit() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(poses));
  } catch {
    // Storage closed: it lasts until the page is left.
  }
  for (const listener of listeners) listener();
}

export function getPoses() {
  load();
  return poses;
}

export function setOrbAt(state: number, orb: number, at: At) {
  poses = poses.map((pose, k) => (k === state ? (pose.map((was, j) => (j === orb ? at : was)) as Pose) : pose));
  emit();
}

export function resetPoses() {
  poses = POSES_DEFAULT;
  emit();
}

export function getEditing() {
  return editing;
}

export function setEditing(state: number) {
  editing = state;
  for (const listener of listeners) listener();
}

export function subscribePoses(listener: () => void) {
  load();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePoses() {
  return useSyncExternalStore(subscribePoses, getPoses, () => POSES_DEFAULT);
}

export function useEditing() {
  return useSyncExternalStore(subscribePoses, getEditing, () => -1);
}
