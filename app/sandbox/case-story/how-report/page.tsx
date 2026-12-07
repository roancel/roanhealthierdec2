import type { Metadata } from "next";
import HowItWorks from "../how/how";

export const metadata: Metadata = { title: "How it works (report) · Healthier", robots: { index: false } };

/** How it works with its second step as the research report, full width over a gradient, rather than in the phone. */
export default function HowReportPage() {
  return <HowItWorks report />;
}
