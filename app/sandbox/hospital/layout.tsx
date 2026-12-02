import type { ReactNode } from "react";
import styles from "./hospital.module.css";

export default function HospitalLayout({ children }: { children: ReactNode }) {
  return (
    <main className={styles.page}>
      {children}
      <section className={styles.copy}>
        <h2>Lorem ipsum dolor sit amet.</h2>
        <p>
          Consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut
          labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud
          exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.
        </p>
      </section>
    </main>
  );
}
