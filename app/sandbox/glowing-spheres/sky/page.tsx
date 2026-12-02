import type { Metadata } from "next";
import GlowingSpheresView from "../glowing-spheres-view";

export const metadata: Metadata = {
  title: "Glowing spheres · Sky · Healthier",
  robots: { index: false },
};

export default function GlowingSpheresSkyPage() {
  return <GlowingSpheresView variant="sky" />;
}
