import type { Metadata } from "next";
import ReticleView from "../reticle-flat/reticle-view";
import ResearchSheet from "../reticle-flat/research-sheet";
import LineTransition from "./line-transition";

export const metadata: Metadata = { title: "Line transition · Healthier", robots: { index: false } };

/** The flat-reticle hero, then the reticle lines as a slide down into the next part of the site, where it moves on again, the phone opening out into a frame. */
export default function ReticleTransitionPage() {
  return (
    <>
      <ReticleView sheet={<ResearchSheet />} />
      <LineTransition />
    </>
  );
}
