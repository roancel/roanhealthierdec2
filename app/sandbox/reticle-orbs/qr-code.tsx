import type { Ref } from "react";
import { qr } from "./qr";
import styles from "./reticle-orbs.module.css";

/** Placeholder: where the code leads. Up to 42 characters. */
const ADDRESS = "https://example.com/healthier";

/** Only the data: the page around it is the clear margin readers need. */
export default function QrCode({ ref }: { ref: Ref<HTMLDivElement> }) {
  const { size, path } = qr(ADDRESS);
  return (
    <div ref={ref} className={styles.qr}>
      <svg viewBox={`0 0 ${size} ${size}`} width="122" height="122" role="img" aria-label="QR code to download the app" shapeRendering="crispEdges">
        <path d={path} />
      </svg>
      <p>Scan to download.</p>
    </div>
  );
}
