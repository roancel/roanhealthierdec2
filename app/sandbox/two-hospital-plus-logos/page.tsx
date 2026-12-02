import type { Metadata } from "next";
import LogoSandbox from "./logo-sandbox";

export const metadata: Metadata = {
  title: "Two Hospital Plus Logos",
  robots: { index: false },
};

export default function TwoHospitalPlusLogosPage() {
  return <LogoSandbox />;
}
