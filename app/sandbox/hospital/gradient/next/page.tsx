import type { Metadata } from "next";
import TowerTour from "../../tower-tour";
import StudyView from "../clouds/study-view";

export const metadata: Metadata = {
  title: "Projected glass tower · Healthier",
  robots: { index: false },
};

export default function NextTowerPage() {
  return <TowerTour gradient><StudyView study="baked" projected /></TowerTour>;
}
