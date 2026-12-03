import type { Metadata } from "next";
import ReticleView from "./reticle-view";
import ResearchSheet from "./research-sheet";

export const metadata: Metadata = { title: "Flat reticles · Healthier", robots: { index: false } };

export default function ReticleFlatPage() {
  return <ReticleView sheet={<ResearchSheet />} />;
}
