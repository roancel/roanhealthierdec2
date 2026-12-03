import type { ReactNode } from "react";
import Script from "next/script";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>
        {children}
        {/* Caliper (live style tuning and comments), in development only; served by its own local server. */}
        {process.env.NODE_ENV === "development" && <Script src="http://localhost:4848/caliper.js" strategy="afterInteractive" />}
      </body>
    </html>
  );
}
