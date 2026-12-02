import type { Metadata } from "next";
import GlowingSpheresView from "../glowing-spheres-view";
import LanesScene from "./lanes-scene";

export const metadata: Metadata = { title: "Lanes · Healthier", robots: { index: false } };

export default function LanesPage() {
  return <GlowingSpheresView scene={<LanesScene />} />;
}
