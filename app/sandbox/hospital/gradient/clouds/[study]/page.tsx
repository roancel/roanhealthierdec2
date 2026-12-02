import { notFound } from "next/navigation";
import { cloudStudies } from "../../../../cloud-studies/catalog";
import TowerTour from "../../../tower-tour";
import StudyView from "../study-view";

type Props = { params: Promise<{ study: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return cloudStudies.map(({ id }) => ({ study: id }));
}

async function getStudy({ params }: Props) {
  const { study } = await params;
  return cloudStudies.find(({ id }) => id === study) ?? notFound();
}

export async function generateMetadata(props: Props) {
  const { title } = await getStudy(props);
  return { title: title + " · Cloud studies · Healthier", robots: { index: false } };
}

export default async function CloudStudyPage(props: Props) {
  const { id } = await getStudy(props);
  return <TowerTour gradient><StudyView key={id} study={id} /></TowerTour>;
}
