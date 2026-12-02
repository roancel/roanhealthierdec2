import type { Metadata } from "next";
import TowerTour from "./tower-tour";

export const metadata: Metadata = {
  title: "Hospital tower · Healthier",
  robots: { index: false },
};

export default function HospitalPage() {
  return <TowerTour />;
}
