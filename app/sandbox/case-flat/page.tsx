import type { Metadata } from "next";
import CaseComp from "./case-comp";
import type from "./case-type.module.css";
import FlatScene from "./flat-scene";
import styles from "./case-flat.module.css";

export const metadata: Metadata = { title: "Case chart, flat · Healthier", robots: { index: false } };

export default function CaseFlatPage() {
  return (
    <main className={styles.stage}>
      <FlatScene />
      {/* Laid out by the browser, unseen; the scene prints it. */}
      <div className={`${type.page} ${styles.sheet}`} data-sheet>
        <CaseComp pinned />
      </div>
    </main>
  );
}
