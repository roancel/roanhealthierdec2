import type { Metadata } from "next";
import HowItWorks from "./how";

export const metadata: Metadata = { title: "How it works · Healthier", robots: { index: false } };

/** How it works on its own: the phone scroll, laid out as in Figma (Healthier, frame 2084:8208) at 1512 by 982, under the site's menu. */
export default function HowPage() {
  return <HowItWorks />;
}
