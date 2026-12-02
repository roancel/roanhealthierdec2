import type { Metadata } from "next";
import GlassRingView from "./glass-ring-view";

export const metadata: Metadata = { title: "Glass ring metadata, saved · Healthier", robots: { index: false } };

export default function GlassRingPage() {
  return <GlassRingView />;
}
