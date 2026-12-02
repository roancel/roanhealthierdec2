import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import TowerView from "./tower-view";
import styles from "./hospital.module.css";

export default function TowerTour({ gradient = false, children, solidHero = false }: { gradient?: boolean; children?: ReactNode; solidHero?: boolean }) {
  return (
    <section className={styles.towerTour} aria-labelledby="tower-headline">
      <div className={styles.towerView} data-gradient={gradient || undefined} data-cloud-study={children ? true : undefined}>
        {children ?? <TowerView gradient={gradient} />}
      </div>
      {children ? (
        <div className={styles.studyIntro} data-solid-hero={solidHero || undefined} data-centered>
          <Link href="/" aria-label="Healthier home" className={styles.studyLogo}>
            {solidHero ? (
              <svg width="36.36" height="21" aria-hidden="true" fill="currentColor">
                <use href="/logos/cloud-study-mark.svg#mark" width="100%" height="100%" />
              </svg>
            ) : <Image src="/logos/cloud-study-mark.svg" width={36.36} height={21} unoptimized alt="" />}
          </Link>
          <h1 id="tower-headline">
            <span>The entire world of clinical research.</span>
            <span>Put it to work on your case.</span>
          </h1>
          <p>Just a few minutes to get started.</p>
          <div className={styles.studyActions}>
            <a href="/landing#case"><span>Get started</span></a>
            <a href="#clinical-floors"><span>Learn more</span></a>
          </div>
        </div>
      ) : <div className={styles.towerIntro} data-centered={gradient || undefined}>
        <Link href="/" className={styles.towerLogo} aria-label="Healthier home">
          <svg viewBox="0 0 171 100" aria-hidden="true"><use href="/hospital-plus.svg#hospital-plus" width="171" height="100" /></svg>
        </Link>
        <a className={styles.towerStart} href="/landing#case">Get Started</a>
        <h1 id="tower-headline">
          {gradient ? "Put the whole world's clinical research on your case." : "An entire world of research put to work on your case."}
        </h1>
        <p>Explore the research behind your diagnosis and bring new questions to your care team.</p>
        <a className={styles.towerExplore} href="#clinical-floors">Learn more <span aria-hidden="true">↓</span></a>
      </div>}
      <div id="clinical-floors" className={styles.towerAnchor} />
    </section>
  );
}
