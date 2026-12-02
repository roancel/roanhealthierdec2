import type { Metadata } from "next";
import GradientScene from "./gradient-scene";
import styles from "./gradient.module.css";

export const metadata: Metadata = {
  title: "Gradient Spheros · Healthier",
  robots: { index: false },
};

export default function GradientSpherosPage() {
  return (
    <main className={styles.page}>
      <h1 className={styles.title}>Gradient Spheros</h1>
      <GradientScene />
    </main>
  );
}
