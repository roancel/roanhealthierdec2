import type { Metadata } from "next";
import ReticleView from "./reticle-view";
import ResearchSheet from "./research-sheet";

export const metadata: Metadata = { title: "Reticles · Filament · Healthier", robots: { index: false } };

export default function ReticleFilamentPage() {
  return <ReticleView sheet={<ResearchSheet />} />;
}
