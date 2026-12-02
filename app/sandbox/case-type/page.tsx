import type { Metadata } from "next";
import CaseComp from "./case-comp";
import styles from "./case-type.module.css";

export const metadata: Metadata = { title: "Case type · Healthier", robots: { index: false } };

export default function CaseTypePage() {
  return (
    <main className={styles.page}>
      <CaseComp />
    </main>
  );
}
