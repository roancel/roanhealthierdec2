import * as THREE from "three";
import { createPeerReflectionState, type PeerReflectionState } from "../dipping-material";
import { createRiders } from "../machine/riders";
import { COUNT } from "../machine/simulation";
import type { PaletteId } from "../palettes";
import type { Lanes } from "./lane-simulation";
import { SIZE } from "./lane-track";

const COLORS: PaletteId[] = ["blue", "green", "beige", "pink", "orange", "blue", "pink", "orange"];

function copySphere(from: PeerReflectionState, source: number, to: PeerReflectionState, slot: number) {
  to.spheres[slot].copy(from.spheres[source]);
  to.upAxes[slot].copy(from.upAxes[source]);
  to.rightAxes[slot].copy(from.rightAxes[source]);
  to.seeds[slot] = from.seeds[source];
  for (const key of ["baseColors", "band1Colors", "band2Colors", "band3Colors"] as const) to[key][slot].copy(from[key][source]);
}

/** The glass can reflect only a few Spheros, so each one sees itself and its neighbors on either side. */
export function createLaneRiders(lanes: Lanes["lanes"], geometry: THREE.SphereGeometry, envMap: THREE.Texture) {
  const peers = lanes.map(() => createPeerReflectionState());
  const riders = lanes.map((lane, i) => {
    const [rider] = createRiders({ riders: [lane.ride] }, geometry, envMap, peers[i], [COLORS[i % COLORS.length]], [SIZE]);
    // Vary the lean of each gradient.
    [0, COUNT].forEach((slot, part) => {
      peers[i].seeds[slot] = i + (part ? 1.37 : 1);
      rider.materials[part].uniforms.uPatternSeed.value = peers[i].seeds[slot];
    });
    return rider;
  });
  return {
    riders,
    step(dt: number) {
      for (const rider of riders) rider.step(dt);
      peers.forEach((own, i) => {
        [i - 1, i + 1].forEach((neighbor, n) => {
          if (!peers[neighbor]) return;
          copySphere(peers[neighbor], 0, own, n + 1);
          copySphere(peers[neighbor], COUNT, own, n + 1 + COUNT);
        });
      });
    },
  };
}
