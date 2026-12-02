import type { Metadata } from "next";
import Link from "next/link";
import CaseComp from "../case-type/case-comp";
import type from "../case-type/case-type.module.css";
import LensScene from "./lens-scene";
import styles from "./case-lenses.module.css";

export const metadata: Metadata = { title: "Case lenses · Healthier", robots: { index: false } };

export default function CaseLensesPage() {
  return (
    <main className={styles.stage}>
      <LensScene />
      <div className={styles.hero}>
        <Link href="/" aria-label="Healthier home" className={styles.mark}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logos/healthier-glass-ring-mark.svg" width="36.36" height="21" alt="" />
        </Link>
        <h1 className={styles.headline}>
          <span>The entire world of clinical research.</span>
          <span>Put it to work on your case.</span>
        </h1>
        <p className={styles.note}>Just a few minutes to get started.</p>
        <div className={styles.actions}>
          <a href="/landing#case"><span>Get started</span></a>
          <a href="/landing"><span>Learn more</span></a>
        </div>
      </div>
      {/* Laid out by the browser, unseen; the scene prints it onto the plane. */}
      <div className={`${type.page} ${styles.sheet}`} data-sheet>
        <CaseComp pinned />
      </div>
    </main>
  );
}
