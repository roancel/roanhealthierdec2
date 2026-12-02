import type { Metadata } from "next";
import GlowingSpheresView from "../glowing-spheres-view";
import OrbitsScene from "./orbits-scene";

export const metadata: Metadata = { title: "Orbits · Healthier", robots: { index: false } };

export default function OrbitsPage() {
  return <GlowingSpheresView scene={<OrbitsScene />} />;
}
