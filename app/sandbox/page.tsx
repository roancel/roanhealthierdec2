import type { Metadata } from "next";
import SpheroScene from "./sphero-scene";
import styles from "./sandbox.module.css";

export const metadata: Metadata = {
  title: "Sphero sandbox",
  robots: { index: false },
};

export default function SandboxPage() {
  return (
    <main className={styles.studio}>
      <h1>Sphero sandbox</h1>
      <SpheroScene />
      <p className={styles.hint}>Drag to orbit · Scroll or pinch to zoom</p>
    </main>
  );
}
