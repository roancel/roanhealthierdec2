import Image from "next/image";
import { cloudStudies } from "./sandbox/cloud-studies/catalog";
import styles from "./explorations.module.css";

export const metadata = { title: "Explorations · Healthier" };

const tower = "/sandbox/hospital";
const latestTower = tower + "/gradient";
const latestSpheres = "/sandbox/glowing-spheres/sky";

const groups = [
  {
    title: "Latest",
    links: [
      { label: "Glowing spheres · Sky", href: latestSpheres },
      { label: "Baked cumulus tower", href: latestTower },
    ],
  },
  {
    title: "Saved versions",
    links: [
      { label: "Reticles · Line transition", href: "/sandbox/reticle-transition-saved" },
      { label: "Reticles · Phone", href: "/sandbox/reticle-orbs-saved" },
      { label: "Research field", href: "/sandbox/research-field-saved" },
      { label: "Case lenses (ugly)", href: "/sandbox/case-lenses-saved" },
      { label: "Glass ring · Metadata", href: "/sandbox/glass-ring-metadata-saved" },
      { label: "Glass ring · Color", href: "/sandbox/glass-ring-color" },
      { label: "Sphero orbits", href: "/sandbox/glowing-spheres/orbits" },
    ],
  },
  {
    title: "Hero studies",
    links: [
      { label: "Reticles", href: "/sandbox/reticle-orbs" },
      { label: "Glass ring · Threads", href: "/sandbox/glass-ring-threads" },
      { label: "Glass ring · Metadata (working)", href: "/sandbox/glass-ring-metadata" },
      { label: "Glass ring", href: "/sandbox/glass-ring" },
      { label: "Glass ring · Black", href: "/sandbox/glass-ring-mono" },
      { label: "Glass ring · Flat", href: "/sandbox/glass-ring-flat" },
    ],
  },
  {
    title: "Type studies",
    links: [
      { label: "Case lenses (working)", href: "/sandbox/case-lenses" },
      { label: "Case type", href: "/sandbox/case-type" },
    ],
  },
  {
    title: "Hospital towers",
    links: [
      { label: "Baked cumulus tower", href: latestTower },
      { label: "Projected glass tower", href: latestTower + "/next" },
      { label: "Original gradient tower", href: latestTower + "/original" },
      { label: "Waterfront tower", href: tower },
    ],
  },
  {
    title: "Sky studies",
    links: [
      { label: "Cloud study gallery", href: "/sandbox/cloud-studies" },
      ...cloudStudies.map(({ id, title }) => ({ label: title, href: latestTower + "/clouds/" + id })),
    ],
  },
  {
    title: "Hospital elevations",
    links: [
      { label: "Side elevation", href: tower + "/elevation" },
      { label: "One-point perspective", href: tower + "/perspective" },
      { label: "Original blueprint", href: tower + "/blueprint/original" },
      { label: "Milan blueprint", href: tower + "/blueprint" },
      { label: "Terraced blueprint", href: tower + "/blueprint/terraced" },
    ],
  },
  {
    title: "Sphero and identity",
    links: [
      { label: "Glowing spheres · Sky", href: latestSpheres },
      { label: "Glowing spheres · Studio", href: "/sandbox/glowing-spheres" },
      { label: "Sphero lanes", href: "/sandbox/glowing-spheres/lanes" },
      { label: "Sphero machine", href: "/sandbox/glowing-spheres/machine" },
      { label: "Gradient Spheros", href: "/sandbox/glowing-spheres/gradient" },
      { label: "Sphero landing page", href: "/landing" },
      { label: "Sphero material sandbox", href: "/sandbox" },
      { label: "Two hospital plus logos", href: "/sandbox/two-hospital-plus-logos" },
    ],
  },
];

export default function ExplorationsPage() {
  return (
    <main className={styles.page}>
      <header>
        <Image src="/logos/healthier-rounded.svg" unoptimized width={37} height={22} alt="Healthier" />
        <h1>Explorations</h1>
      </header>
      <nav aria-label="Explorations">
        {groups.map(({ title, links }) => (
          <section className={styles.group} key={title}>
            <h2>{title}</h2>
            <ul>
              {links.map(({ label, href }) => (
                <li key={href}>
                  <a href={href}>
                    {label}
                    {title === "Latest" && <span className={styles.latest}>Latest</span>}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
    </main>
  );
}
