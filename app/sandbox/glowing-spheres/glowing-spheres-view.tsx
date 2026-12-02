import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import GlowingSpheresScene, { type GlowingSceneVariant } from "./glowing-scene";
import styles from "./glowing-spheres.module.css";

const HERO_LINE_1 = "The entire world of clinical research.";
const HERO_LINE_2 = "Put it to work on your case.";

function renderTypedLine(text: string, lineId: "1" | "2", typed: boolean) {
  let charIndex = 0;
  const words = text.split(" ");
  return words.map((word, wordIndex) => {
    const letters = Array.from(word).map((ch) => {
      const idx = charIndex++;
      return (
        <span key={idx} className={styles.heroChar} data-hero-char={lineId} data-visible={typed}>
          {ch}
        </span>
      );
    });
    const spaceIndex = wordIndex < words.length - 1 ? charIndex++ : -1;
    return (
      <Fragment key={wordIndex}>
        <span className={styles.heroWord}>{letters}</span>
        {spaceIndex >= 0 && (
          <span className={styles.heroChar} data-hero-char={lineId} data-visible={typed}>
            {" "}
          </span>
        )}
      </Fragment>
    );
  });
}

/** Pass `scene` to set the finished hero over a different scene, without the typed entrance. */
export default function GlowingSpheresView({ variant = "studio", scene }: { variant?: GlowingSceneVariant; scene?: ReactNode }) {
  const initialBackdrop = scene ? "light" : variant === "sky" ? "sky" : "dark";

  return (
    <main className={styles.page} data-backdrop={initialBackdrop}>
      <section className={styles.heroSection} data-hero-step={scene ? "3" : "1"} aria-labelledby="hero-headline">
        {scene ?? <GlowingSpheresScene variant={variant} />}
        <div className={styles.hero}>
          <Link href="/" aria-label="Healthier home" className={styles.heroLogo}>
            <svg width="36.36" height="21" aria-hidden="true" fill="currentColor">
              <use href="/logos/cloud-study-mark.svg#mark" width="100%" height="100%" />
            </svg>
          </Link>

          <h1 id="hero-headline" className={styles.heroHeadline} aria-label={`${HERO_LINE_1} ${HERO_LINE_2}`}>
            <span className={styles.heroLine1} aria-hidden="true">
              {renderTypedLine(HERO_LINE_1, "1", Boolean(scene))}
            </span>
            <span className={styles.heroLine2} aria-hidden="true">
              {renderTypedLine(HERO_LINE_2, "2", Boolean(scene))}
            </span>
          </h1>

          <p className={styles.heroSubheadline}>Just a few minutes to get started.</p>
          <div className={styles.heroActions}>
            <a href="/landing#case">
              <span>Get started</span>
            </a>
            <a href="#next-section">
              <span>Learn more</span>
            </a>
          </div>
        </div>
      </section>

      <section id="next-section" className={styles.followSection} aria-labelledby="follow-headline">
        <div className={styles.followInner}>
          <h2 id="follow-headline">
            <span>The entire world of clinical research.</span>
            <span>Put it to work on your case.</span>
          </h2>
          <p>
            Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et
            dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex
            ea commodo consequat.
          </p>
          <p>
            Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.
            Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est
            laborum.
          </p>
        </div>
      </section>
    </main>
  );
}
