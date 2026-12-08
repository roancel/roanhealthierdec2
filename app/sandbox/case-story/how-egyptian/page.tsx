import type { Metadata } from "next";
import HowItWorks from "./how";

export const metadata: Metadata = { title: "Healthier", robots: { index: false } };

/** The site in English Egyptian, as laid out in Figma (Healthier, 2131:331): one phone held through how it works. */
export default function HowPage() {
  return <HowItWorks />;
}
