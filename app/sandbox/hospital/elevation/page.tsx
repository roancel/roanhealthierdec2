import type { Metadata } from "next";
import HospitalScene from "../hospital-scene";
import styles from "../hospital.module.css";

export const metadata: Metadata = {
  title: "Hospital elevation · Healthier",
  robots: { index: false },
};

export default function HospitalElevationPage() {
  return (
    <section className={styles.study}>
      <HospitalScene />
      <h1 className={styles.title}>Hospital elevation</h1>
    </section>
  );
}
