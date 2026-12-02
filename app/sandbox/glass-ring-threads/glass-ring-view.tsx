import Link from "next/link";
import GlassRingScene from "./glass-ring-scene";
import styles from "./glass-ring.module.css";

/** Typeset from Figma: Healthier, node 1591:212. */
export default function GlassRingView() {
  return (
    <main className={styles.page}>
      <GlassRingScene />
      <div className={styles.content} data-content>
        <div className={styles.masthead}>
          <Link href="/" aria-label="Healthier home" className={styles.mark} data-keep>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logos/healthier-glass-ring-mark.svg" width="36.36" height="21" alt="" />
          </Link>
          <h1 className={styles.headline} data-keep>
            <span className={styles.muted}>The entire world of clinical research.</span>
            <span>Put it to work on your case.</span>
          </h1>
        </div>
        <p className={`${styles.note} ${styles.muted}`} data-keep>Just a few minutes to get started.</p>
        <div className={styles.actions} data-keep>
          <a href="/landing#case"><span>Get started</span></a>
          <a href="/landing"><span>Learn more</span></a>
        </div>
      </div>
    </main>
  );
}
