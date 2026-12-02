import type { Metadata } from "next";
import StudyView from "./clouds/study-view";
import TowerTour from "../tower-tour";

export const metadata: Metadata = {
  title: "Hospital tower · Baked cumulus · Healthier",
  robots: { index: false },
};

export default function GradientHospitalPage() {
  return <TowerTour gradient solidHero><StudyView study="baked" sceneFinishes /></TowerTour>;
}
