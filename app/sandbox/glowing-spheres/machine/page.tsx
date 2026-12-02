import type { Metadata } from "next";
import MachineScene from "./machine-scene";
import styles from "../gradient/gradient.module.css";

export const metadata: Metadata = { title: "Sphero machine · Healthier", robots: { index: false } };

export default function SpheroMachinePage() {
  return (
    <main className={styles.page} data-backdrop="light">
      <h1 className={styles.title}>Sphero machine</h1>
      <MachineScene />
    </main>
  );
}
