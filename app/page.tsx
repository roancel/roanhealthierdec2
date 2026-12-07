import Image from "next/image";
import { cloudStudies } from "./sandbox/cloud-studies/catalog";
import styles from "./explorations.module.css";

export const metadata = { title: "Roan's Explorations · Healthier" };

const tower = "/sandbox/hospital";
const gradientTower = tower + "/gradient";

/** Newest first, by the day each was made; the first batch came in together, so it keeps its topics. */
const groups = [
  {
    title: "December 4",
    links: [
      { label: "Case story · Statements, glass globes, how it works", href: "/sandbox/case-story" },
    ],
  },
  {
    title: "December 3",
    links: [
      { label: "Reticles · Glass globes, line transition", href: "/sandbox/reticle-transition" },
    ],
  },
  {
    title: "December 2",
    links: [
      { label: "Reticles · Filament", href: "/sandbox/reticle-filament" },
      { label: "Reticles · Line transition (saved)", href: "/sandbox/reticle-transition-saved" },
      { label: "High contrast orb sketch", href: "/sandbox/reticle-orbs-globe" },
    ],
  },
  {
    title: "December 1",
    links: [
      { label: "Reticles · Phone (saved)", href: "/sandbox/reticle-orbs-saved" },
      { label: "Reticles", href: "/sandbox/reticle-orbs" },
      { label: "Research field (saved)", href: "/sandbox/research-field-saved" },
    ],
  },
  {
    title: "November 30",
    links: [
      { label: "Glass ring · Threads", href: "/sandbox/glass-ring-threads" },
      { label: "Case lenses (ugly)", href: "/sandbox/case-lenses-saved" },
      { label: "Case lenses (working)", href: "/sandbox/case-lenses" },
      { label: "Case type", href: "/sandbox/case-type" },
      { label: "Glass ring · Metadata (saved)", href: "/sandbox/glass-ring-metadata-saved" },
      { label: "Glass ring · Metadata (working)", href: "/sandbox/glass-ring-metadata" },
      { label: "Glass ring · Color (saved)", href: "/sandbox/glass-ring-color" },
      { label: "Glass ring · Black", href: "/sandbox/glass-ring-mono" },
      { label: "Glass ring · Flat", href: "/sandbox/glass-ring-flat" },
      { label: "Glass ring", href: "/sandbox/glass-ring" },
      { label: "Sphero lanes", href: "/sandbox/glowing-spheres/lanes" },
      { label: "Sphero orbits (saved)", href: "/sandbox/glowing-spheres/orbits" },
      { label: "Sphero machine", href: "/sandbox/glowing-spheres/machine" },
      { label: "Gradient Spheros", href: "/sandbox/glowing-spheres/gradient" },
    ],
  },
  {
    title: "Earlier · Hospital towers",
    links: [
      { label: "Baked cumulus tower", href: gradientTower },
      { label: "Projected glass tower", href: gradientTower + "/next" },
      { label: "Original gradient tower", href: gradientTower + "/original" },
      { label: "Waterfront tower", href: tower },
    ],
  },
  {
    title: "Earlier · Sky studies",
    links: [
      { label: "Cloud study gallery", href: "/sandbox/cloud-studies" },
      ...cloudStudies.map(({ id, title }) => ({ label: title, href: gradientTower + "/clouds/" + id })),
    ],
  },
  {
    title: "Earlier · Hospital elevations",
    links: [
      { label: "Side elevation", href: tower + "/elevation" },
      { label: "One-point perspective", href: tower + "/perspective" },
      { label: "Original blueprint", href: tower + "/blueprint/original" },
      { label: "Milan blueprint", href: tower + "/blueprint" },
      { label: "Terraced blueprint", href: tower + "/blueprint/terraced" },
    ],
  },
  {
    title: "Earlier · Sphero and identity",
    links: [
      { label: "Glowing spheres · Sky", href: "/sandbox/glowing-spheres/sky" },
      { label: "Glowing spheres · Studio", href: "/sandbox/glowing-spheres" },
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
        <h1>Roan&rsquo;s Explorations</h1>
      </header>
      <nav aria-label="Explorations">
        {groups.map(({ title, links }) => (
          <section className={styles.group} key={title}>
            <h2>{title}</h2>
            <ul>
              {links.map(({ label, href }) => (
                <li key={href}>
                  <a href={href}>{label}</a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
    </main>
  );
}
