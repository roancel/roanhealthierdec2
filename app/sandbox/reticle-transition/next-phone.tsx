"use client";

import { useEffect, useRef } from "react";
import hero from "../reticle-flat/reticle-flat.module.css";
import styles from "./next-phone.module.css";

/** The phone on the next part of the page: today's blood test results, as set in Figma, drawn at 402 by 874 like the one above and the same size and place on screen. */
export default function NextPhone() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const phone = ref.current!;
    const fit = () => phone.style.setProperty("--s", String(phone.offsetHeight / 874));
    const observer = new ResizeObserver(fit);
    observer.observe(phone);
    fit();
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} data-phone="" data-dark="false" className={`${hero.device} ${hero.screen} ${hero.lifted} ${styles.npPhone}`} role="img" aria-label="The Healthier app, with today's blood test results">
      <div className={hero.app}>
        <div className={hero.status}>
          <span>5:19</span>
          <i className={hero.island} />
          <span className={hero.signal}>
            <svg viewBox="0 0 18 12" width="18" height="12"><path d="M1 9h3v3H1zM6 6.5h3V12H6zM11 4h3v8h-3zM16 1h2v11h-2z" /></svg>
            <svg viewBox="0 0 16 12" width="16" height="12"><path d="M8 2.2c2.3 0 4.4.9 6 2.4l1.2-1.3A10.4 10.4 0 0 0 8 .4 10.4 10.4 0 0 0 .8 3.3L2 4.6a8.7 8.7 0 0 1 6-2.4Zm0 3.6c1.4 0 2.6.5 3.6 1.4l1.2-1.3A7 7 0 0 0 8 4a7 7 0 0 0-4.8 1.9l1.2 1.3c1-.9 2.2-1.4 3.6-1.4Zm0 3.6c.5 0 1 .2 1.3.5L8 11.4 6.7 9.9c.3-.3.8-.5 1.3-.5Z" /></svg>
            <i className={hero.battery} />
          </span>
        </div>

        <i className={`${hero.brandMark} ${styles.npMark}`} />
        <span className={styles.npAvatar}>LM</span>

        <p className={styles.npDate}><i />Tuesday, Nov 10</p>
        <h2 className={styles.npTitle}>Your blood test results came in today:</h2>
        <p className={styles.npBody}>
          <span>It found changes in two<br />genes</span> ESR1 and PIK3CA.
          <br />
          <br />
          You should ask your clinician to be screened<br />for these trials that target these mutations.
        </p>

        <div className={styles.npCard} style={{ top: 400.9 }}>
          <b>1</b>
          <p>ETX-636 Trial in Seattle<small>26 miles away • <em>Phase 1b enrolling</em></small></p>
        </div>
        <div className={styles.npCard} style={{ top: 505.3 }}>
          <b>2</b>
          <p>RGT-490 in Los Angeles<small>1200 miles away • <em>Phase 2 enrolling</em></small></p>
        </div>

        <p className={styles.npAsk}>Would these trials be more effective<br />than my current treatment?</p>
        <p className={styles.npReply}>
          These two trials target patients with<br />the same ESR1 changes as you.
          <br />
          <br />
          I am preparing a full<br />research brief for you now:
        </p>
        <i className={styles.npFade} />
      </div>
    </div>
  );
}
