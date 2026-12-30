import ErrorScreen from "@/components/errors/ErrorScreen";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Anda tidak punya akses", robots: { index: false, follow: false } };

export default function AccessDeniedPage() {
  return <ErrorScreen status={403} />;
}
