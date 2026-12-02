import Link from "next/link";
import HospitalScene from "../hospital-scene";
import styles from "../hospital.module.css";
import header from "./header.module.css";

export default function BlueprintStudy({ study }: { study: "original" | "milan" | "terraced" }) {
  return (
    <section className={`${styles.study} ${styles.blueprint}`}>
      <HospitalScene study={study} />
      <header className={header.masthead}>
        <Link className={header.brand} href="/" aria-label="Healthier home">
          <svg viewBox="0 0 171 100" aria-hidden="true">
            <use href="/hospital-plus.svg#hospital-plus" width="171" height="100" />
          </svg>
        </Link>
        <nav className={header.links} aria-label="Main">
          <a href="/landing#how">How it works</a>
          <a href="/landing#research">Research</a>
          <a href="/landing#clinicians">For clinicians</a>
        </nav>
        <a className={header.cta} href="/landing#case">Get started</a>
      </header>
      <h1 className={header.headline}>
        The whole world of research working on your case
      </h1>
      <label className={header.mode}>
        <input type="checkbox" role="switch" className={header.themeSwitch} />
        Dark mode
      </label>
    </section>
  );
}
