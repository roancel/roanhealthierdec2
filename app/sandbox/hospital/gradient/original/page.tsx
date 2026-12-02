import type { Metadata } from "next";
import TowerTour from "../../tower-tour";

export const metadata: Metadata = {
  title: "Hospital tower · Original gradient · Healthier",
  robots: { index: false },
};

export default function GradientHospitalPage() {
  return <TowerTour gradient />;
}
