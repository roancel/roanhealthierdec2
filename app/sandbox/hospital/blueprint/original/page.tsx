import type { Metadata } from "next";
import BlueprintStudy from "../blueprint-study";

export const metadata: Metadata = {
  title: "Hospital blueprint · Original · Healthier",
  robots: { index: false },
};

export default function HospitalBlueprintPage() {
  return <BlueprintStudy study="original" />;
}
