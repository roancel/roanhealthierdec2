import Image from "next/image";
import Link from "next/link";
import { cloudStudies } from "./catalog";
import styles from "./studies.module.css";

export const metadata = { title: "Cloud studies · Healthier", robots: { index: false } };

export default function CloudStudiesPage() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>Cloud studies</h1>
        <Link href="/sandbox/hospital/gradient/original">Original tower <span aria-hidden="true">↗</span></Link>
      </header>
      <div className={styles.grid}>
        {cloudStudies.map(({ id, title, description }) => (
          <Link key={id} className={styles.study} href={`/sandbox/hospital/gradient/clouds/${id}`} prefetch={false}>
            <Image src={`/tower/cloud-studies/preview-${id}.webp`} width={960} height={540}
              sizes="(max-width: 680px) 100vw, 50vw" unoptimized alt="" />
            <h2>{title} <span aria-hidden="true">↗</span></h2>
            <p>{description}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
