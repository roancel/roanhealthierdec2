"use client";

import HospitalScene from "./hospital-scene";
import { buildTower, towerFloors, towerRoof } from "./tower";
import { createTowerFrame, trafficLayer } from "./tower-frame";
import { lightTower, towerLightDefaults } from "./tower-light";
import { towerOcclusion } from "./tower-occlusion";

// The wide elevation and blueprint routes use the lighter renderer.
export const tower = {
  build: buildTower,
  floors: towerFloors,
  roof: towerRoof,
  frame: createTowerFrame,
  trafficLayer,
  lighting: lightTower,
  lightDefaults: towerLightDefaults,
  occlusion: towerOcclusion,
};
export type TowerRenderer = typeof tower;
export default function TowerView({ gradient = false }: { gradient?: boolean }) {
  return <HospitalScene perspective tower={tower} gradient={gradient} />;
}
