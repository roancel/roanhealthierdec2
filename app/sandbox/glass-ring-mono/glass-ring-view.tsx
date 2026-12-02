import Link from "next/link";
import GlassRingScene from "./glass-ring-scene";
import styles from "./glass-ring.module.css";

/** Typeset from Figma: Healthier, node 1591:212. The scene refracts every [data-ink] element. */
export default function GlassRingView() {
  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <div className={styles.masthead}>
          <Link href="/" aria-label="Healthier home" className={styles.mark}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logos/healthier-glass-ring-mark.svg" width="36.36" height="21" alt="" data-ink="image" />
          </Link>
          <h1 className={styles.headline}>
            <span className={styles.muted} data-ink="text">The entire world of clinical research.</span>
            <span data-ink="text">Put it to work on your case.</span>
          </h1>
        </div>
        <p className={`${styles.note} ${styles.muted}`} data-ink="text">Just a few minutes to get started.</p>
        <div className={styles.actions}>
          <a href="/landing#case" data-ink="box"><span data-ink="text">Get started</span></a>
          <a href="/landing" data-ink="box"><span data-ink="text">Learn more</span></a>
        </div>
      </div>
      <GlassRingScene />
    </main>
  );
}
