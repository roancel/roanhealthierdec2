import { useState, type Ref } from "react";
import styles from "./reticle-flat.module.css";

const LOGOS = [
  { src: "/logos/hipaa-compliant.jpg", width: 635, height: 400, label: "HIPAA compliant", className: styles.hipaa },
  { src: "/logos/aicpa-soc.png", width: 1463, height: 1463, label: "AICPA SOC 2", className: styles.soc },
];

/** Where the qr code was: what the service is held to. All in white: what was dark is solid, and what was white is let through. */
export default function Compliance({ ref }: { ref: Ref<HTMLDivElement> }) {
  const [loaded, setLoaded] = useState(0);
  return (
    <div ref={ref} className={styles.compliance} data-shown={loaded >= LOGOS.length || undefined}>
      <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}>
        {/* Greyed out: a dim grey in the dark, a light grey by day. */}
        {[["compliance-white", 1], ["compliance-grey", 0.8], ["compliance-dim", 0.4]].map(([id, level]) => (
          <filter key={id} id={String(id)} colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values={`0 0 0 0 ${level}  0 0 0 0 ${level}  0 0 0 0 ${level}  -0.47 -1.57 -0.16 0 2.2`} result="flat" />
            <feComposite in="flat" in2="SourceGraphic" operator="in" />
          </filter>
        ))}
      </svg>
      {LOGOS.map(({ src, width, height, label, className }) => (
        <svg key={src} viewBox={`0 0 ${width} ${height}`} className={className} role="img" aria-label={label}>
          <image href={src} width={width} height={height} onLoad={() => setLoaded((n) => n + 1)} />
        </svg>
      ))}
    </div>
  );
}
