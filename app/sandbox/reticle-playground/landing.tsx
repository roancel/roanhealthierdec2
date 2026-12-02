import Link from "next/link";
import QrCode from "../reticle-orbs-saved/qr-code";
import saved from "../reticle-orbs-saved/reticle-orbs.module.css";
import styles from "./reticle-playground.module.css";

/** The most recent landing page, over reticles that hover behind its phone. */
export default function Landing({ light, hidden }: { light: boolean; hidden: boolean }) {
  return (
    <div className={`${saved.stage} ${styles.pgLanding}`} data-ready="true" data-theme={light ? "light" : "dark"} hidden={hidden}>
      <div className={`${saved.device} ${styles.pgPhone}`} aria-hidden="true" />
      <header className={saved.top}>
        <Link href="/" className={saved.name}><span>Healthier</span></Link>
        <nav aria-label="Main">
          <a href="/landing"><span>About</span></a>
          <a href="/landing"><span>Lorem</span></a>
          <a href="/landing" data-strong="true"><span>Ipsum →</span></a>
        </nav>
      </header>
      <div className={saved.hero}>
        <Link href="/" aria-label="Healthier home" className={saved.mark}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={light ? "/logos/healthier-glass-ring-mark.svg" : "/logos/healthier-mark-dark.svg"} width="36.36" height="21" alt="" />
        </Link>
        <h1 className={saved.headline}>
          <span>The entire world of clinical research.</span>
          <span>Put it to work on your case.</span>
        </h1>
        <p className={saved.note}>Just a few minutes to get started.</p>
        <div className={saved.actions}>
          <a href="/landing#case"><span>Get started</span></a>
          <a href="/landing"><span>Learn more</span></a>
        </div>
      </div>
      <QrCode ref={null} />
    </div>
  );
}
