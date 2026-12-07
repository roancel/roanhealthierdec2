import type { Metadata } from "next";
import ReticleView from "./reticle-view";
import ResearchSheet from "./research-sheet";

export const metadata: Metadata = { title: "Reticles · Frosted globe · Healthier", robots: { index: false } };

export default function ReticleOrbsPage() {
  return <ReticleView sheet={<ResearchSheet />} />;
}
