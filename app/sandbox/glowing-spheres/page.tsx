import type { Metadata } from "next";
import GlowingSpheresView from "./glowing-spheres-view";

export const metadata: Metadata = {
  title: "Healthier",
  robots: { index: false },
};

export default function GlowingSpheresPage() {
  return <GlowingSpheresView variant="studio" />;
}
