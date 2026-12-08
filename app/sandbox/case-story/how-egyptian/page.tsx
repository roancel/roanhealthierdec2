import type { Metadata } from "next";
import HowItWorks from "./how";

export const metadata: Metadata = { title: "How it works (English Egyptian) · Healthier", robots: { index: false } };

/** How it works, a second instance with its headlines in English Egyptian: otherwise /how as it stands: the phone scroll, laid out as in Figma (Healthier, frame 2084:8208) at 1512 by 982, under the site's menu. */
export default function HowPage() {
  return <HowItWorks />;
}
