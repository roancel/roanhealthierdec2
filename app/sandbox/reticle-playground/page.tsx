import type { Metadata } from "next";
import ResearchSheet from "../reticle-orbs-saved/research-sheet";
import PlaygroundView from "./playground-view";

export const metadata: Metadata = { title: "Reticle playground · Healthier", robots: { index: false } };

export default function ReticlePlaygroundPage() {
  return <PlaygroundView sheet={<ResearchSheet />} />;
}
