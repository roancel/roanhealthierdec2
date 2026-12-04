import type { Metadata } from "next";
import CaseStory from "./case-story";

export const metadata: Metadata = { title: "Case story · Healthier", robots: { index: false } };

/** From Figma (Healthier, frame 1991:4465): three statements, the blue frame with the glass globes, then how it works, with a sticky menu. */
export default function CaseStoryPage() {
  return <CaseStory />;
}
