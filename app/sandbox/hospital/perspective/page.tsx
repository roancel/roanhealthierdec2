import type { Metadata } from "next";
import HospitalScene from "../hospital-scene";
import styles from "../hospital.module.css";

export const metadata: Metadata = {
  title: "Hospital elevation · Perspective · Healthier",
  robots: { index: false },
};

export default function HospitalPerspectivePage() {
  return (
    <section className={styles.study}>
      <HospitalScene perspective />
      <h1 className={styles.title}>Hospital elevation · Perspective</h1>
    </section>
  );
}
