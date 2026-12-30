import type { Metadata } from "next";
import ServiceUnavailable from "@/components/errors/ServiceUnavailable";

export const metadata: Metadata = { title: "Layanan sedang tidak tersedia", robots: { index: false, follow: false } };

export default function ServiceUnavailablePage() {
  return <ServiceUnavailable />;
}
