import type { Metadata } from "next";
import FieldView from "./field-view";
import ResearchSheet from "./research-sheet";

export const metadata: Metadata = { title: "Research field · Healthier", robots: { index: false } };

export default function ResearchFieldPage() {
  return <FieldView sheet={<ResearchSheet />} />;
}
